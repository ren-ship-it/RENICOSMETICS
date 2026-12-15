/**
 * Customer enquiries: persistence is separate from owner notification.
 *
 *  - An enquiry that is SAVED is a success for the customer, regardless of
 *    whether the owner notification later succeeds.
 *  - Notification state is stored on the row (pending | sent | failed) with an
 *    attempt count and the last error, so staff can see and retry it.
 *  - A client-generated requestId makes retries and lost responses idempotent:
 *    the same id returns the same enquiry instead of creating a duplicate.
 */
import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import { contactMessages } from "../../drizzle/schema";
import { getDb } from "../db";
import { notifyOwner } from "../_core/notification";
import { isSettingEnabled } from "../content/siteSettingsStore";
import { drainCommerceOutbox, enqueueCustomerEmail } from "../commerce/worker";

export const ENQUIRY_ACK_SETTING = "enquiry_ack_email_enabled";

/**
 * Optional customer acknowledgement (admin switch, off by default). Queued only
 * after the enquiry is saved, deduplicated per enquiry, and delivered by the
 * durable outbox. Failure to queue never fails the saved enquiry.
 */
export async function queueEnquiryAcknowledgement(id: number, input: { email: string; name?: string | null }): Promise<"queued" | "disabled" | "failed"> {
  try {
    if (!(await isSettingEnabled(ENQUIRY_ACK_SETTING))) return "disabled";
    await enqueueCustomerEmail(`enquiry_ack:${id}`, "enquiry_ack", { email: input.email, name: input.name ?? undefined, reference: enquiryReference(id) });
    void drainCommerceOutbox().catch(() => {});
    return "queued";
  } catch (error) {
    console.error("[Enquiry] acknowledgement could not be queued", id, error);
    return "failed";
  }
}

export const MAX_NOTIFICATION_ATTEMPTS = 5;
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export interface EnquiryInput {
  name: string;
  email: string;
  subject?: string;
  message: string;
  requestId?: string;
}

export type Notifier = (payload: { title: string; content: string }) => Promise<boolean>;

export function enquiryReference(id: number): string {
  return `RC-ENQ-${String(id).padStart(6, "0")}`;
}

function describeError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.slice(0, 250);
}

function isDuplicateKey(error: unknown): boolean {
  const e = error as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return [e?.code, e?.cause?.code].includes("ER_DUP_ENTRY") || [e?.errno, e?.cause?.errno].includes(1062);
}

/** Attempt (or re-attempt) the owner notification for a saved enquiry. Never throws. */
export async function notifyEnquiry(id: number, notify: Notifier = notifyOwner): Promise<"sent" | "failed" | "missing"> {
  const db = await getDb();
  if (!db) return "failed";
  const [row] = await db.select().from(contactMessages).where(eq(contactMessages.id, id)).limit(1);
  if (!row) return "missing";
  let outcome: "sent" | "failed" = "failed";
  let error: string | null = null;
  try {
    const delivered = await notify({
      title: `New contact: ${row.name} (${enquiryReference(row.id)})`,
      content: `From: ${row.email}\nSubject: ${row.subject ?? "No subject"}\n\n${row.message}`,
    });
    if (delivered) outcome = "sent";
    else error = "Notification channel did not accept the message";
  } catch (e) {
    error = describeError(e);
  }
  await db
    .update(contactMessages)
    .set({
      notificationStatus: outcome,
      notificationAttempts: sql`${contactMessages.notificationAttempts} + 1`,
      notificationError: outcome === "sent" ? null : error,
      notifiedAt: outcome === "sent" ? new Date() : null,
    })
    .where(eq(contactMessages.id, id));
  return outcome;
}

export interface SubmitResult {
  id: number;
  reference: string;
  /** True when this requestId had already been saved (retry / lost response). */
  duplicate: boolean;
  /** Customer acknowledgement email: queued, switched off, or not queued (enquiry still saved). Absent for duplicates. */
  acknowledgement?: "queued" | "disabled" | "failed";
  notification: "sent" | "failed" | "pending";
}

export async function submitEnquiry(input: EnquiryInput, notify: Notifier = notifyOwner): Promise<SubmitResult> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const requestId = input.requestId && REQUEST_ID_PATTERN.test(input.requestId) ? input.requestId : null;

  if (requestId) {
    const [existing] = await db.select().from(contactMessages).where(eq(contactMessages.requestId, requestId)).limit(1);
    if (existing) return toResult(existing, true);
  }
  let id: number;
  try {
    const [result] = (await db.insert(contactMessages).values({
      name: input.name,
      email: input.email,
      subject: input.subject,
      message: input.message,
      requestId,
    })) as unknown as [{ insertId: number }];
    id = Number(result.insertId);
  } catch (error) {
    // Two concurrent submissions with the same requestId: the loser returns the winner's row.
    if (requestId && isDuplicateKey(error)) {
      const [existing] = await db.select().from(contactMessages).where(eq(contactMessages.requestId, requestId)).limit(1);
      if (existing) return toResult(existing, true);
    }
    throw error;
  }
  const outcome = await notifyEnquiry(id, notify);
  const acknowledgement = await queueEnquiryAcknowledgement(id, input);
  return { id, reference: enquiryReference(id), duplicate: false, notification: outcome === "sent" ? "sent" : "failed", acknowledgement };
}

function toResult(row: typeof contactMessages.$inferSelect, duplicate: boolean): SubmitResult {
  const status = row.notificationStatus === "sent" ? "sent" : row.notificationStatus === "failed" ? "failed" : "pending";
  return { id: row.id, reference: enquiryReference(row.id), duplicate, notification: status };
}

/** Retry notifications that are pending or failed (bounded attempts, older than the grace period). */
export async function retryPendingEnquiryNotifications(notify: Notifier = notifyOwner, graceMs = 60_000, limit = 25) {
  const db = await getDb();
  if (!db) throw new Error("Enquiry notification retry database unavailable");
  const cutoff = new Date(Date.now() - graceMs);
  const rows = await db
    .select({ id: contactMessages.id })
    .from(contactMessages)
    .where(
      and(
        inArray(contactMessages.notificationStatus, ["pending", "failed"]),
        lt(contactMessages.notificationAttempts, MAX_NOTIFICATION_ATTEMPTS),
        lt(contactMessages.createdAt, cutoff),
      ),
    )
    .limit(limit);
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    const outcome = await notifyEnquiry(row.id, notify);
    if (outcome === "sent") sent++;
    else failed++;
  }
  return { examined: rows.length, sent, failed };
}
