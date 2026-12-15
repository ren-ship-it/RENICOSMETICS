import { useState } from "react";
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown, Eye, EyeOff, HelpCircle, GripVertical, Check, X } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";

type FaqRow = {
  id: number;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  active: boolean;
  createdAt: Date;
};

function FaqForm({
  initial,
  onSave,
  onCancel,
  isSaving,
}: {
  initial?: Partial<FaqRow>;
  onSave: (data: { question: string; answer: string; category: string; sortOrder: number }) => void;
  onCancel: () => void;
  isSaving: boolean;
}) {
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [answer, setAnswer] = useState(initial?.answer ?? "");
  const [category, setCategory] = useState(initial?.category ?? "General");
  const [sortOrder, setSortOrder] = useState(initial?.sortOrder ?? 0);

  const canSave = question.trim().length > 0 && answer.trim().length > 0;

  return (
    <div className="bg-white border border-[#6B7A3E]/30 rounded-none p-5 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Question</label>
          <input
            type="text"
            value={question}
            onChange={e => setQuestion(e.target.value)}
            placeholder="What makes Reni different from other skincare brands?"
            className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50"
            maxLength={512}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Category</label>
            <input
              type="text"
              value={category}
              onChange={e => setCategory(e.target.value)}
              placeholder="General"
              className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50"
              maxLength={128}
            />
          </div>
          <div>
            <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Sort Order</label>
            <input
              type="number"
              value={sortOrder}
              onChange={e => setSortOrder(parseInt(e.target.value) || 0)}
              className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] focus:outline-none focus:border-[#6B7A3E]/50"
              min={0}
            />
          </div>
        </div>
      </div>
      <div>
        <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Answer</label>
        <textarea
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          placeholder="Provide a clear, helpful answer..."
          rows={4}
          className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 resize-none focus:outline-none focus:border-[#6B7A3E]/50"
          maxLength={5000}
        />
        <p className="text-[10px] text-gray-600 mt-1 text-right">{answer.length}/5000</p>
      </div>
      <div className="flex gap-2 justify-end">
        <button onClick={onCancel} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C] border border-[#2D2C2C]/10 rounded-sm">Cancel</button>
        <button
          onClick={() => onSave({ question: question.trim(), answer: answer.trim(), category: category.trim() || "General", sortOrder })}
          disabled={!canSave || isSaving}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2D2C2C]/20 text-[#586633] hover:bg-[#2D2C2C]/30 border border-[#6B7A3E]/30 rounded-sm disabled:opacity-50"
        >
          <Check size={12} /> {isSaving ? "Saving..." : "Save FAQ"}
        </button>
      </div>
    </div>
  );
}

function FaqCard({ faq, onEdit, onDelete, onToggle, isDeleting }: {
  faq: FaqRow;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
  isDeleting: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={`bg-white border rounded-none overflow-hidden ${faq.active ? "border-[#2D2C2C]/12" : "border-[#2D2C2C]/10 bg-gray-50"}`}>
      <div className="flex items-start gap-3 p-4">
        <GripVertical size={14} className="text-gray-700 mt-0.5 flex-shrink-0 cursor-grab" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#2D2C2C]/10 text-[#586633] font-semibold">{faq.category}</span>
            <span className="text-[10px] text-gray-600">Sort: {faq.sortOrder}</span>
            {!faq.active && <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-500/15 text-gray-600 font-semibold">Hidden</span>}
          </div>
          <p className="text-sm font-semibold text-[#2D2C2C]">{faq.question}</p>
          {expanded && (
            <p className="text-sm text-gray-600 mt-2 leading-relaxed">{faq.answer}</p>
          )}
          <button onClick={() => setExpanded(e => !e)} className="flex items-center gap-1 text-[11px] text-gray-600 hover:text-gray-600 mt-1.5">
            {expanded ? <><ChevronUp size={11} /> Hide answer</> : <><ChevronDown size={11} /> Preview answer</>}
          </button>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={onToggle} className={`p-1.5 rounded-sm ${faq.active ? "text-emerald-700 hover:bg-emerald-500/10" : "text-gray-600 hover:bg-[#EAEADF]/5"}`} title={faq.active ? "Hide from storefront" : "Show on storefront"}>
            {faq.active ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>
          <button onClick={onEdit} className="p-1.5 rounded-sm text-gray-600 hover:text-[#586633] hover:bg-[#2D2C2C]/10">
            <Pencil size={13} />
          </button>
          <button onClick={onDelete} disabled={isDeleting} className="p-1.5 rounded-sm text-gray-600 hover:text-red-700 hover:bg-red-500/10 disabled:opacity-50">
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminFAQ() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const utils = trpc.useUtils();

  const list = trpc.faq.adminList.useQuery();
  const create = trpc.faq.create.useMutation({ onSuccess: () => { utils.faq.adminList.invalidate(); setShowAddForm(false); } });
  const update = trpc.faq.update.useMutation({ onSuccess: () => { utils.faq.adminList.invalidate(); setEditingId(null); } });
  const remove = trpc.faq.remove.useMutation({ onSuccess: () => utils.faq.adminList.invalidate() });

  const grouped = (list.data ?? []).reduce<Record<string, FaqRow[]>>((acc, faq) => {
    const cat = faq.category || "General";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(faq as FaqRow);
    return acc;
  }, {});

  const totalActive = (list.data ?? []).filter(f => f.active).length;
  const totalHidden = (list.data ?? []).filter(f => !f.active).length;

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <AdminPageHeader title="FAQ Editor" description="Manage frequently asked questions shown on the storefront" backHref="/admin/content" backLabel="Back to Content" breadcrumbs={[{ label: "Content", href: "/admin/content" }]} />
            <p className="text-sm text-gray-600">
              {totalActive} active · {totalHidden} hidden. Changes appear on the <span className="text-[#586633]">/faq</span> page immediately.
            </p>
          </div>
          <button
            onClick={() => { setShowAddForm(true); setEditingId(null); }}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2D2C2C] text-[#FAFAF7] rounded-sm hover:bg-[#2D2C2C]/90 flex-shrink-0"
          >
            <Plus size={13} /> Add FAQ
          </button>
        </div>

        {/* Add form */}
        {showAddForm && (
          <div className="mb-6">
            <FaqForm
              onSave={data => create.mutate(data)}
              onCancel={() => setShowAddForm(false)}
              isSaving={create.isPending}
            />
          </div>
        )}

        {/* FAQ list grouped by category */}
        {list.isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (list.data?.length ?? 0) === 0 ? (
          <div className="text-center py-16 text-gray-600">
            <HelpCircle size={32} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm mb-1">No FAQs yet.</p>
            <p className="text-xs text-gray-700">Click "Add FAQ" to create the first entry.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b)).map(([category, faqs]) => (
              <div key={category}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs font-semibold text-[#586633] uppercase tracking-widest">{category}</span>
                  <div className="flex-1 h-px bg-[#EAEADF]/5" />
                  <span className="text-[10px] text-gray-600">{faqs.length} item{faqs.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="space-y-2">
                  {faqs.sort((a, b) => a.sortOrder - b.sortOrder).map(faq => (
                    editingId === faq.id ? (
                      <FaqForm
                        key={faq.id}
                        initial={faq}
                        onSave={data => update.mutate({ id: faq.id, ...data })}
                        onCancel={() => setEditingId(null)}
                        isSaving={update.isPending}
                      />
                    ) : (
                      <FaqCard
                        key={faq.id}
                        faq={faq}
                        onEdit={() => { setEditingId(faq.id); setShowAddForm(false); }}
                        onDelete={() => { if (window.confirm("Delete this FAQ entry? This cannot be undone.")) remove.mutate({ id: faq.id }); }}
                        onToggle={() => update.mutate({ id: faq.id, active: !faq.active })}
                        isDeleting={remove.isPending && remove.variables?.id === faq.id}
                      />
                    )
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tip */}
        <div className="mt-8 p-4 rounded-none bg-[#EAEADF]/[0.02] border border-[#2D2C2C]/5">
          <p className="text-[11px] text-gray-600 leading-relaxed">
            <span className="text-gray-600 font-semibold">Tips:</span> Use the Sort Order field to control the display order within each category (lower = first). Toggle visibility with the eye icon to hide entries without deleting them. The storefront FAQ page groups entries by category automatically.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}
