import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FilePenLine,
  Loader2,
  Package,
  ShoppingCart,
  Sparkles,
  Users,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useAdminWorkspace } from "./AdminWorkspaceContext";
import { SidekickRequestGate } from "./sidekickRequestGate";

const POLL_OPTIONS = { staleTime: 30_000, refetchInterval: 60_000 };

function ContextIcon({ kind }: { kind: string }) {
  if (kind === "order") return <ShoppingCart size={15} />;
  if (kind === "product") return <Package size={15} />;
  if (kind === "customer") return <Users size={15} />;
  return <Sparkles size={15} />;
}

export default function AdminSidekickPanel() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { sidekickContext } = useAdminWorkspace();
  const [response, setResponse] = useState<any>(null);
  const responseGate = useRef(new SidekickRequestGate());
  const stats = trpc.admin.stats.useQuery(undefined, POLL_OPTIONS);
  const request = trpc.contextualSidekick.request.useMutation();
  const role = sidekickContext.kind;
  const canGenerate = Boolean(user?.allowedAdminPages?.includes("/admin/copilot"));
  const selected = sidekickContext.recordId
    ? `${sidekickContext.label ?? role} selected`
    : role === "overview"
      ? "Store overview"
      : role[0].toUpperCase() + role.slice(1);

  useEffect(() => {
    responseGate.current.invalidate();
    setResponse(null);
  }, [sidekickContext.kind, sidekickContext.recordId]);

  const priorities = [
    {
      label: "Orders to fulfil",
      value: stats.data?.pendingOrders ?? 0,
      href: "/admin/orders?status=ready_to_pick",
      detail: "Review the pick queue before routine work.",
    },
    {
      label: "Stock to review",
      value: stats.data?.lowStockCount ?? 0,
      href: "/admin/products?filter=low_stock",
      detail: "Check availability and replenishment settings.",
    },
    {
      label: "Unread messages",
      value: stats.data?.unreadMessages ?? 0,
      href: "/admin/messages?status=unread",
      detail: "Keep customer conversations moving.",
    },
  ].filter(item => item.value > 0);
  const workspaceStatus = stats.isError
    ? "Data unavailable"
    : stats.isLoading
      ? "Checking data"
      : "Data ready";

  const currentHelp = (() => {
    if (location === "/admin/orders") return "Use filters to isolate the queue, then open an order to review its next fulfilment step.";
    if (location === "/admin/products") return "Check stock and storefront status together. Changes remain explicit staff actions.";
    if (location === "/admin/customers") return "Open a profile only when you need account history. Customer details stay inside protected workflows.";
    if (location === "/admin/operations") return "Treat each item as a review cue. Acknowledge or change an operational record only after checking it.";
    if (location === "/admin/analytics" || location === "/admin/intelligence") return "Use current data to form a test. It cannot prove why a customer acted.";
    return "Start with the work that is waiting, then use the specialist pages for the detail.";
  })();

  const runPreset = () => {
    const sequence = responseGate.current.begin();
    const hasRecord = role === "order" || role === "product";
    const preset = role === "order" && sidekickContext.recordId
      ? "draft_order_checklist"
      : role === "product" && sidekickContext.recordId
        ? "draft_product_task"
        : "explain_priority";
    request.mutate(
      {
        surface: role,
        recordId: hasRecord ? sidekickContext.recordId : undefined,
        preset,
      },
      {
        onSuccess: result => {
          // Context may have changed while the provider was working. Ignore stale output.
          if (!responseGate.current.isCurrent(sequence)) return;
          setResponse(result);
        },
        onError: () => {
          if (!responseGate.current.isCurrent(sequence)) return;
          setResponse({
            state: "request_error",
            message: "The Sidekick request could not be completed. This does not establish an AI provider problem. Refresh and try again after confirming store data is available.",
          });
        },
      },
    );
  };

  return (
    <aside className="admin-sidekick" aria-label="Contextual Sidekick">
      <div className="admin-sidekick-heading">
        <div className="admin-sidekick-kicker"><Sparkles size={13} /> Sidekick</div>
        <span className={`admin-sidekick-status${stats.isError ? " is-error" : stats.isLoading ? " is-loading" : ""}`}>
          <span aria-hidden="true" /> {workspaceStatus}
        </span>
      </div>
      <div className="admin-sidekick-context">
        <ContextIcon kind={role} />
        <div>
          <strong>{selected}</strong>
          <p>{currentHelp}</p>
        </div>
      </div>

      {stats.isError ? (
        <div className="admin-sidekick-empty" role="status">
          <AlertCircle size={16} /> Current priorities are unavailable. The workspace has not treated this as zero.
        </div>
      ) : stats.isLoading ? (
        <div className="admin-sidekick-empty" role="status">Checking the current workspace…</div>
      ) : priorities.length ? (
        <div className="admin-sidekick-list">
          <p className="admin-sidekick-label">Deterministic checks</p>
          {priorities.map(item => (
            <Link key={item.label} href={item.href} className="admin-sidekick-priority">
              <span className="admin-sidekick-count">{item.value}</span>
              <span><strong>{item.label}</strong><small>{item.detail}</small></span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          ))}
        </div>
      ) : (
        <div className="admin-sidekick-empty">
          <CheckCircle2 size={16} /> Deterministic checks are complete. No priority count is currently above zero.
        </div>
      )}

      <div className="admin-sidekick-generation">
        <p className="admin-sidekick-label">Evidence-backed draft</p>
        {canGenerate ? (
          <button className="admin-sidekick-generate" onClick={runPreset} disabled={request.isPending}>
            {request.isPending ? <Loader2 size={13} className="animate-spin" /> : <FilePenLine size={13} />}
            {request.isPending
              ? "Reviewing context…"
              : role === "order" && sidekickContext.recordId
                ? "Draft fulfilment checklist"
                : role === "product" && sidekickContext.recordId
                  ? "Draft product task"
                  : "Explain current priority"}
          </button>
        ) : (
          <p className="admin-sidekick-restricted">AI assistance is not available for this staff role.</p>
        )}
        {response && (
          <div className="admin-sidekick-response" aria-live="polite">
            <span className={response.state === "ready" ? "admin-sidekick-response-label" : "admin-sidekick-unavailable"}>
              {response.state === "ready"
                ? "Draft for review"
                : response.state === "deterministic_unavailable"
                  ? "Store data unavailable"
                  : response.state === "request_error"
                    ? "Request unavailable"
                    : "AI generation unavailable"}
            </span>
            {response.interpretation ? (
              <>
                <strong>{response.interpretation.headline}</strong>
                <p>{response.interpretation.explanation}</p>
                <p><b>Next step:</b> {response.interpretation.recommendedNextStep}</p>
                <p className="admin-sidekick-evidence">Evidence: {response.interpretation.evidenceIds.join(", ")}. Confidence: {response.interpretation.confidence}.</p>
              </>
            ) : <p>{response.message}</p>}
            {response.deterministic?.record?.limitation ? <p className="admin-sidekick-evidence">Check: {response.deterministic.record.limitation}</p> : null}
          </div>
        )}
      </div>

      <div className="admin-sidekick-actions">
        {canGenerate ? (
          <Link href="/admin/copilot" className="admin-sidekick-link">
            Open full Sidekick workspace <ArrowUpRight size={13} />
          </Link>
        ) : null}
        <p>Generation is explicit and advisory. This panel never sends customer messages or changes records.</p>
      </div>
    </aside>
  );
}
