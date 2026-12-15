import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export default function SidekickBriefing({
  compact = false,
  onQuestion,
}: {
  compact?: boolean;
  onQuestion?: (text: string) => void;
}) {
  const { user } = useAuth();
  const permitted =
    user?.role === "admin" &&
    ["owner", "operations_manager"].includes(user.staffRole);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [selected, setSelected] = useState<number | null>(null);
  const query = trpc.copilot.briefing.useQuery(
    { days },
    {
      enabled: permitted,
      staleTime: 60000,
      refetchInterval: 300000,
      retry: false,
    }
  );
  const generate = trpc.copilot.generateBrief.useMutation({
    onSuccess: () => {
      setSelected(null);
      void query.refetch();
    },
  });
  const attempted = useRef("");
  const latest = query.data?.history[0];
  useEffect(() => {
    if (!query.data?.configured || generate.isPending) return;
    if (latest && Date.now() - Date.parse(latest.generatedAt) < 86400000)
      return;
    const key = `${days}:${latest?.id ?? "first"}`;
    if (attempted.current === key) return;
    attempted.current = key;
    generate.mutate({ days, refresh: false });
  }, [query.data?.configured, days, latest?.id, generate.isPending]);
  if (!permitted) return null;
  const brief = query.data?.history.find(r => r.id === selected) ?? latest;
  const download = () => {
    if (!brief) return;
    const i = brief.interpretation;
    const text = [
      `# Reni Sidekick: ${i.headline}`,
      `Generated: ${brief.generatedAt}\nEvidence captured: ${brief.evidenceAt}\nPeriod: ${brief.days} days\nAI interpretation; review before acting.`,
      i.summary,
      ...i.suggestions.map(
        s =>
          `## ${s.title}\n${s.evidenceIds
            .map(id => {
              const f = brief.evidence.find(e => e.id === id);
              return f ? `${f.label}: ${f.value}. ${f.limitation}` : "";
            })
            .join(
              "\n"
            )}\n\nWhat it may mean: ${s.meaning}\nTry next: ${s.nextStep}\nMeasure success: ${s.measureSuccess}\nConfidence: ${s.confidence}`
      ),
      "## Still unknown",
      ...i.unknowns,
    ].join("\n\n");
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/markdown;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `reni-sidekick-${brief.days}d-${brief.generatedAt.slice(0, 10)}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section
      className="sidekick-brief"
      aria-labelledby={
        compact ? "sidekick-summary-title" : "sidekick-brief-title"
      }
    >
      <div className="sidekick-heading">
        <div>
          <p className="admin-eyebrow">PRIVATE BUSINESS ADVISOR</p>
          <h2 id={compact ? "sidekick-summary-title" : "sidekick-brief-title"}>
            {compact
              ? "Your Sidekick briefing"
              : "What deserves your attention"}
          </h2>
          <p>Sales explained. Practical next steps. Always yours to decide.</p>
        </div>
        {compact ? (
          <Link className="admin-button-secondary" href="/admin/copilot">
            Open Sidekick
          </Link>
        ) : (
          <label>
            Report period
            <select
              aria-label="Sidekick report period"
              value={days}
              onChange={e => {
                setDays(Number(e.target.value) as 7 | 30 | 90);
                setSelected(null);
              }}
            >
              {[7, 30, 90].map(d => (
                <option key={d} value={d}>
                  Last {d} days
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {query.isLoading && (
        <p role="status">Gathering your business evidence…</p>
      )}
      {query.error && (
        <p role="alert">
          Business evidence is unavailable.{" "}
          <button onClick={() => query.refetch()}>Retry</button>
        </p>
      )}
      {query.data && !query.data.configured && (
        <p className="sidekick-notice">
          Live evidence is available. Connect the server-side AI provider to
          generate saved interpretations and automatic briefings. No AI report
          has been invented.
        </p>
      )}
      {generate.isPending && (
        <p role="status">Sidekick is preparing and saving your briefing…</p>
      )}
      {generate.error && <p role="alert">{generate.error.message}</p>}
      {brief && (
        <>
          <div className="sidekick-report-intro">
            <span className="sidekick-badge">
              AI interpretation · review before acting
            </span>
            <h3>{brief.interpretation.headline}</h3>
            <p>{brief.interpretation.summary}</p>
            <small>
              Evidence: {new Date(brief.evidenceAt).toLocaleString("en-AU")} ·{" "}
              {brief.days} days · {brief.model}
            </small>
            {Date.now() - Date.parse(brief.evidenceAt) > 86400000 && (
              <p>
                Saved report: more than a day old. Use the latest live evidence
                below.
              </p>
            )}
          </div>
          <div className="sidekick-suggestions">
            {brief.interpretation.suggestions
              .slice(0, compact ? 1 : 5)
              .map((s, i) => (
                <article key={i}>
                  <span className="sidekick-badge">
                    {s.priority} priority · {s.confidence} evidence
                  </span>
                  <h3>{s.title}</h3>
                  <h4>What happened</h4>
                  <ul>
                    {s.evidenceIds.map(id => {
                      const f = brief.evidence.find(e => e.id === id);
                      return f ? (
                        <li key={id}>
                          <strong>
                            {f.label}: {f.value}
                          </strong>
                          <small>{f.limitation}</small>
                        </li>
                      ) : null;
                    })}
                  </ul>
                  <h4>What it may mean</h4>
                  <p>{s.meaning}</p>
                  <h4>Try next</h4>
                  <p>{s.nextStep}</p>
                  <h4>Measure success</h4>
                  <p>{s.measureSuccess}</p>
                  {onQuestion && (
                    <button
                      className="admin-button-secondary"
                      onClick={() =>
                        onQuestion(
                          `Explain how to test this suggestion in plain English: ${s.title}. Use the latest evidence and tell me what remains uncertain.`
                        )
                      }
                    >
                      Help me plan this test
                    </button>
                  )}
                </article>
              ))}
          </div>
          {!compact && brief.interpretation.unknowns.length > 0 && (
            <div className="sidekick-notice">
              <h3>What Sidekick cannot tell yet</h3>
              <ul>
                {brief.interpretation.unknowns.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {!brief && query.data && (
        <div className="sidekick-notice">
          <h3>Evidence-based checks while your AI report is unavailable</h3>
          {query.data.actions.slice(0, compact ? 1 : 3).map(a => (
            <p key={a.title}>
              <strong>{a.title}.</strong> {a.evidence} {a.action}
            </p>
          ))}
          <small>
            These are rule-based checks, not AI-generated interpretations.
          </small>
        </div>
      )}
      {!compact && query.data && (
        <>
          <div className="sidekick-controls">
            <button
              className="admin-button"
              disabled={!query.data.configured || generate.isPending}
              onClick={() => generate.mutate({ days, refresh: true })}
            >
              Generate updated report
            </button>
            <button
              className="admin-button-secondary"
              disabled={!brief}
              onClick={download}
            >
              Download report
            </button>
            <label>
              Saved reports
              <select
                aria-label="Saved Sidekick reports"
                value={selected ?? latest?.id ?? ""}
                onChange={e => setSelected(Number(e.target.value))}
              >
                <option value="" disabled>
                  No saved report selected
                </option>
                {query.data.history.map(r => (
                  <option key={r.id} value={r.id}>
                    {new Date(r.generatedAt).toLocaleString("en-AU")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="sidekick-footnote">
            A fresh briefing is prepared when you visit admin if the latest is
            over a day old. Manual refresh reuses reports under 15 minutes old.
            Up to 10 recent reports are shown; the history query covers 180
            days. Background daily generation requires the documented server
            scheduler.
          </p>
          <details>
            <summary>Explore the live evidence and collection limits</summary>
            <p>
              Captured{" "}
              {new Date(query.data.generatedAt).toLocaleString("en-AU")}.
              Optional browsing and feedback require consent. The AI receives
              aggregate figures, not customer contact details, health answers,
              photos or chat transcripts. Small product, channel, search and
              feedback groups are withheld. Totals are business-confidential,
              not a guarantee of anonymity.
            </p>
            <dl className="sidekick-evidence">
              {query.data.evidence.map(f => (
                <div key={f.id}>
                  <dt>{f.label}</dt>
                  <dd>
                    <strong>{f.value}</strong>
                    <small>{f.limitation}</small>
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
    </section>
  );
}
