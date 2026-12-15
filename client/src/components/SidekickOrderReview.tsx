import { trpc } from "@/lib/trpc";
import { useState } from "react";
export default function SidekickOrderReview({
  onQuestion,
}: {
  onQuestion: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const query = trpc.copilot.orderReview.useQuery(undefined, {
    enabled: open,
    retry: false,
  });
  const r = query.data;
  return (
    <section className="border bg-white p-5 my-6">
      <button
        className="text-xl font-medium"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Order review {open ? "−" : "+"}
      </button>
      <p className="text-sm mt-2">
        Read-only checks to prioritise fulfilment and customer service.
      </p>
      {open && (
        <div className="mt-4 space-y-3">
          {query.isLoading && <p>Checking order records…</p>}
          {query.error && (
            <p role="alert">
              Order review unavailable. No conclusions can be drawn.
            </p>
          )}
          {r && (
            <>
              <p>
                {r.flagged} flagged of {r.reviewed} reviewed orders;{" "}
                {r.unreadEnquiries} unread enquiries.
              </p>
              <p className="text-xs">
                {r.scope}. {r.limits}
              </p>
              <ul className="text-sm space-y-2">
                {r.counts.map(c => (
                  <li key={c.flag}>
                    {c.orders} orders: {c.flag}
                  </li>
                ))}
              </ul>
              <details>
                <summary>Review flagged orders (up to 100)</summary>
                <ul className="text-sm max-h-72 overflow-y-auto">
                  {r.orders.map(o => (
                    <li className="border-t py-2" key={o.id}>
                      <strong>{o.orderNumber}</strong> · {o.status}
                      <p>{o.flags.join("; ")}</p>
                    </li>
                  ))}
                </ul>
                <a href="/admin/orders" className="underline text-sm">
                  Open orders to verify details
                </a>
              </details>
              <details>
                <summary>
                  Stock at or below its configured threshold (up to 100)
                </summary>
                {r.lowStock.map(p => (
                  <p className="text-sm" key={p.slug}>
                    {p.slug}: {p.stock} units; threshold {p.threshold}. Check
                    allocations before promising stock.
                  </p>
                ))}
              </details>
              <button
                className="border px-3 py-2 text-sm"
                onClick={() =>
                  onQuestion(
                    "Using the order review evidence, prioritise what I should verify first. Prepare an unsent customer-service message with placeholders, without promising a dispatch date, refund or outcome. Do not execute any action."
                  )
                }
              >
                Prepare advice and an unsent message
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
