import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { EVIDENCE_IMAGE_ALTERATIONS, EVIDENCE_IMAGE_ALTERATION_LABELS, evidencePublicationProblem, type EvidenceImageAlteration } from "@shared/evidencePolicy";
import { AlertCircle, CheckCircle2, FileClock, FileText, ImagePlus, Loader2, RotateCcw, Send, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import ContentRichTextEditor from "@/components/ContentRichTextEditor";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import HeroSection from "@/components/HeroSection";

type Surface = "home" | "product" | "journal" | "policy" | "help";
type ContentPayload = {
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  bodyHtml: string;
  sections: Array<{ id: string; label?: string; bodyHtml: string; evidenceNote?: string; visualUrl?: string; visible?: boolean; sortOrder?: number }>;
  hero?: { eyebrow?: string; headline?: string; supportingText?: string; ctaLabel?: string; ctaHref?: string; imageUrl?: string; alt?: string };
  evidence: Array<{ label: string; source: string; note?: string; privateAssetKey?: string }>;
  product?: {
    gallery: Array<{ url: string; alt: string; caption?: string }>;
    directions: string[];
    ingredients?: string;
    suitability?: string;
    durationEstimate?: string;
    faqs: Array<{ question: string; answer: string }>;
    evidence: Array<{ id: string; scope: "ingredient-study" | "customer-beta" | "customer-product-result" | "supplier-evidence" | "ai-illustration"; beforeImageUrl: string; afterImageUrl: string; beforeAlt: string; afterAlt: string; caption: string; source: string; timeframe?: string; reviewStatus: "draft" | "review" | "approved"; imageAlteration?: EvidenceImageAlteration; consentConfirmed?: boolean; privateEvidenceKey?: string }>;
  };
};

type Draft = ContentPayload & { revision: number; status: "draft" | "review" | "published"; publishedRevision: number | null };

const PRODUCT_OPTIONS = [
  ["neurovectrix-core", "NEUROVÉCTRIX Core"],
  ["receptorlift", "RECEPTORLIFT"],
  ["stressdefense", "STRESSDEFENSE"],
  ["dermashield", "DERMASHIELD"],
] as const;
const POLICY_OPTIONS = [
  ["returns", "Returns & refunds"],
  ["shipping", "Shipping & delivery"],
  ["privacy", "Privacy policy"],
  ["terms", "Terms & conditions"],
] as const;

const SURFACE_OPTIONS: Array<{ value: Surface; label: string; resource: string; description: string }> = [
  { value: "home", label: "Homepage", resource: "global", description: "Hero and editorial campaign content" },
  { value: "product", label: "Product page", resource: "neurovectrix-core", description: "Formula, evidence and product editorial" },
  { value: "policy", label: "Policy or terms", resource: "returns", description: "Controlled legal and help-page content" },
];

function blankDraft(surface: Surface, resourceKey: string): Draft {
  return {
    title: `${surface === "home" ? "Homepage" : resourceKey} draft`,
    seoTitle: "",
    seoDescription: "",
    bodyHtml: "<p></p>",
    sections: [],
    hero: surface === "home" || surface === "product" ? { eyebrow: "", headline: "", supportingText: "", ctaLabel: "", ctaHref: "", imageUrl: "", alt: "" } : undefined,
    evidence: [],
    product: surface === "product" ? { gallery: [], directions: [], ingredients: "", suitability: "", durationEstimate: "", faqs: [], evidence: [] } : undefined,
    revision: 0,
    status: "draft",
    publishedRevision: null,
  };
}

function safePayload(document: any, surface: Surface, resourceKey: string): Draft {
  if (!document) return blankDraft(surface, resourceKey);
  return { ...document.payload, revision: document.revision, status: document.status, publishedRevision: document.publishedRevision } as Draft;
}

export default function ContentWorkspace() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [surface, setSurface] = useState<Surface>("home");
  const [resourceKey, setResourceKey] = useState("global");
  const [draft, setDraft] = useState<Draft>(() => blankDraft("home", "global"));
  const [selectedAssetUrl, setSelectedAssetUrl] = useState("");
  const uploadTargetRef = useRef<{ evidenceIndex: number; field: "beforeImageUrl" | "afterImageUrl" } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const keyInput = useMemo(() => ({ surface, resourceKey }), [surface, resourceKey]);
  const documentQuery = trpc.contentWorkspace.get.useQuery(keyInput, { retry: false });
  const revisions = trpc.contentWorkspace.revisions.useQuery(keyInput, { retry: false });
  const documents = trpc.contentWorkspace.list.useQuery();
  const isOwner = user?.staffRole === "owner";

  useEffect(() => {
    if (documentQuery.isFetching) return;
    setDraft(safePayload(documentQuery.data, surface, resourceKey));
    setSelectedAssetUrl("");
    setNotice(null);
  }, [documentQuery.data, documentQuery.isFetching, resourceKey, surface]);

  const refresh = async () => {
    await Promise.all([
      utils.contentWorkspace.get.invalidate(keyInput),
      utils.contentWorkspace.list.invalidate(),
      utils.contentWorkspace.revisions.invalidate(keyInput),
      utils.contentWorkspace.publicSurface.invalidate(),
    ]);
  };

  const saveDraft = trpc.contentWorkspace.saveDraft.useMutation({
    onSuccess: async (saved) => { setDraft(safePayload(saved, surface, resourceKey)); setNotice(`Draft saved as revision ${saved.revision}.`); await refresh(); },
    onError: error => setNotice(error.message),
  });
  const requestReview = trpc.contentWorkspace.requestReview.useMutation({
    onSuccess: async (saved) => { setDraft(safePayload(saved, surface, resourceKey)); setNotice("Ready for owner review."); await refresh(); },
    onError: error => setNotice(error.message),
  });
  const publish = trpc.contentWorkspace.publish.useMutation({
    onSuccess: async (saved) => { setDraft(previous => ({ ...previous, status: "published", publishedRevision: saved.publishedRevision })); setNotice(`Published revision ${saved.publishedRevision}. A customer refresh receives this version.`); await refresh(); },
    onError: error => setNotice(error.message),
  });
  const rollback = trpc.contentWorkspace.rollback.useMutation({
    onSuccess: async (saved) => { setDraft(safePayload(saved, surface, resourceKey)); setNotice(`Restored revision ${saved.revision} as a new draft.`); await refresh(); },
    onError: error => setNotice(error.message),
  });
  const upload = trpc.contentWorkspace.uploadAsset.useMutation({
    onSuccess: result => {
      if (result.publicUrl) {
        setSelectedAssetUrl(result.publicUrl);
        const target = uploadTargetRef.current;
        setDraft(current => surface === "product" ? ({
          ...current,
          product: {
            ...(current.product ?? { gallery: [], directions: [], ingredients: "", suitability: "", durationEstimate: "", faqs: [], evidence: [] }),
            gallery: target ? (current.product?.gallery ?? []) : [...(current.product?.gallery ?? []), { url: result.publicUrl!, alt: result.filename, caption: "" }],
            evidence: target ? current.product!.evidence.map((entry, index) => index === target.evidenceIndex ? { ...entry, [target.field]: result.publicUrl! } : entry) : current.product?.evidence ?? [],
          },
        }) : ({ ...current, hero: { ...(current.hero ?? {}), imageUrl: result.publicUrl ?? "", alt: result.filename } }));
        setNotice(target ? `Public ${target.field === "beforeImageUrl" ? "before" : "after"} image uploaded to the evidence draft.` : surface === "product" ? "Public product media uploaded to the gallery draft." : "Public campaign image uploaded. It is not live until this content is published.");
        uploadTargetRef.current = null;
      } else {
        setDraft(current => ({ ...current, evidence: [...current.evidence, { label: result.filename, source: "Private supporting record", privateAssetKey: result.privateAssetKey ?? undefined }] }));
        setNotice("Private evidence original uploaded. It is never included in public content.");
      }
    },
    onError: error => setNotice(error.message),
  });

  const submitDraft = () => saveDraft.mutate({ ...keyInput, expectedRevision: draft.revision, payload: cleanPayload(draft) });
  const selectSurface = (next: Surface) => {
    const selected = SURFACE_OPTIONS.find(option => option.value === next)!;
    setSurface(next);
    setResourceKey(selected.resource);
  };
  const onFile = async (event: ChangeEvent<HTMLInputElement>, visibility: "public_campaign" | "private_evidence", target?: { evidenceIndex: number; field: "beforeImageUrl" | "afterImageUrl" }) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    uploadTargetRef.current = target ?? null;
    if (!(["image/jpeg", "image/png", "image/webp"] as string[]).includes(file.type)) { setNotice("Use a JPEG, PNG, or WebP image."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? "");
      upload.mutate({ filename: file.name, contentType: file.type as "image/jpeg" | "image/png" | "image/webp", dataBase64: value.split(",")[1] ?? "", visibility });
    };
    reader.readAsDataURL(file);
  };

  return <section className="content-workspace" aria-label="Content Workspace">
    <header className="content-workspace-header">
      <div>
        <span className="content-workspace-eyebrow"><Sparkles size={13} /> Content Workspace</span>
        <h2>Draft with control, then publish deliberately.</h2>
        <p>Published pages keep their current fallback until an owner publishes a reviewed revision.</p>
      </div>
      <div className={`content-workspace-status is-${draft.status}`}><span /> {draft.status === "review" ? "Review requested" : draft.status === "published" ? `Published r${draft.publishedRevision}` : `Draft r${draft.revision}`}</div>
    </header>

    <div className="content-workspace-switcher">
      <label>Content type<select value={surface} onChange={event => selectSurface(event.target.value as Surface)}>{SURFACE_OPTIONS.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
      {surface === "product" ? <label>Product<select value={resourceKey} onChange={event => setResourceKey(event.target.value)}>{PRODUCT_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label> : surface === "policy" ? <label>Policy page<select value={resourceKey} onChange={event => setResourceKey(event.target.value)}>{POLICY_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label> : <label>Page key<input value={resourceKey} readOnly aria-describedby="content-key-help" /></label>}
      <p id="content-key-help">{SURFACE_OPTIONS.find(option => option.value === surface)?.description}</p>
    </div>

    {notice && <p className="content-workspace-notice" role="status"><AlertCircle size={15} /> {notice}</p>}
    {documentQuery.isLoading ? <div className="content-workspace-loading"><Loader2 size={18} className="animate-spin" /> Loading content record</div> : null}

    <div className="content-workspace-grid">
      <div className="content-workspace-editor">
        <section className="content-workspace-panel">
          <div className="content-workspace-panel-heading"><div><span>01</span><h3>Page and search fields</h3></div><FileText size={17} /></div>
          <div className="content-form-grid">
            <label>Internal title<input value={draft.title} maxLength={256} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} /></label>
            <label>SEO title<input value={draft.seoTitle ?? ""} maxLength={256} onChange={event => setDraft(current => ({ ...current, seoTitle: event.target.value }))} placeholder="Leave blank to use the page title" /></label>
            <label className="content-form-full">SEO description<textarea value={draft.seoDescription ?? ""} maxLength={512} rows={2} onChange={event => setDraft(current => ({ ...current, seoDescription: event.target.value }))} placeholder="Plain-language summary for search results" /></label>
          </div>
        </section>

        {(surface === "home" || surface === "product") && <section className="content-workspace-panel">
          <div className="content-workspace-panel-heading"><div><span>02</span><h3>Campaign block</h3></div><ImagePlus size={17} /></div>
          <div className="content-form-grid">
            <label>Eyebrow<input value={draft.hero?.eyebrow ?? ""} onChange={event => setDraft(current => ({ ...current, hero: { ...(current.hero ?? {}), eyebrow: event.target.value } }))} /></label>
            <label>Headline<input value={draft.hero?.headline ?? ""} onChange={event => setDraft(current => ({ ...current, hero: { ...(current.hero ?? {}), headline: event.target.value } }))} /></label>
            <label className="content-form-full">Supporting text<textarea rows={2} value={draft.hero?.supportingText ?? ""} onChange={event => setDraft(current => ({ ...current, hero: { ...(current.hero ?? {}), supportingText: event.target.value } }))} /></label>
            <label>CTA label<input value={draft.hero?.ctaLabel ?? ""} onChange={event => setDraft(current => ({ ...current, hero: { ...(current.hero ?? {}), ctaLabel: event.target.value } }))} /></label>
            <label>CTA path or HTTPS URL<input value={draft.hero?.ctaHref ?? ""} onChange={event => setDraft(current => ({ ...current, hero: { ...(current.hero ?? {}), ctaHref: event.target.value } }))} placeholder="/shop" /></label>
            <label className="content-form-full">Accessible image description<input value={draft.hero?.alt ?? ""} maxLength={240} onChange={event => setDraft(current => ({ ...current, hero: { ...(current.hero ?? {}), alt: event.target.value } }))} /></label>
          </div>
          <div className="content-upload-row">
            <label className="content-upload-button"><Upload size={14} /> Upload public campaign image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => onFile(event, "public_campaign")} /></label>
            <span>JPEG, PNG or WebP. Max 5 MB. Original stays private, and the web-safe copy is only shown after publishing.</span>
          </div>
        </section>}

        {surface === "home" && <section className="content-workspace-panel content-slot-controls">
          <div className="content-workspace-panel-heading"><div><span>03</span><h3>Homepage section controls</h3></div><span className="content-workspace-hint">Visibility and order apply only to the named existing slots.</span></div>
          {[...(draft.sections ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((section, index, ordered) => <div className="content-slot-row" key={section.id}>
            <div className="content-slot-toolbar"><strong>{section.label ?? section.id}</strong><label><input type="checkbox" checked={section.visible !== false} onChange={event => setDraft(current => ({ ...current, sections: current.sections.map(entry => entry.id === section.id ? { ...entry, visible: event.target.checked } : entry) }))} /> Visible</label><button type="button" disabled={index === 0} onClick={() => setDraft(current => ({ ...current, sections: current.sections.map(entry => entry.id === section.id ? { ...entry, sortOrder: (ordered[index - 1]?.sortOrder ?? index - 1) } : entry.id === ordered[index - 1]?.id ? { ...entry, sortOrder: section.sortOrder ?? index } : entry) }))}>Move up</button><button type="button" disabled={index === ordered.length - 1} onClick={() => setDraft(current => ({ ...current, sections: current.sections.map(entry => entry.id === section.id ? { ...entry, sortOrder: (ordered[index + 1]?.sortOrder ?? index + 1) } : entry.id === ordered[index + 1]?.id ? { ...entry, sortOrder: section.sortOrder ?? index } : entry) }))}>Move down</button></div>
            <ContentRichTextEditor value={section.bodyHtml} assetUrl={selectedAssetUrl || draft.hero?.imageUrl} onChange={bodyHtml => setDraft(current => ({ ...current, sections: current.sections.map(entry => entry.id === section.id ? { ...entry, bodyHtml } : entry) }))} />
          </div>)}
        </section>}

        {surface === "product" && <section className="content-workspace-panel content-product-controls">
          <div className="content-workspace-panel-heading"><div><span>03</span><h3>Product gallery, directions and INCI</h3></div><ImagePlus size={17} /></div>
          <p className="content-workspace-hint">Before a product content version is published, the approved registry image remains visible. A published empty gallery intentionally shows no legacy image.</p>
          <div className="content-upload-row">
            <label className="content-upload-button"><Upload size={14} /> Upload product gallery image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => onFile(event, "public_campaign")} /></label>
            {selectedAssetUrl ? <span>Selected uploaded asset: {selectedAssetUrl.split("/").pop()}</span> : null}
          </div>
          <div className="content-gallery-list">
            {(draft.product?.gallery ?? []).map((image, index) => <div className="content-gallery-row" key={`${image.url}-${index}`}>
              <img src={image.url} alt="" />
              <div><input value={image.alt} aria-label={`Gallery image ${index + 1} description`} placeholder="Accessible image description" onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), gallery: current.product!.gallery.map((entry, i) => i === index ? { ...entry, alt: event.target.value } : entry) } }))} /><input value={image.caption ?? ""} aria-label={`Gallery image ${index + 1} caption`} placeholder="Optional gallery caption" onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), gallery: current.product!.gallery.map((entry, i) => i === index ? { ...entry, caption: event.target.value } : entry) } }))} /></div>
              <button type="button" onClick={() => setDraft(current => ({ ...current, product: { ...(current.product!), gallery: current.product!.gallery.filter((_, i) => i !== index) } }))}>Remove</button>
            </div>)}
          </div>
          <div className="content-form-grid content-product-copy-grid">
            <label className="content-form-full">Directions, one step per line<textarea rows={5} value={(draft.product?.directions ?? []).join("\n")} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), directions: event.target.value.split("\n").map(value => value.trim()).filter(Boolean) } }))} /></label>
            <label className="content-form-full">Full INCI list<textarea rows={4} value={draft.product?.ingredients ?? ""} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), ingredients: event.target.value } }))} /></label>
            <label>Suitability guidance (optional)<textarea rows={3} value={draft.product?.suitability ?? ""} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), suitability: event.target.value } }))} placeholder="Leave blank to keep this guidance hidden from customers" /></label>
            <label>Estimated bottle duration (optional)<input value={draft.product?.durationEstimate ?? ""} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), durationEstimate: event.target.value } }))} placeholder="Leave blank to keep this guidance hidden from customers" /></label>
          </div>
          <div className="content-product-subheading"><strong>Product FAQs</strong><button type="button" className="content-secondary-button" onClick={() => setDraft(current => ({ ...current, product: { ...(current.product!), faqs: [...current.product!.faqs, { question: "", answer: "" }] } }))}>Add FAQ</button></div>
          {(draft.product?.faqs ?? []).map((faq, index) => <div className="content-faq-row" key={`${faq.question}-${index}`}><input value={faq.question} placeholder="Question" aria-label={`Product FAQ ${index + 1} question`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), faqs: current.product!.faqs.map((entry, i) => i === index ? { ...entry, question: event.target.value } : entry) } }))} /><textarea value={faq.answer} placeholder="Answer" aria-label={`Product FAQ ${index + 1} answer`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), faqs: current.product!.faqs.map((entry, i) => i === index ? { ...entry, answer: event.target.value } : entry) } }))} /><button type="button" onClick={() => setDraft(current => ({ ...current, product: { ...(current.product!), faqs: current.product!.faqs.filter((_, i) => i !== index) } }))}>Remove</button></div>)}
        </section>}

        {surface === "product" && <section className="content-workspace-panel content-evidence-controls">
          <div className="content-workspace-panel-heading"><div><span>04</span><h3>Before / after evidence review</h3></div><ShieldCheck size={17} /></div>
          <p className="content-workspace-hint">Use only public-consented media. Upload the two public images above, select their paths below, retain the source and scope, then have the owner mark each record approved before publishing.</p>
          <div className="content-workspace-actions-row"><button type="button" className="content-secondary-button" onClick={() => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: [...current.product!.evidence, { id: `evidence-${Date.now()}`, scope: "customer-beta", beforeImageUrl: selectedAssetUrl, afterImageUrl: selectedAssetUrl, beforeAlt: "Before", afterAlt: "After", caption: "", source: "", timeframe: "", reviewStatus: "draft", imageAlteration: "unknown", consentConfirmed: false }] } }))}>Add before / after record</button></div>
          {(draft.product?.evidence ?? []).map((item, index) => <div className="content-evidence-review" key={item.id}>
            <div className="content-form-grid"><label>Source category<select value={item.scope} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, scope: event.target.value as typeof entry.scope } : entry) } }))}><option value="customer-product-result">Actual customer product results</option><option value="customer-beta">Customer beta imagery</option><option value="supplier-evidence">Supplier evidence</option><option value="ingredient-study">Ingredient-study imagery</option><option value="ai-illustration">AI illustration, not a product result</option></select></label><label>Review status<select value={item.reviewStatus} disabled={!isOwner} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, reviewStatus: event.target.value as typeof entry.reviewStatus } : entry) } }))}><option value="draft">Draft</option><option value="review">In review</option>{isOwner ? <option value="approved">Approved for publication</option> : null}</select></label><label>Before public image path<input value={item.beforeImageUrl} aria-label={`Evidence ${index + 1} before image`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, beforeImageUrl: event.target.value } : entry) } }))} /><span className="content-inline-upload"><Upload size={12} /> Upload before<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => onFile(event, "public_campaign", { evidenceIndex: index, field: "beforeImageUrl" })} /></span></label><label>After public image path<input value={item.afterImageUrl} aria-label={`Evidence ${index + 1} after image`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, afterImageUrl: event.target.value } : entry) } }))} /><span className="content-inline-upload"><Upload size={12} /> Upload after<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => onFile(event, "public_campaign", { evidenceIndex: index, field: "afterImageUrl" })} /></span></label><label className="content-form-full">Caption and required disclosure<textarea rows={2} value={item.caption} aria-label={`Evidence ${index + 1} caption`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, caption: event.target.value } : entry) } }))} /></label><label>Verified source / record<input value={item.source} aria-label={`Evidence ${index + 1} source`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, source: event.target.value } : entry) } }))} /></label><label>Image alteration<select value={item.imageAlteration ?? "unknown"} data-evidence-field="imageAlteration" onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, imageAlteration: event.target.value as EvidenceImageAlteration } : entry) } }))}>{EVIDENCE_IMAGE_ALTERATIONS.map(value => <option key={value} value={value}>{EVIDENCE_IMAGE_ALTERATION_LABELS[value]}</option>)}</select></label><label className="content-checkbox-label"><input type="checkbox" checked={item.consentConfirmed === true} data-evidence-field="consentConfirmed" onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, consentConfirmed: event.target.checked } : entry) } }))} /> Written consent for public use is on file for the person shown</label><label>Timeframe (optional)<input value={item.timeframe ?? ""} aria-label={`Evidence ${index + 1} timeframe`} onChange={event => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.map((entry, i) => i === index ? { ...entry, timeframe: event.target.value } : entry) } }))} /></label></div>
            {evidencePublicationProblem({ ...item, reviewStatus: "approved" }) ? <p className="content-workspace-hint" role="note" data-evidence-blocker>Before approval: {evidencePublicationProblem({ ...item, reviewStatus: "approved" })}</p> : null}
            <button type="button" onClick={() => setDraft(current => ({ ...current, product: { ...(current.product!), evidence: current.product!.evidence.filter((_, i) => i !== index) } }))}>Remove evidence record</button>
          </div>)}
        </section>}

        <section className="content-workspace-panel">
          <div className="content-workspace-panel-heading"><div><span>{surface === "product" ? "05" : surface === "home" ? "04" : "03"}</span><h3>Rich content</h3></div><span className="content-workspace-hint">Formatting is sanitised on the server.</span></div>
          <ContentRichTextEditor key={`${surface}-${resourceKey}`} value={draft.bodyHtml} assetUrl={selectedAssetUrl || draft.hero?.imageUrl} onChange={bodyHtml => setDraft(current => ({ ...current, bodyHtml }))} />
        </section>

        <section className="content-workspace-panel">
          <div className="content-workspace-panel-heading"><div><span>04</span><h3>Evidence notes</h3></div><ShieldCheck size={17} /></div>
          <p className="content-workspace-hint">Supporting sources remain internal unless a plain-language note is deliberately included in the public body.</p>
          {draft.evidence.map((item, index) => <div className="content-evidence-row" key={`${item.label}-${index}`}>
            <input aria-label={`Evidence label ${index + 1}`} value={item.label} placeholder="Evidence label" onChange={event => setDraft(current => ({ ...current, evidence: current.evidence.map((entry, i) => i === index ? { ...entry, label: event.target.value } : entry) }))} />
            <input aria-label={`Evidence source ${index + 1}`} value={item.source} placeholder="Source or internal record" onChange={event => setDraft(current => ({ ...current, evidence: current.evidence.map((entry, i) => i === index ? { ...entry, source: event.target.value } : entry) }))} />
            <button type="button" onClick={() => setDraft(current => ({ ...current, evidence: current.evidence.filter((_, i) => i !== index) }))} aria-label={`Remove evidence ${index + 1}`}>Remove</button>
          </div>)}
          <div className="content-workspace-actions-row">
            <button type="button" className="content-secondary-button" onClick={() => setDraft(current => ({ ...current, evidence: [...current.evidence, { label: "", source: "" }] }))}>Add source note</button>
            <label className="content-upload-button"><Upload size={14} /> Upload private evidence<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => onFile(event, "private_evidence")} /></label>
          </div>
        </section>

        <footer className="content-workspace-actions">
          <button type="button" className="content-secondary-button" onClick={submitDraft} disabled={saveDraft.isPending || !draft.title}>{saveDraft.isPending ? <Loader2 size={15} className="animate-spin" /> : <FileClock size={15} />} Save draft</button>
          <button type="button" className="content-secondary-button" onClick={() => requestReview.mutate({ ...keyInput, expectedRevision: draft.revision })} disabled={requestReview.isPending || draft.revision === 0}>{requestReview.isPending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Request review</button>
          {isOwner ? <button type="button" className="content-publish-button" onClick={() => publish.mutate({ ...keyInput, expectedRevision: draft.revision })} disabled={publish.isPending || draft.revision === 0}>{publish.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Publish</button> : <span className="content-owner-note">An owner publishes reviewed revisions.</span>}
        </footer>
      </div>

      <aside className="content-workspace-sidebar" aria-label="Content review and preview">
        <section className="content-workspace-panel content-preview-panel">
          <div className="content-workspace-panel-heading"><div><span>Preview</span><h3>Customer view</h3></div></div>
          {surface === "home" ? <div className="content-layout-preview content-layout-preview-home" data-testid="home-layout-draft-preview"><HeroSection campaign={{ title: draft.title, hero: { eyebrow: draft.hero?.eyebrow ?? null, headline: draft.hero?.headline ?? null, supportingText: draft.hero?.supportingText ?? null, ctaLabel: draft.hero?.ctaLabel ?? null, ctaHref: draft.hero?.ctaHref ?? null, imageUrl: draft.hero?.imageUrl ?? null, alt: draft.hero?.alt ?? null } }} /></div> : <>
            {draft.hero?.imageUrl ? <img src={draft.hero.imageUrl} alt={draft.hero.alt ?? ""} className="content-preview-image" /> : <div className="content-preview-empty">No campaign image selected</div>}
            {draft.hero?.eyebrow && <p className="content-preview-eyebrow">{draft.hero.eyebrow}</p>}
            {draft.hero?.headline && <h4>{draft.hero.headline}</h4>}
            {draft.hero?.supportingText && <p>{draft.hero.supportingText}</p>}
          </>}
          {surface === "product" ? <div className="content-product-preview">
            <p className="content-preview-eyebrow">Product gallery</p>
            {draft.product?.gallery.length ? <div className="content-preview-gallery">{draft.product.gallery.map((image, index) => <figure key={`${image.url}-${index}`}><img src={image.url} alt={image.alt} /><figcaption>{image.caption || image.alt}</figcaption></figure>)}</div> : <p className="content-preview-empty">No gallery image is included in this version.</p>}
            <p className="content-preview-eyebrow">Evidence preview</p>
            {(draft.product?.evidence ?? []).length ? <div className="content-evidence-preview-list">{draft.product!.evidence.map((item, index) => <article key={item.id} className="content-evidence-preview"><div className="content-evidence-preview-meta"><strong>{item.reviewStatus === "approved" ? "Approved evidence" : item.reviewStatus === "review" ? "Evidence in review" : "Draft evidence"}</strong><span>{item.scope === "customer-beta" ? "Customer beta imagery" : "Ingredient-study imagery"}</span></div>{item.beforeImageUrl && item.afterImageUrl ? <BeforeAfterSlider beforeSrc={item.beforeImageUrl} afterSrc={item.afterImageUrl} beforeAlt={item.beforeAlt} afterAlt={item.afterAlt} timeframe={item.timeframe} clinicalClaim={item.caption || undefined} aspectRatio="4/3" /> : <p className="content-preview-empty">Add both public images to preview this evidence record.</p>}<p className="content-workspace-hint">Source: {item.source || "Not provided"}</p></article>)}</div> : <p className="content-preview-empty">No before-and-after evidence has been added.</p>}
          </div> : null}
          <div className="content-preview-body" dangerouslySetInnerHTML={{ __html: draft.bodyHtml }} />
        </section>
        <section className="content-workspace-panel">
          <div className="content-workspace-panel-heading"><div><span>History</span><h3>Durable revisions</h3></div></div>
          {revisions.isLoading ? <p className="content-workspace-hint">Loading revision history</p> : revisions.data?.length ? <ol className="content-revision-list">{revisions.data.map(version => <li key={version.revision}><div><strong>Revision {version.revision}</strong><span>{new Date(version.updatedAt).toLocaleString("en-AU")}</span></div>{isOwner && version.revision !== draft.revision ? <button type="button" onClick={() => rollback.mutate({ ...keyInput, revision: version.revision, expectedRevision: draft.revision })} disabled={rollback.isPending}><RotateCcw size={13} /> Restore</button> : null}</li>)}</ol> : <p className="content-workspace-hint">Save the first draft to begin durable version history.</p>}
        </section>
        <section className="content-workspace-panel content-doc-list">
          <div className="content-workspace-panel-heading"><div><span>Workspace</span><h3>Saved documents</h3></div></div>
          {documents.data?.length ? <ul>{documents.data.map(item => <li key={`${item.surface}:${item.resourceKey}`}><button type="button" onClick={() => { setSurface(item.surface as Surface); setResourceKey(item.resourceKey); }}>{item.title}<span>{item.surface} · {item.status} · r{item.revision}</span></button></li>)}</ul> : <p className="content-workspace-hint">No workspace documents saved yet.</p>}
        </section>
      </aside>
    </div>
  </section>;
}

function cleanPayload(draft: Draft): ContentPayload {
  return {
    title: draft.title.trim(),
    seoTitle: draft.seoTitle?.trim() || undefined,
    seoDescription: draft.seoDescription?.trim() || undefined,
    bodyHtml: draft.bodyHtml,
    sections: draft.sections,
    hero: draft.hero,
    evidence: draft.evidence.filter(item => item.label.trim() || item.source.trim()),
    product: draft.product ? {
      gallery: draft.product.gallery,
      directions: draft.product.directions,
      ingredients: draft.product.ingredients?.trim() || undefined,
      suitability: draft.product.suitability?.trim() || undefined,
      durationEstimate: draft.product.durationEstimate?.trim() || undefined,
      faqs: draft.product.faqs.filter(item => item.question.trim() && item.answer.trim()),
      evidence: draft.product.evidence,
    } : undefined,
  };
}
