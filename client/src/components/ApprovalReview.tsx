import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

export default function ApprovalReview({
  ids,
  close,
}: {
  ids: number[];
  close: () => void;
}) {
  const utils = trpc.useUtils();
  const review = trpc.aiEdits.review.useQuery(
    { ids },
    { refetchOnWindowFocus: false, retry: false }
  );
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => setConfirmed(false), [review.data?.token]);
  const apply = trpc.aiEdits.approve.useMutation({
    onSuccess: async () => {
      await utils.aiEdits.list.invalidate();
      await utils.auditLog.list.invalidate();
      close();
    },
  });
  return (
    <section
      className="border-2 border-[#6B7A3E] bg-[#FAFAF7] p-5 my-5"
      aria-label="Exact approval review"
    >
      <h2 className="text-xl mb-2">Review exact changes</h2>
      <p className="text-sm mb-4">
        Approval applies only to these records and values. It expires after ten
        minutes. Changed drafts or changed current values require a fresh
        review. Only the owner can apply changes.
      </p>
      {review.isLoading && <p>Loading current values…</p>}
      {review.error && <p role="alert">{review.error.message}</p>}
      {review.data?.changes.map(c => (
        <article key={c.id} className="border-t py-4">
          <h3 className="font-medium">
            {c.proposal.slug} · {c.proposal.summary}
          </h3>
          <p className="text-sm">Requested reason: {c.reason}</p>
          <p className="text-sm">
            {c.targetId
              ? `Existing record #${c.targetId}`
              : "Create a new journal record"}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm my-3">
              <thead>
                <tr>
                  <th className="text-left p-2">Field</th>
                  <th className="text-left p-2">Before</th>
                  <th className="text-left p-2">After approval</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(c.after).map(([field, value]) => (
                  <tr key={field} className="border-t">
                    <td className="p-2 align-top">{field}</td>
                    <td className="p-2 whitespace-pre-wrap break-words align-top">
                      {String(c.before[field] ?? "(empty)")}
                    </td>
                    <td className="p-2 whitespace-pre-wrap break-words align-top">
                      {String(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs">{c.reversibility} {c.systemEffects}</p>
          <details className="text-xs mt-2">
            <summary>Evidence used to prepare this draft</summary>
            <pre className="whitespace-pre-wrap break-words">
              {JSON.stringify(c.sources, null, 2)}
            </pre>
          </details>
        </article>
      ))}
      {review.data?.highRisk && (
        <label className="flex gap-2 my-4 text-sm">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={e => setConfirmed(e.target.checked)}
          />
          I additionally confirm the exact price, availability or publication
          changes shown above.
        </label>
      )}
      {apply.error && (
        <p role="alert" className="text-red-700 my-3">
          {apply.error.message} Close this review and review again before
          retrying.
        </p>
      )}
      <div className="flex gap-3">
        <button
          className="bg-[#2D2C2C] text-white px-4 py-2 disabled:opacity-40"
          disabled={
            !review.data ||
            apply.isPending ||
            !!apply.error ||
            (!!review.data?.highRisk && !confirmed)
          }
          onClick={() =>
            review.data &&
            apply.mutate({
              ids,
              reviewToken: review.data.token,
              confirmHighRisk: confirmed,
            })
          }
        >
          {apply.isPending
            ? "Applying and verifying…"
            : `Approve and apply these ${ids.length} changes`}
        </button>
        <button disabled={apply.isPending} onClick={close}>
          Cancel review
        </button>
      </div>
    </section>
  );
}

export function DraftEditor({ id, payload }: { id: number; payload: unknown }) {
  const [editing, setEditing] = useState(false);
  const p = payload as any;
  const [value, setValue] = useState(
    JSON.stringify(p?.version === 2 ? p.proposal : p, null, 2)
  );
  const [error, setError] = useState("");
  const utils = trpc.useUtils();
  const save = trpc.aiEdits.editDraft.useMutation({
    onSuccess: async () => {
      await utils.aiEdits.list.invalidate();
      await utils.aiEdits.review.invalidate();
      setEditing(false);
    },
  });
  return (
    <div className="mt-2 text-xs">
      <button onClick={() => setEditing(!editing)}>Edit draft</button>
      {editing && (
        <div>
          <p className="my-2">
            Edit the structured draft. Saving changes only the proposal;
            business values remain unchanged.
          </p>
          <textarea
            aria-label="Draft JSON"
            className="w-full border p-2 font-mono"
            rows={12}
            value={value}
            onChange={e => setValue(e.target.value)}
          />
          <button
            className="border px-3 py-2"
            disabled={save.isPending}
            onClick={() => {
              try {
                setError("");
                save.mutate({ id, proposal: JSON.parse(value) });
              } catch {
                setError("Enter valid JSON.");
              }
            }}
          >
            Save draft
          </button>
          <p role="alert">{error || save.error?.message}</p>
        </div>
      )}
    </div>
  );
}
