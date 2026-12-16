import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Plus, Trash2, Pencil, X, FileText, MapPin, Loader2, Star, Check, Ban, HelpCircle, Newspaper, Sparkles, Shield, ChevronDown, ChevronUp, AlignLeft, AlignCenter, AlignRight, AlignJustify, Bold, Italic, Underline as UnderlineIcon, Strikethrough, List, ListOrdered, Quote, Link as LinkIcon, Undo, Redo, Code, Minus, Table as TableIcon, Image as ImageIcon, Highlighter, Palette } from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Underline as UnderlineExt } from "@tiptap/extension-underline";
import { TextAlign } from "@tiptap/extension-text-align";
import { Color } from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import { Highlight } from "@tiptap/extension-highlight";
import { Link as LinkExt } from "@tiptap/extension-link";
import { Table as TableExt } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Image as ImageExt } from "@tiptap/extension-image";
import ContentWorkspace from "@/components/ContentWorkspace";

// ── AI fill button (inline, used inside uncontrolled form managers) ────────────
function AiFillBtn({ field, context, onFill }: { field: string; context?: string; onFill: (v: string) => void }) {
  const fill = trpc.copilot.fillField.useMutation({ onSuccess: d => onFill(d.value) });
  return (
    <button
      type="button"
      onClick={() => fill.mutate({ field, context })}
      disabled={fill.isPending}
      className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border border-[#6B7A3E]/30 text-[#586633] hover:bg-[#2D2C2C]/10 disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {fill.isPending ? <Loader2 size={9} className="animate-spin" /> : <Sparkles size={9} />}
      {fill.isPending ? "Generating..." : "AI Fill"}
    </button>
  );
}

type Tab = "workspace" | "journal" | "stockists" | "reviews" | "faq" | "press" | "policies";

const field = "w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-md px-3 py-2 text-sm text-[#2D2C2C] focus:outline-none focus:border-[#6B7A3E]/50";
const label = "block text-[11px] uppercase tracking-wider text-gray-600 mb-1";

// ── Journal editor ───────────────────────────────────────────────────────────
function JournalManager() {
  const utils = trpc.useUtils();
  const list = trpc.content.journalAdminList.useQuery();
  const save = trpc.content.journalSave.useMutation({ onSuccess: () => { utils.content.journalAdminList.invalidate(); setEditing(null); } });
  const del = trpc.content.journalDelete.useMutation({ onSuccess: () => utils.content.journalAdminList.invalidate() });
  const [editing, setEditing] = useState<any | null>(null);

  const blank = { slug: "", title: "", category: "Science", excerpt: "", content: "", image: "", author: "", readTime: "", status: "published" as const };

  return (
    <div>
      <div className="flex justify-end mb-3">
        <button onClick={() => setEditing({ ...blank })} className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949]">
          <Plus size={13} /> New Post
        </button>
      </div>

      {list.isLoading ? <p className="text-sm text-gray-600">Loading…</p> : (list.data?.length ?? 0) === 0 ? (
        <p className="text-sm text-gray-600 py-8 text-center">No posts yet. Run <code>pnpm seed:content</code> or create one.</p>
      ) : (
        <div className="space-y-2">
          {list.data!.map(p => (
            <div key={p.id} className="flex items-center justify-between bg-white border border-[#2D2C2C]/8 rounded-sm p-3">
              <div className="min-w-0">
                <p className="text-sm text-[#2D2C2C] truncate">{p.title}</p>
                <p className="text-[11px] text-gray-600">/{p.slug} · {p.category} · <span className={p.status === "published" ? "text-green-700" : "text-amber-700"}>{p.status}</span></p>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <button onClick={() => setEditing({ ...p, relatedProductSlugs: undefined })} className="p-2 text-gray-600 hover:text-[#2D2C2C]" aria-label="Edit"><Pencil size={14} /></button>
                <button onClick={() => { if (confirm(`Delete "${p.title}"?`)) del.mutate({ id: p.id }); }} className="p-2 text-gray-600 hover:text-red-700" aria-label="Delete"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setEditing(null)}>
          <div className="bg-white border border-[#2D2C2C]/10 rounded-none w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#2D2C2C]">{editing.id ? "Edit Post" : "New Post"}</h3>
              <button onClick={() => setEditing(null)} className="text-gray-600 hover:text-[#2D2C2C]"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1"><label className={label}>Title</label><AiFillBtn field="journalTitle" context={editing.category} onFill={v => setEditing((p: any) => ({ ...p, title: v }))} /></div>
                <input className={field} value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} />
              </div>
              <div><label className={label}>Slug</label><input className={field} value={editing.slug} onChange={e => setEditing({ ...editing, slug: e.target.value })} /></div>
              <div><label className={label}>Category</label><input className={field} value={editing.category ?? ""} onChange={e => setEditing({ ...editing, category: e.target.value })} /></div>
              <div><label className={label}>Read time</label><input className={field} value={editing.readTime ?? ""} onChange={e => setEditing({ ...editing, readTime: e.target.value })} /></div>
              <div className="col-span-2"><label className={label}>Image URL</label><input className={field} value={editing.image ?? ""} onChange={e => setEditing({ ...editing, image: e.target.value })} /></div>
              <div className="col-span-2">
                <div className="flex items-center justify-between mb-1"><label className={label}>Excerpt</label><AiFillBtn field="journalExcerpt" context={editing.title} onFill={v => setEditing((p: any) => ({ ...p, excerpt: v }))} /></div>
                <textarea className={field} rows={2} value={editing.excerpt ?? ""} onChange={e => setEditing({ ...editing, excerpt: e.target.value })} />
              </div>
              <div className="col-span-2">
                <div className="flex items-center justify-between mb-1"><label className={label}>Content (blank line between paragraphs)</label><AiFillBtn field="journalContent" context={editing.title + (editing.excerpt ? " — " + editing.excerpt : "")} onFill={v => setEditing((p: any) => ({ ...p, content: v }))} /></div>
                <textarea className={field} rows={10} value={editing.content ?? ""} onChange={e => setEditing({ ...editing, content: e.target.value })} />
              </div>
              <div><label className={label}>Status</label>
                <select className={field} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
                  <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setEditing(null)} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C]">Cancel</button>
              <button
                onClick={() => save.mutate({ id: editing.id, slug: editing.slug, title: editing.title, category: editing.category, excerpt: editing.excerpt, content: editing.content, image: editing.image, author: editing.author, readTime: editing.readTime, status: editing.status })}
                disabled={save.isPending || !editing.slug || !editing.title}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50"
              >
                {save.isPending && <Loader2 size={12} className="animate-spin" />} Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Stockists editor ─────────────────────────────────────────────────────────
function StockistManager() {
  const utils = trpc.useUtils();
  const list = trpc.content.stockistAdminList.useQuery();
  const save = trpc.content.stockistSave.useMutation({ onSuccess: () => { utils.content.stockistAdminList.invalidate(); setEditing(null); } });
  const del = trpc.content.stockistDelete.useMutation({ onSuccess: () => utils.content.stockistAdminList.invalidate() });
  const [editing, setEditing] = useState<any | null>(null);
  const blank = { name: "", type: "", region: "", location: "", url: "", online: true, active: true, sortOrder: 0 };

  return (
    <div>
      <div className="flex justify-end mb-3">
        <button onClick={() => setEditing({ ...blank })} className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949]">
          <Plus size={13} /> New Stockist
        </button>
      </div>
      {list.isLoading ? <p className="text-sm text-gray-600">Loading…</p> : (list.data?.length ?? 0) === 0 ? (
        <p className="text-sm text-gray-600 py-8 text-center">No stockists yet. Run <code>pnpm seed:content</code> or add one.</p>
      ) : (
        <div className="space-y-2">
          {list.data!.map(s => (
            <div key={s.id} className="flex items-center justify-between bg-white border border-[#2D2C2C]/8 rounded-sm p-3">
              <div className="min-w-0">
                <p className="text-sm text-[#2D2C2C] truncate">{s.name} {!s.active && <span className="text-[10px] text-gray-600">(hidden)</span>}</p>
                <p className="text-[11px] text-gray-600">{s.region} · {s.location}</p>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <button onClick={() => setEditing({ ...s })} className="p-2 text-gray-600 hover:text-[#2D2C2C]" aria-label="Edit"><Pencil size={14} /></button>
                <button onClick={() => { if (confirm(`Delete "${s.name}"?`)) del.mutate({ id: s.id }); }} className="p-2 text-gray-600 hover:text-red-700" aria-label="Delete"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setEditing(null)}>
          <div className="bg-white border border-[#2D2C2C]/10 rounded-none w-full max-w-lg p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#2D2C2C]">{editing.id ? "Edit Stockist" : "New Stockist"}</h3>
              <button onClick={() => setEditing(null)} className="text-gray-600 hover:text-[#2D2C2C]"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className={label}>Name</label><input className={field} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></div>
              <div><label className={label}>Region</label><input className={field} value={editing.region ?? ""} onChange={e => setEditing({ ...editing, region: e.target.value })} /></div>
              <div><label className={label}>Type</label><input className={field} value={editing.type ?? ""} onChange={e => setEditing({ ...editing, type: e.target.value })} /></div>
              <div><label className={label}>Location</label><input className={field} value={editing.location ?? ""} onChange={e => setEditing({ ...editing, location: e.target.value })} /></div>
              <div><label className={label}>Sort order</label><input type="number" className={field} value={editing.sortOrder ?? 0} onChange={e => setEditing({ ...editing, sortOrder: Number(e.target.value) })} /></div>
              <div className="col-span-2"><label className={label}>URL</label><input className={field} value={editing.url ?? ""} onChange={e => setEditing({ ...editing, url: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={editing.online} onChange={e => setEditing({ ...editing, online: e.target.checked })} /> Online store</label>
              <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={editing.active} onChange={e => setEditing({ ...editing, active: e.target.checked })} /> Visible</label>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setEditing(null)} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C]">Cancel</button>
              <button
                onClick={() => save.mutate({ id: editing.id, name: editing.name, type: editing.type, region: editing.region, location: editing.location, url: editing.url, online: !!editing.online, active: !!editing.active, sortOrder: Number(editing.sortOrder) || 0 })}
                disabled={save.isPending || !editing.name}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50"
              >
                {save.isPending && <Loader2 size={12} className="animate-spin" />} Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReviewsManager() {
  const utils = trpc.useUtils();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const list = trpc.reviews.adminList.useQuery({ status });
  const moderate = trpc.reviews.moderate.useMutation({ onSuccess: () => utils.reviews.adminList.invalidate() });
  const remove = trpc.reviews.remove.useMutation({ onSuccess: () => utils.reviews.adminList.invalidate() });

  return (
    <div>
      <div className="flex gap-1 mb-4">
        {(["pending", "approved", "rejected", "all"] as const).map(s => (
          <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 text-[11px] rounded-md capitalize ${status === s ? "bg-[#2D2C2C]/20 text-[#586633]" : "text-gray-600 hover:text-gray-700"}`}>{s}</button>
        ))}
      </div>
      {list.isLoading ? <p className="text-sm text-gray-600">Loading…</p> : (list.data?.length ?? 0) === 0 ? (
        <p className="text-sm text-gray-600 py-8 text-center">No {status === "all" ? "" : status} reviews.</p>
      ) : (
        <div className="space-y-2">
          {list.data!.map(r => (
            <div key={r.id} className="bg-white border border-[#2D2C2C]/8 rounded-sm p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="flex">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={12} fill={i < r.rating ? "#6B7A3E" : "transparent"} color="#6B7A3E" />)}</span>
                  <span className="text-xs text-[#2D2C2C]">{r.customerName}</span>
                  <span className="text-[11px] text-gray-600">· {r.productSlug} · <span className={r.status === "approved" ? "text-green-700" : r.status === "rejected" ? "text-red-700" : "text-amber-700"}>{r.status}</span></span>
                </div>
                <div className="flex gap-1">
                  {r.status !== "approved" && <button onClick={() => moderate.mutate({ id: r.id, status: "approved", verified: true })} className="p-1.5 text-gray-600 hover:text-green-700" aria-label="Approve"><Check size={14} /></button>}
                  {r.status !== "rejected" && <button onClick={() => moderate.mutate({ id: r.id, status: "rejected" })} className="p-1.5 text-gray-600 hover:text-amber-700" aria-label="Reject"><Ban size={14} /></button>}
                  <button onClick={() => { if (confirm("Delete this review?")) remove.mutate({ id: r.id }); }} className="p-1.5 text-gray-600 hover:text-red-700" aria-label="Delete"><Trash2 size={14} /></button>
                </div>
              </div>
              {r.title && <p className="text-sm text-[#2D2C2C]">{r.title}</p>}
              <p className="text-[13px] text-gray-700">{r.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Press Strip editor ──────────────────────────────────────────────────────
const PRESS_KEYS = [
  { key: "press_strip_headline", label: "Headline (main statement)", rows: 3, default: "Ingredient information and a considered cosmetic routine." },
  { key: "press_strip_subtext", label: "Supporting line", rows: 2, default: "Read ingredient information and usage guidance for each product. Research on an ingredient does not establish a clinical result for the finished formula." },
  { key: "press_strip_cta_label", label: "CTA label", rows: 1, default: "Read the Science" },
  { key: "press_strip_cta_href", label: "CTA link (e.g. /science)", rows: 1, default: "/science" },
];

function PressStripManager() {
  const utils = trpc.useUtils();
  const allSettings = trpc.siteSettings.getAll.useQuery();
  const set = trpc.siteSettings.set.useMutation({ onSuccess: () => utils.siteSettings.getAll.invalidate() });
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const current = allSettings.data ?? {};

  const handleSave = async () => {
    for (const k of PRESS_KEYS) {
      const val = values[k.key] ?? current[k.key] ?? k.default;
      await set.mutateAsync({ key: k.key, value: val });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (allSettings.isLoading) return <p className="text-sm text-gray-600">Loading…</p>;

  return (
    <div className="space-y-4 max-w-2xl">
      <p className="text-xs text-gray-600 mb-4">Edit the editorial text shown in the dark "Our Standard" section on the homepage.</p>
      {PRESS_KEYS.map(k => (
        <div key={k.key}>
          <label className={label}>{k.label}</label>
          <textarea
            className={field}
            rows={k.rows}
            value={values[k.key] ?? current[k.key] ?? k.default}
            onChange={e => setValues(v => ({ ...v, [k.key]: e.target.value }))}
          />
        </div>
      ))}
      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={set.isPending}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50"
        >
          {set.isPending ? <Loader2 size={12} className="animate-spin" /> : null}
          {saved ? "Saved!" : "Save Changes"}
        </button>
      </div>
    </div>
  );
}

// ── FAQ editor ──────────────────────────────────────────────────────────────
function FaqManager() {
  const utils = trpc.useUtils();
  const list = trpc.content.faqAdminList.useQuery();
  const [editing, setEditing] = useState<any | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const listAvailable = !list.isLoading && !list.isError && Array.isArray(list.data);
  const changeCouldNotBeConfirmed = "This FAQ change could not be confirmed. Refresh the FAQ list before trying again.";
  const save = trpc.content.faqSave.useMutation({
    onSuccess: () => { utils.content.faqAdminList.invalidate(); setNotice(null); setEditing(null); },
    onError: () => setNotice(changeCouldNotBeConfirmed),
  });
  const del = trpc.content.faqDelete.useMutation({
    onSuccess: () => { utils.content.faqAdminList.invalidate(); setNotice(null); },
    onError: () => setNotice(changeCouldNotBeConfirmed),
  });
  const blank = { question: "", answer: "", category: "General", sortOrder: 0, active: true };
  const retryList = () => {
    setNotice(null);
    void list.refetch();
  };

  return (
    <div>
      <div className="flex justify-end mb-3">
        <button
          onClick={() => { if (listAvailable) { setNotice(null); setEditing({ ...blank }); } }}
          disabled={!listAvailable}
          title={!listAvailable ? "Wait for the FAQ list to load before making changes." : undefined}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus size={13} /> New FAQ
        </button>
      </div>
      {notice && !editing && listAvailable && (
        <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          <p>{notice}</p>
          <button type="button" onClick={retryList} disabled={list.isFetching} className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-sm border border-red-300 text-red-800 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed">
            {list.isFetching ? "Refreshing…" : "Refresh FAQ list"}
          </button>
        </div>
      )}
      {list.isLoading ? <p className="text-sm text-gray-600" role="status">Loading FAQ records…</p> : list.isError || !listAvailable ? (
        editing ? null : (
          <div className="rounded-sm border border-red-200 bg-red-50 p-4" role="alert">
            <p className="text-sm font-medium text-red-800">FAQ records could not be loaded.</p>
            <p className="mt-1 text-xs leading-relaxed text-red-800">Refresh the list before making changes. No FAQ changes can be confirmed while it is unavailable.</p>
            <button type="button" onClick={retryList} disabled={list.isFetching} className="mt-3 px-3 py-1.5 text-xs font-medium rounded-sm border border-red-300 text-red-800 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed">
              {list.isFetching ? "Retrying…" : "Retry loading FAQs"}
            </button>
          </div>
        )
      ) : (list.data?.length ?? 0) === 0 ? (
        <p className="text-sm text-gray-600 py-8 text-center">No FAQs yet. Add your first question.</p>
      ) : (
        <div className="space-y-2">
          {list.data!.map(f => (
            <div key={f.id} className="flex items-start justify-between bg-white border border-[#2D2C2C]/8 rounded-sm p-3 gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[#2D2C2C]">{f.question}</p>
                <p className="text-[11px] text-gray-600 mt-0.5 line-clamp-1">{f.answer}</p>
                <p className="text-[10px] text-gray-600 mt-0.5">{f.category} · sort {f.sortOrder} · <span className={f.active ? "text-green-700" : "text-gray-600"}>{f.active ? "visible" : "hidden"}</span></p>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <button onClick={() => { if (listAvailable) { setNotice(null); setEditing({ ...f }); } }} className="p-2 text-gray-600 hover:text-[#2D2C2C]" aria-label="Edit"><Pencil size={14} /></button>
                <button onClick={() => { if (listAvailable && confirm(`Delete this FAQ?`)) { setNotice(null); del.mutate({ id: f.id }); } }} className="p-2 text-gray-600 hover:text-red-700" aria-label="Delete"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setEditing(null)}>
          <div className="bg-white border border-[#2D2C2C]/10 rounded-none w-full max-w-xl p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#2D2C2C]">{editing.id ? "Edit FAQ" : "New FAQ"}</h3>
              <button onClick={() => setEditing(null)} className="text-gray-600 hover:text-[#2D2C2C]"><X size={18} /></button>
            </div>
            {!listAvailable ? (
              <div role="alert" className="mb-4 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                <p className="font-medium">FAQ records could not be loaded.</p>
                <p className="mt-1 text-xs leading-relaxed">Refresh the list before making changes. The draft below has been kept, but it cannot be saved while the list is unavailable.</p>
                <button type="button" onClick={retryList} disabled={list.isFetching} className="mt-3 px-3 py-1.5 text-xs font-medium rounded-sm border border-red-300 text-red-800 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed">
                  {list.isFetching ? "Retrying…" : "Retry loading FAQs"}
                </button>
              </div>
            ) : notice && (
              <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                <p>{notice}</p>
                <button type="button" onClick={retryList} disabled={list.isFetching} className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-sm border border-red-300 text-red-800 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed">
                  {list.isFetching ? "Refreshing…" : "Refresh FAQ list"}
                </button>
              </div>
            )}
            <div className="space-y-3">
              <div><label className={label}>Question</label><input className={field} value={editing.question} onChange={e => setEditing({ ...editing, question: e.target.value })} /></div>
              <div>
                <div className="flex items-center justify-between mb-1"><label className={label}>Answer</label><AiFillBtn field="faqAnswer" context={editing.question} onFill={v => setEditing((p: any) => ({ ...p, answer: v }))} /></div>
                <textarea className={field} rows={4} value={editing.answer} onChange={e => setEditing({ ...editing, answer: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={label}>Category</label><input className={field} value={editing.category ?? ""} onChange={e => setEditing({ ...editing, category: e.target.value })} /></div>
                <div><label className={label}>Sort order</label><input type="number" className={field} value={editing.sortOrder ?? 0} onChange={e => setEditing({ ...editing, sortOrder: Number(e.target.value) })} /></div>
              </div>
              <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={editing.active} onChange={e => setEditing({ ...editing, active: e.target.checked })} /> Visible on storefront</label>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setEditing(null)} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C]">Cancel</button>
              <button
                onClick={() => { if (listAvailable) { setNotice(null); save.mutate({ id: editing.id, question: editing.question, answer: editing.answer, category: editing.category, sortOrder: Number(editing.sortOrder) || 0, active: !!editing.active }); } }}
                disabled={!listAvailable || save.isPending || !editing.question || !editing.answer}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50"
              >
                {save.isPending && <Loader2 size={12} className="animate-spin" />} Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tiptap Rich Text Editor ─────────────────────────────────────────────────
export function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      UnderlineExt,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      LinkExt.configure({ openOnClick: false, autolink: true }),
      TableExt.configure({ resizable: false }),
      TableRow,
      TableCell,
      TableHeader,
      ImageExt,
    ],
    content: value,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  if (!editor) return null;

  const btn = (active: boolean) =>
    `p-1.5 rounded text-xs ${active ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600 hover:text-[#2D2C2C] hover:bg-[#EAEADF]/10"}`;

  const addLink = () => {
    const url = window.prompt("Enter URL");
    if (url) editor.chain().focus().setLink({ href: url }).run();
  };

  const addImage = () => {
    const url = window.prompt("Enter image URL");
    if (url) editor.chain().focus().setImage({ src: url }).run();
  };

  const insertTable = () => {
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  };

  return (
    <div className="border border-[#2D2C2C]/10 rounded-sm overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-0.5 p-2 bg-[#0d0d0d] border-b border-[#2D2C2C]/10">
        {/* History */}
        <button type="button" onClick={() => editor.chain().focus().undo().run()} className={btn(false)} title="Undo"><Undo size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().redo().run()} className={btn(false)} title="Redo"><Redo size={13} /></button>
        <span className="w-px bg-[#EAEADF]/10 mx-1" />
        {/* Headings */}
        {([1, 2, 3, 4, 5, 6] as const).map(level => (
          <button key={level} type="button" onClick={() => editor.chain().focus().toggleHeading({ level }).run()} className={btn(editor.isActive("heading", { level }))} title={`H${level}`}>
            <span className="text-[10px] font-bold">H{level}</span>
          </button>
        ))}
        <span className="w-px bg-[#EAEADF]/10 mx-1" />
        {/* Inline marks */}
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive("bold"))} title="Bold"><Bold size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive("italic"))} title="Italic"><Italic size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={btn(editor.isActive("underline"))} title="Underline"><UnderlineIcon size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive("strike"))} title="Strikethrough"><Strikethrough size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleCode().run()} className={btn(editor.isActive("code"))} title="Inline code"><Code size={13} /></button>
        <span className="w-px bg-[#EAEADF]/10 mx-1" />
        {/* Lists */}
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive("bulletList"))} title="Bullet list"><List size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive("orderedList"))} title="Numbered list"><ListOrdered size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn(editor.isActive("blockquote"))} title="Blockquote"><Quote size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().setHorizontalRule().run()} className={btn(false)} title="Horizontal rule"><Minus size={13} /></button>
        <span className="w-px bg-[#EAEADF]/10 mx-1" />
        {/* Alignment */}
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("left").run()} className={btn(editor.isActive({ textAlign: "left" }))} title="Align left"><AlignLeft size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("center").run()} className={btn(editor.isActive({ textAlign: "center" }))} title="Align center"><AlignCenter size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("right").run()} className={btn(editor.isActive({ textAlign: "right" }))} title="Align right"><AlignRight size={13} /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("justify").run()} className={btn(editor.isActive({ textAlign: "justify" }))} title="Justify"><AlignJustify size={13} /></button>
        <span className="w-px bg-[#EAEADF]/10 mx-1" />
        {/* Link, Image, Table */}
        <button type="button" onClick={addLink} className={btn(editor.isActive("link"))} title="Insert link"><LinkIcon size={13} /></button>
        <button type="button" onClick={addImage} className={btn(false)} title="Insert image"><ImageIcon size={13} /></button>
        <button type="button" onClick={insertTable} className={btn(false)} title="Insert table"><TableIcon size={13} /></button>
        <span className="w-px bg-[#EAEADF]/10 mx-1" />
        {/* Colour + Highlight */}
        <label className={`${btn(false)} cursor-pointer`} title="Text colour">
          <Palette size={13} />
          <input type="color" className="sr-only" onChange={e => editor.chain().focus().setColor(e.target.value).run()} />
        </label>
        <label className={`${btn(false)} cursor-pointer`} title="Highlight">
          <Highlighter size={13} />
          <input type="color" className="sr-only" onChange={e => editor.chain().focus().setHighlight({ color: e.target.value }).run()} />
        </label>
      </div>
      {/* Editor area */}
      <EditorContent
        editor={editor}
        className="prose prose-invert prose-sm max-w-none min-h-[400px] p-4 text-[#2D2C2C] focus:outline-none [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[380px]"
      />
    </div>
  );
}

// ── Policy Pages Manager ─────────────────────────────────────────────────────
const POLICY_SLUGS = [
  { slug: "privacy", label: "Privacy Policy" },
  { slug: "terms", label: "Terms of Service" },
  { slug: "shipping", label: "Shipping Policy" },
  { slug: "returns", label: "Returns Policy" },
  { slug: "cookie-policy", label: "Cookie Policy" },
  { slug: "disclaimer", label: "Disclaimer" },
];

function PoliciesManager() {
  const utils = trpc.useUtils();
  const list = trpc.content.policyAdminList.useQuery();
  const save = trpc.content.policySave.useMutation({
    onSuccess: () => {
      utils.content.policyAdminList.invalidate();
      setEditing(null);
    },
  });
  const [editing, setEditing] = useState<{ slug: string; title: string; contentHtml: string; metaTitle?: string; metaDescription?: string } | null>(null);

  const openEditor = (slug: string, title: string) => {
    const existing = list.data?.find(p => p.slug === slug);
    setEditing({
      slug,
      title,
      contentHtml: existing?.contentHtml ?? "",
      metaTitle: existing?.metaTitle ?? "",
      metaDescription: existing?.metaDescription ?? "",
    });
  };

  return (
    <div>
      {list.isLoading ? (
        <p className="text-sm text-gray-600">Loading…</p>
      ) : (
        <div className="space-y-2">
          {POLICY_SLUGS.map(({ slug, label }) => {
            const existing = list.data?.find(p => p.slug === slug);
            return (
              <div key={slug} className="flex items-center justify-between bg-white border border-[#2D2C2C]/8 rounded-sm p-3">
                <div className="min-w-0">
                  <p className="text-sm text-[#2D2C2C]">{label}</p>
                  <p className="text-[11px] text-gray-600">
                    /{slug} ·{" "}
                    {existing ? (
                      <span className="text-green-700">Saved in DB · last updated {new Date(existing.updatedAt).toLocaleDateString("en-AU")}</span>
                    ) : (
                      <span className="text-amber-700">Using hardcoded fallback</span>
                    )}
                  </p>
                </div>
                <button
                  onClick={() => openEditor(slug, label)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] flex-shrink-0"
                >
                  <Pencil size={12} /> {existing ? "Edit" : "Create"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/70 overflow-y-auto" onClick={() => setEditing(null)}>
          <div className="bg-white border border-[#2D2C2C]/10 rounded-none w-full max-w-4xl my-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-[#2D2C2C]/10">
              <div>
                <h3 className="text-sm font-semibold text-[#2D2C2C]">{editing.title}</h3>
                <p className="text-[11px] text-gray-600 mt-0.5">/{editing.slug} · Rich text editor · Changes saved to database</p>
              </div>
              <button onClick={() => setEditing(null)} className="text-gray-600 hover:text-[#2D2C2C]"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              {/* Meta fields */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Meta Title (optional)</label>
                  <input className={field} value={editing.metaTitle ?? ""} onChange={e => setEditing({ ...editing, metaTitle: e.target.value })} placeholder={editing.title} />
                </div>
                <div>
                  <label className={label}>Meta Description (optional)</label>
                  <input className={field} value={editing.metaDescription ?? ""} onChange={e => setEditing({ ...editing, metaDescription: e.target.value })} placeholder="160 characters max" />
                </div>
              </div>
              {/* Rich text editor */}
              <div>
                <label className={label}>Content</label>
                <RichTextEditor value={editing.contentHtml} onChange={html => setEditing({ ...editing, contentHtml: html })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 p-5 border-t border-[#2D2C2C]/10">
              <button onClick={() => setEditing(null)} className="px-4 py-2 text-xs text-gray-600 hover:text-[#2D2C2C]">Cancel</button>
              <button
                onClick={() => save.mutate({ slug: editing.slug, title: editing.title, contentHtml: editing.contentHtml, metaTitle: editing.metaTitle, metaDescription: editing.metaDescription })}
                disabled={save.isPending}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:opacity-50"
              >
                {save.isPending ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                {save.isPending ? "Saving…" : "Save Policy"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminContent() {
  const [tab, setTab] = useState<Tab>("workspace");
  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
        <AdminPageHeader title="Content" description="Manage journal posts, stockists, reviews, FAQs, press, and policies" backHref="/admin" backLabel="Back to Dashboard" />
        <p className="text-sm text-gray-600 mb-6">Draft, review and publish connected storefront content. Legacy editors remain available below.</p>
        <div className="flex gap-1 mb-6 p-1 rounded-sm bg-[#EAEADF]/5 overflow-x-auto scrollbar-none">
          <button onClick={() => setTab("workspace")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "workspace" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><Sparkles size={13} /> Workspace</button>
          <button onClick={() => setTab("journal")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "journal" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><FileText size={13} /> Journal</button>
          <button onClick={() => setTab("stockists")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "stockists" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><MapPin size={13} /> Stockists</button>
          <button onClick={() => setTab("reviews")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "reviews" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><Star size={13} /> Reviews</button>
          <button onClick={() => setTab("faq")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "faq" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><HelpCircle size={13} /> FAQs</button>
          <button onClick={() => setTab("press")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "press" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><Newspaper size={13} /> Press Strip</button>
          <button onClick={() => setTab("policies")} className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md ${tab === "policies" ? "bg-[#2D2C2C] text-[#FAFAF7]" : "text-gray-600"}`}><Shield size={13} /> Policies</button>
        </div>
        {tab === "workspace" ? <ContentWorkspace /> : tab === "journal" ? <JournalManager /> : tab === "stockists" ? <StockistManager /> : tab === "reviews" ? <ReviewsManager /> : tab === "faq" ? <FaqManager /> : tab === "policies" ? <PoliciesManager /> : <PressStripManager />}
      </div>
    </AdminLayout>
  );
}
