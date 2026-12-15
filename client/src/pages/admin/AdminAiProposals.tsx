import ApprovalReview, { DraftEditor } from "@/components/ApprovalReview";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Sparkles, Loader2, Check, X, Wand2, Brain, ClipboardList, Plus, Trash2 } from "lucide-react";

const STATUS_COLOR: Record<string, string> = {
  pending: "text-amber-700", approved: "text-blue-700", applied: "text-green-700",
  rejected: "text-gray-600", failed: "text-red-700",
};

const CATEGORY_COLORS: Record<string, string> = {
  strategy: "bg-purple-500/15 text-purple-700",
  product: "bg-blue-500/15 text-blue-700",
  customer: "bg-green-500/15 text-green-700",
  operations: "bg-orange-500/15 text-orange-700",
  other: "bg-gray-500/15 text-gray-600",
};

type Tab = "proposals" | "memory" | "auditlog";

export default function AdminAiProposals() {
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<Tab>("proposals");

  // Proposals state
  const [status, setStatus] = useState<"pending" | "applied" | "rejected" | "failed" | "all">("pending");
  const list = trpc.aiEdits.list.useQuery({ status });
  const propose = trpc.aiEdits.propose.useMutation({ onSuccess: () => { utils.aiEdits.list.invalidate(); setInstruction(""); setError(null); } });
  const [reviewIds, setReviewIds] = useState<number[] | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const reject = trpc.aiEdits.reject.useMutation({ onSuccess: () => utils.aiEdits.list.invalidate() });
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Business memory state
  const memoryList = trpc.memory.list.useQuery(undefined, { enabled: tab === "memory" });
  const memoryAdd = trpc.memory.add.useMutation({ onSuccess: () => { utils.memory.list.invalidate(); setMemContent(""); setMemCategory("other"); } });
  const memoryDelete = trpc.memory.delete.useMutation({ onSuccess: () => utils.memory.list.invalidate() });
  const [memContent, setMemContent] = useState("");
  const [memCategory, setMemCategory] = useState<"strategy" | "product" | "customer" | "operations" | "other">("other");

  // Audit log state
  const auditLog = trpc.auditLog.list.useQuery(undefined, { enabled: tab === "auditlog" });

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "proposals", label: "AI Proposals", icon: <Wand2 size={14} /> },
    { id: "memory", label: "Business Memory", icon: <Brain size={14} /> },
    { id: "auditlog", label: "Audit Log", icon: <ClipboardList size={14} /> },
  ];

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto">
        <AdminPageHeader title="AI Proposals" description="Prepare product and journal changes for exact human approval" backHref="/admin/copilot" backLabel="Back to Co-Pilot" breadcrumbs={[{ label: "AI Hub", href: "/admin/copilot" }]} />
        <p className="text-sm text-gray-600 mb-6">Manage AI proposals, persistent business context, and admin action history.</p>

        {/* Tab bar */}
        <div className="flex gap-1 mb-6 border-b border-[#2D2C2C]/8 pb-1">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs rounded-t-md transition-colors ${tab === t.id ? "bg-[#2D2C2C]/15 text-[#586633] border-b-2 border-[#6B7A3E]" : "text-gray-600 hover:text-gray-700"}`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {reviewIds && <ApprovalReview key={reviewIds.join(",")} ids={reviewIds} close={() => { setReviewIds(null); setSelected([]); }} />}
        {selected.length > 0 && !reviewIds && <button className="border px-4 py-2 mb-4" onClick={() => setReviewIds(selected)}>Review selected batch ({selected.length})</button>}
        {/* ── AI Proposals Tab ── */}
        {tab === "proposals" && (
          <>
            <div className="bg-white border border-[#2D2C2C]/8 rounded-none p-5 mb-6">
              <p className="text-xs text-gray-600 mb-3">Describe a change. The AI drafts a structured proposal; nothing is applied until you approve it.</p>
              <textarea
                value={instruction}
                onChange={e => setInstruction(e.target.value)}
                rows={3}
                placeholder="e.g. Write a short draft journal post about peptide stability, or update DERMASHIELD's meta description for SEO."
                className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-md px-3.5 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50"
              />
              {error && <p className="text-xs text-red-700 mt-2">{error}</p>}
              <div className="flex justify-end mt-3">
                <button
                  onClick={() => { setError(null); propose.mutate({ instruction }, { onError: e => setError(e.message) }); }}
                  disabled={propose.isPending || instruction.trim().length < 4}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:bg-[#E7E8EB] disabled:text-[#596273] disabled:opacity-100"
                >
                  {propose.isPending ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} Draft Proposal
                </button>
              </div>
            </div>

            <div className="flex gap-1 mb-4">
              {(["pending", "applied", "rejected", "failed", "all"] as const).map(s => (
                <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 text-[11px] rounded-md capitalize ${status === s ? "bg-[#2D2C2C]/20 text-[#586633]" : "text-gray-600 hover:text-gray-700"}`}>{s}</button>
              ))}
            </div>

            {list.isLoading ? <p className="text-sm text-gray-600">Loading…</p> : (list.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-gray-600 py-8 text-center">No {status === "all" ? "" : status} proposals.</p>
            ) : (
              <div className="space-y-2">
                {list.data!.map(pr => (
                  <div key={pr.id} className="bg-white border border-[#2D2C2C]/8 rounded-sm p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-600">{pr.type} · <span className={STATUS_COLOR[pr.status] ?? "text-gray-600"}>{pr.status}</span></span>
                      {pr.status === "pending" && (
                        <div className="flex gap-1">
                          <input aria-label={`Select proposal ${pr.id}`} type="checkbox" checked={selected.includes(pr.id)} onChange={e => setSelected(ids => e.target.checked ? [...ids, pr.id] : ids.filter(id => id !== pr.id))} /><button onClick={() => setReviewIds([pr.id])} className="flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-green-500/15 text-green-700 hover:bg-green-500/25"><Check size={12} /> Review changes</button>
                          <button onClick={() => reject.mutate({ id: pr.id })} className="flex items-center gap-1 px-2 py-1 text-[11px] rounded text-gray-600 hover:text-red-700"><X size={12} /> Reject</button>
                        </div>
                      )}
                    </div>
                    <p className="text-sm text-[#2D2C2C]">{pr.summary}</p>
                    {pr.status === "pending" && <DraftEditor id={pr.id} payload={pr.payload} />}
                    {pr.resultNote && <p className="text-[11px] text-gray-600 mt-1">{pr.resultNote}</p>}
                    <details className="mt-2">
                      <summary className="text-[11px] text-gray-600 cursor-pointer">View payload</summary>
                      <pre className="text-[10px] text-gray-600 bg-[#F4F4F0] rounded p-2 mt-1 overflow-x-auto">{JSON.stringify(pr.payload, null, 2)}</pre>
                    </details>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Business Memory Tab (B-06) ── */}
        {tab === "memory" && (
          <>
            <div className="bg-white border border-[#2D2C2C]/8 rounded-none p-5 mb-6">
              <p className="text-xs text-gray-600 mb-3">
                Add key facts you want the AI intelligence assistant to always remember. These are injected into every AI analysis session.
              </p>
              <div className="flex gap-2 mb-2">
                <select
                  value={memCategory}
                  onChange={e => setMemCategory(e.target.value as typeof memCategory)}
                  className="bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-md px-3 py-2 text-xs text-[#2D2C2C] focus:outline-none focus:border-[#6B7A3E]/50"
                >
                  <option value="strategy">Strategy</option>
                  <option value="product">Product</option>
                  <option value="customer">Customer</option>
                  <option value="operations">Operations</option>
                  <option value="other">Other</option>
                </select>
                <textarea
                  value={memContent}
                  onChange={e => setMemContent(e.target.value)}
                  rows={2}
                  placeholder="e.g. We are launching a new retinol serum in Q3 2026 targeting 35-55 age group."
                  className="flex-1 bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-md px-3.5 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50"
                />
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => memoryAdd.mutate({ category: memCategory, content: memContent })}
                  disabled={memoryAdd.isPending || memContent.trim().length < 4}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50"
                >
                  {memoryAdd.isPending ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Add Memory
                </button>
              </div>
            </div>

            {memoryList.isLoading ? <p className="text-sm text-gray-600">Loading…</p> : (memoryList.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-gray-600 py-8 text-center">No business memory entries yet. Add context above to improve AI analysis quality.</p>
            ) : (
              <div className="space-y-2">
                {memoryList.data!.map(entry => (
                  <div key={entry.id} className="bg-white border border-[#2D2C2C]/8 rounded-sm p-3 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <span className={`inline-block px-2 py-0.5 text-[10px] rounded-full mb-1 ${CATEGORY_COLORS[entry.category] ?? CATEGORY_COLORS.other}`}>
                        {entry.category}
                      </span>
                      <p className="text-sm text-[#2D2C2C]">{entry.content}</p>
                      <p className="text-[10px] text-gray-600 mt-1">Added {new Date(entry.createdAt).toLocaleDateString()}{entry.addedBy ? ` by ${entry.addedBy}` : ""}</p>
                    </div>
                    <button
                      onClick={() => memoryDelete.mutate({ id: entry.id })}
                      className="text-gray-600 hover:text-red-700 mt-1 shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Audit Log Tab (B-11) ── */}
        {tab === "auditlog" && (
          <>
            <p className="text-xs text-gray-600 mb-4">Application audit trail of recorded admin actions, including approvals, verified changes and failed attempts. Database operators can still alter database records.</p>
            {auditLog.isLoading ? <p className="text-sm text-gray-600">Loading…</p> : (auditLog.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-gray-600 py-8 text-center">No admin actions recorded yet.</p>
            ) : (
              <div className="space-y-1">
                {auditLog.data!.map(entry => (
                  <div key={entry.id} className="bg-white border border-[#2D2C2C]/8 rounded-sm px-3 py-2.5 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-medium text-[#586633]">{entry.action}</span>
                        <span className="text-[10px] text-gray-600">{entry.entity}{entry.entityId ? ` #${entry.entityId}` : ""}</span>
                      </div>
                      {entry.detail && <p className="text-xs text-gray-600">{entry.detail}</p>}
                      <p className="text-[10px] text-gray-600 mt-0.5">
                        {entry.adminEmail ?? "admin"} · {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
