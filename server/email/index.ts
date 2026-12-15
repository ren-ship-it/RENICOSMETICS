import {deliverySuppressed} from "./webhook";
import {maySendOptionalEmail, unsubscribeUrl} from "../marketing";
/**
 * Transactional email sender.
 *
 * Dependency-free: uses the Resend HTTP API when RESEND_API_KEY is set,
 * otherwise logs to the console so flows are testable before a provider is
 * configured. Never throws into the caller - email is best-effort.
 *
 * To go live: set RESEND_API_KEY (and optionally EMAIL_FROM). Swapping to SES
 * or another provider only requires changing `deliver()` below.
 */
import { ENV } from "../_core/env";
import type { EmailContent } from "./templates";
import { isStagingEmailAllowed, isStagingRuntime } from "../../shared/stagingSafety";

export interface SendEmailArgs extends EmailContent {
  to: string;
  purpose?: "transactional" | "marketing" | "requested_notification";
  headers?: Record<string,string>;
  idempotencyKey?: string;
  /** Internal-only compatibility scope for the administrator recovery email. */
  adminPasswordRecovery?: true;
  /** Override the reply-to address for this specific email. Defaults to ENV.emailReplyTo. */
  replyTo?: string;
}

/** Works on supported Node runtimes without relying on AbortSignal.timeout. */
export function deliveryTimeoutSignal(timeoutMs = 15_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    cancel: () => clearTimeout(timer),
  };
}

async function deliver(args: SendEmailArgs): Promise<boolean> {
  try { if(await deliverySuppressed(args.to, { allowMissingTable: args.adminPasswordRecovery === true }))return false; } catch { return false; }
  if (!ENV.resendApiKey) {
    console.warn("[Email] Delivery unavailable: provider is not configured.");
    return false;
  }
  const timeout = deliveryTimeoutSignal();
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: timeout.signal,
      headers: {
        Authorization: `Bearer ${ENV.resendApiKey}`,
        "Content-Type": "application/json",
        ...(args.idempotencyKey ? { "Idempotency-Key": args.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: ENV.emailFrom,
        to: [args.to],
        reply_to: args.replyTo ?? ENV.emailReplyTo,
        subject: args.subject,
        html: args.html,
        text: args.text,
        headers: args.headers,
      }),
    });
    if (!res.ok) {
      console.warn(`[Email] provider rejected delivery (${res.status})`);
      return false;
    }
    return true;
  } catch (e) {
    console.warn("[Email] Delivery request failed or timed out.");
    return false;
  } finally {
    timeout.cancel();
  }
}

export async function sendEmail(args: SendEmailArgs): Promise<boolean> {
  // Staging email is opt-in and can only reach the owner-approved test inbox.
  // This is checked before suppression/database/provider work so an accidental
  // staging recipient cannot produce an external side effect.
  if (isStagingRuntime() && !isStagingEmailAllowed(args.to)) return false;
  if(args.purpose && args.purpose !== "transactional"){
    try {
      if(!await maySendOptionalEmail(args.to,args.purpose === "requested_notification"))return false;
      const url=await unsubscribeUrl(args.to);
      const footer=`<p style="font-size:12px"><a href="${url}">Unsubscribe from optional Reni emails</a>. Essential order and security messages continue.</p>`;
      let html=args.html.replaceAll("https://renicosmetics.com/unsubscribe",url);
      html=html.includes("</body>")?html.replace("</body>",footer+"</body>"):html+footer;
      return deliver({...args,html,text:args.text+`\nUnsubscribe: ${url}`,headers:{...args.headers,"List-Unsubscribe":`<${url}>`}});
    }catch{return false;}
  }
  return deliver(args);
}

/** Whether real email delivery is configured. */
export function isEmailConfigured(): boolean {
  return !!ENV.resendApiKey;
}

/** Build an absolute URL for links in emails. */
export function appOrigin(reqHost?: string, proto = "https"): string {
  if (ENV.appUrl) return ENV.appUrl.replace(/\/$/, "");
  if (ENV.isProduction) throw new Error("APP_URL must be configured for production email links.");
  if (reqHost) return `${proto}://${reqHost}`;
  return "https://renicosmetics.com";
}
