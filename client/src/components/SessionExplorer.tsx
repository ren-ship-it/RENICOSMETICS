import { useAuth } from "@/_core/hooks/useAuth";
import { useState } from "react";
import { trpc } from "@/lib/trpc";

function SessionDetail({ id }: { id: string }) {
  const detail = trpc.copilot.journey.useQuery(
    { sessionId: id },
    { retry: false }
  );
  const explain = trpc.copilot.explainJourney.useMutation();
  const [question, setQuestion] = useState(
    "Tell me the story of this session and suggest one useful test."
  );
  const s = detail.data;
  if (!s)
    return (
      <p role="status">
        {detail.error?.message || "Loading recorded activity…"}
      </p>
    );
  return (
    <article
      className="border-t mt-4 pt-4 space-y-4"
      aria-label="Session detail"
    >
      <h3 className="text-xl">{s.label}</h3>
      <p>
        {s.outcome} · {s.device} · {s.browser} · {s.channel}
      </p>
      <p className="text-sm">
        Intent: {s.intent}; friction: {s.friction}; evidence confidence:{" "}
        {s.confidence}. These are behavioural heuristics, not facts about the
        person.{" "}
        {s.returnedLater
          ? "A later visit from the same browser identifier was observed."
          : "No later same-browser visit observed in this window."}{" "}
        {s.paidOnLaterVisit && "A paid receipt was observed on a later visit."}
      </p>
      {s.quality.dropped > 0 && (
        <p className="text-amber-800">
          At least {s.quality.dropped} events were dropped. This timeline has
          gaps.
        </p>
      )}
      {!s.quality.hasPageStart && (
        <p>Page entry was not captured; this is a partial session.</p>
      )}
      <h4 className="font-medium">Recorded observations</h4>
      <p className="text-xs">
        Browser-reported events, except server-verified paid receipts. Times are
        approximate. Long timelines show the first and last 100 observations.
      </p>
      <ol className="max-h-80 overflow-y-auto text-sm space-y-2">
        {s.observations.map(e => (
          <li key={e.id}>
            <span className="text-gray-600">
              +{e.secondsFromStart}s · {e.id}
            </span>{" "}
            — {e.text}
          </li>
        ))}
      </ol>
      <details>
        <summary>Page and section visibility</summary>
        <div className="text-sm space-y-2 mt-2">
          {s.pages.map((p, i) => (
            <div key={i}>
              <strong>{p.product || p.path}</strong>: {p.visibleSeconds}s
              foreground activity, {p.scroll}% maximum scroll.
              {p.sections.map(section => (
                <p key={section.slot} className="pl-3">
                  {section.slot}: {section.visibleSeconds}s visible;{" "}
                  {section.entries} exposures
                </p>
              ))}
            </div>
          ))}
        </div>
      </details>
      {s.signals.map(signal => (
        <p key={signal.id} className="text-sm">
          <strong>{signal.label}.</strong> {signal.caution} Evidence:{" "}
          {signal.evidenceIds.join(", ")}
        </p>
      ))}
      <div className="bg-[#F4F4F0] p-4 space-y-3">
        <h4 className="font-medium">Ask Sidekick about this session</h4>
        <p className="text-xs">
          Sends this minimised timeline to the configured AI provider. Do not
          enter customer names, contact details or health information. No
          business actions are available from this analysis.
        </p>
        <textarea
          aria-label="Session question"
          className="border bg-white w-full p-2 text-sm"
          maxLength={1500}
          value={question}
          onChange={e => setQuestion(e.target.value)}
        />
        <button
          className="bg-[#2D2C2C] text-white px-4 py-2 disabled:opacity-50"
          disabled={explain.isPending || !question.trim()}
          onClick={() => explain.mutate({ sessionId: id, question })}
        >
          {explain.isPending
            ? "Interpreting evidence…"
            : "Interpret this session"}
        </button>
        {explain.error && <p role="alert">{explain.error.message}</p>}
      </div>
      {explain.data && (
        <div className="border-l-4 border-[#6B7A3E] pl-4 space-y-3">
          <h4 className="font-medium">
            AI interpretation — hypotheses to verify
          </h4>
          <p>{explain.data.story.interpretation}</p>
          {explain.data.story.hypotheses.map((h, i) => (
            <article key={i} className="text-sm space-y-1">
              <h5 className="font-medium">
                {h.title} · {h.confidence} confidence
              </h5>
              <p>{h.explanation}</p>
              <p>Evidence: {h.evidenceIds.join(", ")}</p>
              <p>Suggested test: {h.test}</p>
              <p>Measure: {h.metric}</p>
            </article>
          ))}
          <h5 className="font-medium">Still unknown</h5>
          <ul>
            {explain.data.story.unknowns.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
          <p className="text-xs">
            References are checked against recorded event IDs. That check cannot
            guarantee the AI’s interpretation is correct.
          </p>
        </div>
      )}
    </article>
  );
}

export default function SessionExplorer() {
  const { user } = useAuth();
  const permitted =
    user?.role === "admin" &&
    ["owner", "operations_manager"].includes(user.staffRole);
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<1 | 7 | 14 | 30>(7);
  const [filter, setFilter] = useState<"all" | "priority" | "friction" | "paid">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const query = trpc.copilot.journeys.useQuery(
    { days, filter },
    { enabled: open && permitted, retry: false, placeholderData: prev => prev }
  );
  const data = query.data;
  // The server applies the filter to the whole window before capping the list.
  const sessions = data?.sessions ?? [];
  if (!permitted) return null;
  return (
    <section className="border bg-white p-5 my-6 text-[#2D2C2C]">
      <button
        className="text-xl font-medium w-full text-left"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Session research {open ? "−" : "+"}
      </button>
      <p className="text-sm mt-2">
        Understand individual journeys and prioritise sales experiments.
        Separate research consent required; available for the last 30 days.
      </p>
      {open && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            <label>
              Window{" "}
              <select
                aria-label="Session window"
                value={days}
                onChange={e => {
                  setDays(Number(e.target.value) as typeof days);
                  setSelected(null);
                }}
                className="border p-2"
              >
                {[1, 7, 14, 30].map(d => (
                  <option key={d} value={d}>
                    {d === 1 ? "Last 24 hours" : `Last ${d} days`}
                  </option>
                ))}
              </select>
            </label>
            <button className="border px-3" onClick={() => query.refetch()}>
              Refresh sessions
            </button>
          </div>
          {query.isLoading && <p>Loading consented sessions…</p>}
          {query.error && <p role="alert">{query.error.message}</p>}
          {data && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  ["Observed sessions", data.patterns.sessions],
                  ["Paid receipt sessions", data.patterns.paidReceiptSessions],
                  ["High intent, inactive", data.patterns.highIntentInactive],
                  [
                    "Shipping near inactivity",
                    `${data.patterns.shippingNearInactivity.count}/${data.patterns.shippingNearInactivity.denominator}`,
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="bg-[#F4F4F0] p-3">
                    <p className="text-xs">{label}</p>
                    <p className="text-2xl">{value}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs">
                {data.limits} Shipping denominator: inactive sessions without a
                paid receipt. “High intent” means cart or checkout activity.
                Inactive means no observation for at least 30 minutes.
              </p>
              {data.previous && (
                <p className="text-sm">
                  Previous equal window: {data.previous.sessions} sessions;{" "}
                  {data.previous.highIntentInactive} high-intent inactive
                  sessions; {data.previous.paidReceiptSessions} paid receipt
                  sessions. Changes describe this opted-in sample, not the whole
                  store.
                </p>
              )}
              <details>
                <summary>Patterns and device comparisons</summary>
                <div className="text-sm space-y-2 mt-2">
                  {data.patterns.signals.map(s => (
                    <p key={s.id}>
                      {s.label}: {s.sessions}/{s.denominator} sessions
                    </p>
                  ))}
                  {(
                    [
                      ["Device", data.patterns.devices],
                      ["Browser", data.patterns.browsers],
                      ["Channel", data.patterns.channels],
                    ] as const
                  ).map(([label, groups]) => (
                    <div key={label}>
                      <strong>{label} groups with at least 5 sessions</strong>
                      {groups.map(g => (
                        <p key={g.group}>
                          {g.group}: {g.paidReceipts}/{g.sessions} paid
                          receipts; {g.cartAdds}/{g.sessions} cart adds;{" "}
                          {g.frictionSessions}/{g.sessions} with friction
                          signals
                        </p>
                      ))}
                    </div>
                  ))}
                  {data.patterns.videoComparison ? (
                    <p>
                      Video: {data.patterns.videoComparison.addedAfterVideo}/
                      {data.patterns.videoComparison.exposed} added after video
                      play. Without recorded video:{" "}
                      {data.patterns.videoComparison.unexposedAdds}/
                      {data.patterns.videoComparison.unexposed} added.{" "}
                      {data.patterns.videoComparison.note}
                    </p>
                  ) : (
                    <p>
                      Video comparison needs at least five sessions in each
                      group and instrumented video exposure.
                    </p>
                  )}
                </div>
              </details>
              <label className="block">
                Prioritise{" "}
                <select
                  aria-label="Session filter"
                  className="border p-2"
                  value={filter}
                  onChange={e => setFilter(e.target.value as typeof filter)}
                >
                  <option value="all">All listed sessions</option>
                  <option value="priority">
                    High intent, inactive without receipt
                  </option>
                  <option value="friction">Friction signals</option>
                  <option value="paid">Paid receipt observed</option>
                </select>
              </label>
              <p className="text-xs">
                {filter === "all"
                  ? <>Showing {data.listed} of {data.total} consented sessions in this window</>
                  : <>{data.matched} of {data.total} consented sessions in this window match this filter; showing {data.listed}</>}
                {data.listed < data.matched ? " (list limit reached)" : ""}, prioritised by high-intent
                inactivity and friction. Filters are applied to the full
                window before the list limit; pattern totals use the full window.
              </p>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {sessions.map(s => (
                  <button
                    key={s.sessionId}
                    className={`block w-full text-left border p-3 ${selected === s.sessionId ? "border-[#6B7A3E] bg-[#F4F4F0]" : ""}`}
                    onClick={() => setSelected(s.sessionId)}
                  >
                    <strong>{s.label}</strong> · {s.outcome}
                    <p className="text-xs">
                      {new Date(s.startedAt).toLocaleString()} · {s.device} ·{" "}
                      {s.channel} · {s.pageCount} pages · {s.foregroundSeconds}s
                      foreground activity
                    </p>
                    <p className="text-xs">
                      {s.primarySignal === "Unknown"
                        ? "No flagged signal"
                        : s.primarySignal}
                    </p>
                  </button>
                ))}
                {!sessions.length && (
                  <p>
                    No matching consented sessions. Tracking starts after
                    consent and does not reconstruct earlier visits.
                  </p>
                )}
              </div>
            </>
          )}
          {selected && <SessionDetail key={selected} id={selected} />}
        </div>
      )}
    </section>
  );
}
