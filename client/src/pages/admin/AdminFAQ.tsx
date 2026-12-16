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

type FaqDraft = Pick<FaqRow, "question" | "answer" | "category" | "sortOrder" | "active">;

function FaqForm({
  value,
  onChange,
  onSave,
  onCancel,
  isSaving,
  disabled = false,
}: {
  value: FaqDraft;
  onChange: (next: FaqDraft) => void;
  onSave: (data: { question: string; answer: string; category: string; sortOrder: number }) => void;
  onCancel: () => void;
  isSaving: boolean;
  disabled?: boolean;
}) {
  const canSave = value.question.trim().length > 0 && value.answer.trim().length > 0;

  return (
    <div className="bg-white border border-[#6B7A3E]/30 rounded-none p-5 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Question</label>
          <input
            type="text"
            value={value.question}
            onChange={e => onChange({ ...value, question: e.target.value })}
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
              value={value.category}
              onChange={e => onChange({ ...value, category: e.target.value })}
              placeholder="General"
              className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50"
              maxLength={128}
            />
          </div>
          <div>
            <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Sort Order</label>
            <input
              type="number"
              value={value.sortOrder}
              onChange={e => onChange({ ...value, sortOrder: parseInt(e.target.value) || 0 })}
              className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] focus:outline-none focus:border-[#6B7A3E]/50"
              min={0}
            />
          </div>
        </div>
      </div>
      <div>
        <label className="block text-[10px] text-gray-600 uppercase tracking-widest font-semibold mb-1.5">Answer</label>
        <textarea
          value={value.answer}
          onChange={e => onChange({ ...value, answer: e.target.value })}
          placeholder="Provide a clear, helpful answer..."
          rows={4}
          className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2.5 text-sm text-[#2D2C2C] placeholder-gray-600 resize-none focus:outline-none focus:border-[#6B7A3E]/50"
          maxLength={5000}
        />
        <p className="text-[10px] text-gray-600 mt-1 text-right">{value.answer.length}/5000</p>
      </div>
      <div className="flex gap-2 justify-end">
        <button onClick={onCancel} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C] border border-[#2D2C2C]/10 rounded-sm">Cancel</button>
        <button
          onClick={() => onSave({ question: value.question.trim(), answer: value.answer.trim(), category: value.category.trim() || "General", sortOrder: value.sortOrder })}
          disabled={!canSave || isSaving || disabled}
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
  const [addDraft, setAddDraft] = useState<FaqDraft | null>(null);
  const [editing, setEditing] = useState<{ id: number; draft: FaqDraft } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const utils = trpc.useUtils();

  const list = trpc.faq.adminList.useQuery();
  const listAvailable = !list.isLoading && !list.isError && Array.isArray(list.data);
  const changeCouldNotBeConfirmed = "This FAQ change could not be confirmed. Refresh the FAQ list before trying again.";
  const create = trpc.faq.create.useMutation({
    onSuccess: () => { utils.faq.adminList.invalidate(); setNotice(null); setAddDraft(null); setShowAddForm(false); },
    onError: () => setNotice(changeCouldNotBeConfirmed),
  });
  const update = trpc.faq.update.useMutation({
    onSuccess: () => { utils.faq.adminList.invalidate(); setNotice(null); setEditing(null); },
    onError: () => setNotice(changeCouldNotBeConfirmed),
  });
  const remove = trpc.faq.remove.useMutation({
    onSuccess: () => { utils.faq.adminList.invalidate(); setNotice(null); },
    onError: () => setNotice(changeCouldNotBeConfirmed),
  });
  const retryList = () => {
    setNotice(null);
    void list.refetch();
  };
  const blankDraft: FaqDraft = { question: "", answer: "", category: "General", sortOrder: 0, active: true };
  const editingForm = editing ? (
    <FaqForm
      value={editing.draft}
      onChange={draft => setEditing(current => current?.id === editing.id ? { ...current, draft } : current)}
      onSave={data => { if (listAvailable) { setNotice(null); update.mutate({ id: editing.id, ...data }); } }}
      onCancel={() => setEditing(null)}
      isSaving={update.isPending}
      disabled={!listAvailable}
    />
  ) : null;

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
              {listAvailable ? `${totalActive} active · ${totalHidden} hidden.` : "FAQ counts are unavailable."} Changes appear on the <span className="text-[#586633]">/faq</span> page immediately.
            </p>
          </div>
          <button
            onClick={() => { if (listAvailable) { setNotice(null); setAddDraft(blankDraft); setShowAddForm(true); setEditing(null); } }}
            disabled={!listAvailable}
            title={!listAvailable ? "Wait for the FAQ list to load before making changes." : undefined}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2D2C2C] text-[#FAFAF7] rounded-sm hover:bg-[#2D2C2C]/90 flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus size={13} /> Add FAQ
          </button>
        </div>
        {notice && listAvailable && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            <p>{notice}</p>
            <button type="button" onClick={retryList} disabled={list.isFetching} className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-sm border border-red-300 text-red-800 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed">
              {list.isFetching ? "Refreshing…" : "Refresh FAQ list"}
            </button>
          </div>
        )}

        {/* Add form */}
        {showAddForm && (
          <div className="mb-6">
            <FaqForm
              value={addDraft ?? blankDraft}
              onChange={setAddDraft}
              onSave={data => { if (listAvailable) { setNotice(null); create.mutate(data); } }}
              onCancel={() => { setAddDraft(null); setShowAddForm(false); }}
              isSaving={create.isPending}
              disabled={!listAvailable}
            />
          </div>
        )}

        {/* FAQ list grouped by category */}
        {list.isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin" aria-label="Loading FAQ records" />
          </div>
        ) : list.isError || !listAvailable ? (
          <>
            <div className="rounded-sm border border-red-200 bg-red-50 p-4" role="alert">
              <p className="text-sm font-medium text-red-800">FAQ records could not be loaded.</p>
              <p className="mt-1 text-xs leading-relaxed text-red-800">Refresh the list before making changes. No FAQ changes can be confirmed while it is unavailable.</p>
              <button type="button" onClick={retryList} disabled={list.isFetching} className="mt-3 px-3 py-1.5 text-xs font-medium rounded-sm border border-red-300 text-red-800 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed">
                {list.isFetching ? "Retrying…" : "Retry loading FAQs"}
              </button>
            </div>
            {editing && <div className="mt-6">{editingForm}</div>}
          </>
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
                    editing?.id === faq.id ? (
                      <div key={faq.id}>{editingForm}</div>
                    ) : (
                      <FaqCard
                        key={faq.id}
                        faq={faq}
                        onEdit={() => { if (listAvailable) { setNotice(null); setEditing({ id: faq.id, draft: { question: faq.question, answer: faq.answer, category: faq.category || "General", sortOrder: faq.sortOrder, active: faq.active } }); setShowAddForm(false); } }}
                        onDelete={() => { if (listAvailable && window.confirm("Delete this FAQ entry? This cannot be undone.")) { setNotice(null); remove.mutate({ id: faq.id }); } }}
                        onToggle={() => { if (listAvailable) { setNotice(null); update.mutate({ id: faq.id, active: !faq.active }); } }}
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
