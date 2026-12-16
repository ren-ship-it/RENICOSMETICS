import { useMemo, useState } from "react";
import { useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import AdminLayout from "@/components/AdminLayout";
import AdminContextSetter from "@/components/AdminContextSetter";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus, Search, Edit2, Trash2, Package, AlertTriangle,
  Save, X, Minus, History, Upload, Sparkles, Loader2, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { getProductMedia, resolveProductImage } from "@/data/productMedia";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ─── AI fill button ────────────────────────────────────────────────────────────
function AiFillButton({
  field,
  productName,
  productSlug,
  context,
  onFill,
}: {
  field: string;
  productName?: string;
  productSlug?: string;
  context?: string;
  onFill: (value: string) => void;
}) {
  const [meta, setMeta] = useState<{
    sourcesUsed?: Record<string, boolean>;
    warnings?: string[];
    missingFields?: string[];
  } | null>(null);
  // Track whether a value has been generated at least once so we can show Regenerate
  const [hasFilled, setHasFilled] = useState(false);

  const fill = trpc.copilot.fillField.useMutation({
    onSuccess: (data) => {
      onFill(data.value);
      setHasFilled(true);
      setMeta({
        sourcesUsed: data.sourcesUsed as Record<string, boolean> | undefined,
        warnings: data.warnings as string[] | undefined,
        missingFields: data.missingFields as string[] | undefined,
      });
    },
    onError: (err) => {
      console.error("AI fill error:", err.message);
    },
  });

  const sourceLabels: Record<string, string> = {
    brandIdentity: "Brand",
    toneAndLanguage: "Tone",
    audience: "Audience",
    products: "Products",
    faqs: "FAQs",
    policies: "Policies",
    approvedClaims: "Claims",
    restrictedLanguage: "Restrictions",
  };

  const handleFill = () => { fill.mutate({ field, productName, productSlug, context }); setMeta(null); };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        {/* Primary AI Fill button — always visible */}
        <button
          type="button"
          onClick={handleFill}
          disabled={fill.isPending}
          title={`AI fill: ${field}`}
          className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-all border border-[#6B7A3E]/30 text-[#586633] hover:bg-[#2D2C2C]/10 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {fill.isPending ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
          {fill.isPending ? "Generating..." : "AI Fill"}
        </button>
        {/* Regenerate button — appears only after first fill */}
        {hasFilled && !fill.isPending && (
          <button
            type="button"
            onClick={handleFill}
            title={`Regenerate: ${field}`}
            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-all border border-[#2D2C2C]/10 text-gray-600 hover:text-[#2D2C2C] hover:border-[#2D2C2C]/20"
          >
            <RefreshCw size={9} />
            Regenerate
          </button>
        )}
      </div>
      {meta && (
        <div className="flex flex-wrap gap-1 mt-0.5">
          {meta.sourcesUsed &&
            Object.entries(meta.sourcesUsed)
              .filter(([, used]) => used)
              .map(([key]) => (
                <span
                  key={key}
                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-[#2D2C2C]/10 text-[#586633] border border-[#6B7A3E]/20"
                >
                  {sourceLabels[key] ?? key}
                </span>
              ))}
          {meta.warnings && meta.warnings.length > 0 && (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-500/10 text-amber-700 border border-amber-500/20"
              title={meta.warnings.join(" | ")}
            >
              <AlertTriangle size={8} />
              {meta.warnings.length} warning{meta.warnings.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Status helpers ────────────────────────────────────────────────────────────
type ProductStatus = "live" | "coming_soon" | "out_of_stock";

const STATUS_OPTIONS: { value: ProductStatus; label: string; color: string; bg: string }[] = [
  { value: "live",          label: "Live",          color: "text-green-700",  bg: "bg-green-400/10 border-green-400/30" },
  { value: "coming_soon",   label: "Coming Soon",   color: "text-amber-700",  bg: "bg-amber-400/10 border-amber-400/30" },
  { value: "out_of_stock",  label: "Out of Stock",  color: "text-red-700",    bg: "bg-red-400/10 border-red-400/30" },
];

function StatusBadge({ status }: { status?: string | null }) {
  const s = STATUS_OPTIONS.find(o => o.value === status) ?? STATUS_OPTIONS[0];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${s.color} ${s.bg}`}>
      {s.label}
    </span>
  );
}

function StatusSelector({
  value,
  onChange,
}: {
  value: ProductStatus;
  onChange: (v: ProductStatus) => void;
}) {
  return (
    <div className="flex gap-2">
      {STATUS_OPTIONS.map(opt => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 py-2 px-3 rounded-sm border text-xs font-medium transition-all ${
            value === opt.value
              ? `${opt.bg} ${opt.color} border-current`
              : "border-[#2D2C2C]/10 text-gray-600 hover:border-[#2D2C2C]/20 hover:text-gray-700"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ─── Form schema ───────────────────────────────────────────────────────────────
const productSchema = z.object({
  slug: z.string().min(1, "Slug is required").regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, hyphens only"),
  name: z.string().min(1, "Name is required"),
  tagline: z.string().optional(),
  description: z.string().optional(),
  pathway: z.string().optional(),
  format: z.string().optional(),
  size: z.string().optional(),
  price: z.string().min(1, "Price is required"),
  compareAtPrice: z.string().optional(),
  phase: z.number().min(1).default(1),
  status: z.enum(["live", "coming_soon", "out_of_stock"]).default("live"),
  available: z.boolean().default(true),
  image: z.string().optional(),
  badge: z.string().optional(),
  howToUse: z.string().optional(),
  fullInci: z.string().trim().max(8_000, "INCI list must be 8,000 characters or fewer").optional(),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  stockQty: z.coerce.number().min(0).default(0),
  lowStockThreshold: z.coerce.number().min(0).default(10),
  sku: z.string().optional(),
  videoUrl: z.string().optional(),
  bundlePrice: z.string().optional(),
  bundleDescription: z.string().optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

// ─── ProductForm ───────────────────────────────────────────────────────────────
function ProductForm({
  defaultValues,
  onSubmit,
  onCancel,
  isLoading,
  mode,
}: {
  defaultValues?: Partial<ProductFormData>;
  onSubmit: (data: ProductFormData) => void;
  onCancel: () => void;
  isLoading: boolean;
  mode: "create" | "edit";
}) {
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema) as any,
    defaultValues: { available: true, phase: 1, stockQty: 0, lowStockThreshold: 10, status: "live", ...defaultValues },
  });

  const status = watch("status") as ProductStatus;
  const registeredMedia = getProductMedia(watch("slug"));
  const [section, setSection] = useState<"basic" | "details" | "pricing" | "seo" | "inventory">("basic");

  // ── AI Prefill All Fields ──────────────────────────────────────────────────
  const [isPrefilling, setIsPrefilling] = useState(false);
  const [prefillProgress, setPrefillProgress] = useState<string | null>(null);
  const [prefillWarnings, setPrefillWarnings] = useState<string[]>([]);
  const fillField = trpc.copilot.fillField.useMutation();

  const handlePrefillAll = async () => {
    const name = watch("name");
    const slug = watch("slug");
    if (!name) {
      toast.error("Enter a product name before using AI Prefill All Fields.");
      return;
    }
    setIsPrefilling(true);
    setPrefillWarnings([]);
    const allWarnings: string[] = [];
    // Fields to fill in order, with their context dependencies
    const fieldsToFill: Array<{ field: string; contextFn?: () => string; tab: string }> = [
      { field: "tagline", tab: "basic" },
      { field: "description", contextFn: () => watch("tagline") ?? "", tab: "basic" },
      { field: "howToUse", contextFn: () => watch("format") ?? "", tab: "details" },
      { field: "bundleDescription", tab: "pricing" },
      { field: "metaTitle", tab: "seo" },
      { field: "metaDescription", contextFn: () => watch("description") ?? "", tab: "seo" },
    ];
    for (const { field, contextFn, tab } of fieldsToFill) {
      setPrefillProgress(`Filling ${field}...`);
      try {
        const result = await fillField.mutateAsync({
          field,
          productName: name,
          productSlug: slug || undefined,
          context: contextFn ? contextFn() : undefined,
        });
        setValue(field as any, result.value);
        if (result.warnings?.length) allWarnings.push(...(result.warnings as string[]));
        // Switch to the relevant tab so the user can see the field being filled
        setSection(tab as any);
      } catch {
        toast.error(`Could not fill ${field}. Skipping.`);
      }
    }
    if (allWarnings.length > 0) setPrefillWarnings(allWarnings.filter((w, i, a) => a.indexOf(w) === i));
    setPrefillProgress(null);
    setIsPrefilling(false);
    toast.success("AI Prefill complete. Review each field before saving.");
  };

  const tabs = [
    { id: "basic",     label: "Basic Info" },
    { id: "details",   label: "Details" },
    { id: "pricing",   label: "Pricing & Bundle" },
    { id: "seo",       label: "SEO" },
    { id: "inventory", label: "Inventory" },
  ] as const;

  return (
    <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-0">
      {/* AI Prefill All Fields banner */}
      <div className="flex items-center justify-between gap-3 mb-4 px-3 py-2.5 rounded-sm bg-[#2D2C2C]/8 border border-[#6B7A3E]/20">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-medium text-[#586633]">
            {isPrefilling ? prefillProgress ?? "Generating..." : "AI Prefill All Fields"}
          </p>
          <p className="text-[10px] text-gray-600 mt-0.5">
            {isPrefilling
              ? "Filling fields using Brand Context Editor — approved claims and tone only."
              : "Fills tagline, description, how-to-use, bundle label, and SEO fields using your Brand Context Editor settings."}
          </p>
          {prefillWarnings.length > 0 && (
            <p className="text-[10px] text-amber-700 mt-1">⚠️ {prefillWarnings[0]}</p>
          )}
        </div>
        <button
          type="button"
          onClick={handlePrefillAll}
          disabled={isPrefilling}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-all bg-[#2D2C2C]/15 border border-[#6B7A3E]/40 text-[#586633] hover:bg-[#2D2C2C]/25 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {isPrefilling ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
          {isPrefilling ? "Generating..." : "Prefill All"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#2D2C2C]/10 mb-5 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.id} type="button" onClick={() => setSection(t.id)}
            className={`px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${section === t.id ? "text-[#586633] border-b-2 border-[#6B7A3E]" : "text-gray-600 hover:text-gray-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── BASIC INFO ── */}
      {section === "basic" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Product Name *</Label>
              <Input {...register("name")} placeholder="NEUROVÉCTRIX™ Core" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
              {errors.name && <p className="text-red-700 text-xs mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">URL Slug *</Label>
              <Input {...register("slug")} placeholder="neurovectrix-core" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
              {errors.slug && <p className="text-red-700 text-xs mt-1">{errors.slug.message}</p>}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="text-xs text-gray-600">Tagline</Label>
              <AiFillButton field="tagline" productName={watch("name")} productSlug={watch("slug")} onFill={v => setValue("tagline", v)} />
            </div>
            <Input {...register("tagline")} placeholder="Expression Line Modulator" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="text-xs text-gray-600">Description</Label>
              <AiFillButton field="description" productName={watch("name")} productSlug={watch("slug")} context={watch("tagline")} onFill={v => setValue("description", v)} />
            </div>
            <Textarea {...register("description")} rows={4} placeholder="Product description..." className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm resize-none" />
          </div>

          {/* Storefront Status */}
          <div>
            <Label className="text-xs text-gray-600 mb-2 block">Storefront Status</Label>
            <StatusSelector value={status} onChange={v => {
              setValue("status", v);
              // Keep available in sync: only "live" means purchasable
              setValue("available", v === "live");
            }} />
            <p className="text-[11px] text-gray-600 mt-1.5">
              {status === "live" && "Product is visible and purchasable on the storefront."}
              {status === "coming_soon" && "Product shows a 'Coming Soon' badge. Add-to-cart is disabled."}
              {status === "out_of_stock" && "Product is visible but add-to-cart is disabled."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Badge</Label>
              <Input {...register("badge")} placeholder="Hero Product" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Phase</Label>
              <Input {...register("phase", { valueAsNumber: true })} type="number" min={1} max={3} className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
          </div>
        </div>
      )}

      {/* ── DETAILS ── */}
      {section === "details" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Pathway</Label>
              <Input {...register("pathway")} placeholder="Neuromodulation" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Format</Label>
              <Input {...register("format")} placeholder="Airless serum pump" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Size</Label>
              <Input {...register("size")} placeholder="15ml" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
          </div>
          <div>
            <Label className="text-xs text-gray-600 mb-1.5 block">Image URL</Label>
            <Input
              {...register("image")}
              readOnly={!!registeredMedia}
              placeholder="https://..."
              className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
            />
            {registeredMedia ? (
              <p className="text-[11px] text-[#586633] mt-1">
                Customer-facing image is controlled by the approved packaging registry for this SKU. This stored URL is retained for the admin record and will not override the storefront presentation.
              </p>
            ) : (
              <p className="text-[11px] text-gray-600 mt-1">Used by new or unregistered product records.</p>
            )}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="text-xs text-gray-600">How to Use</Label>
              <AiFillButton field="howToUse" productName={watch("name")} productSlug={watch("slug")} context={watch("format")} onFill={v => setValue("howToUse", v)} />
            </div>
            <Textarea {...register("howToUse")} rows={3} placeholder="Application instructions..." className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm resize-none" />
          </div>
          <div>
            <Label className="text-xs text-gray-600 mb-1.5 block">Public ingredient list (INCI)</Label>
            <Textarea {...register("fullInci")} rows={5} placeholder="Aqua (Water), Glycerin, Acetyl Hexapeptide-3..." className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm resize-none" />
            {errors.fullInci && <p className="text-red-700 text-xs mt-1">{errors.fullInci.message}</p>}
            <p className="text-[11px] text-gray-600 mt-1">Paste the final, label-approved INCI exactly as supplied by your cosmetic chemist. When saved, it is displayed publicly on the product page.</p>
          </div>
        </div>
      )}

      {/* ── PRICING & BUNDLE ── */}
      {section === "pricing" && (
        <div className="space-y-6">
          {/* Individual pricing */}
          <div>
            <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Individual Product Pricing</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-gray-600 mb-1.5 block">Retail Price (AUD) *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 text-sm">$</span>
                  <Input {...register("price")} placeholder="148.00" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm pl-7" />
                </div>
                {errors.price && <p className="text-red-700 text-xs mt-1">{errors.price.message}</p>}
              </div>
              <div>
                <Label className="text-xs text-gray-600 mb-1.5 block">Compare At Price (RRP)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 text-sm">$</span>
                  <Input {...register("compareAtPrice")} placeholder="198.00" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm pl-7" />
                </div>
                <p className="text-[11px] text-gray-600 mt-1">Shown as crossed-out RRP next to the retail price. Leave blank to hide.</p>
              </div>
            </div>
          </div>

          {/* Bundle pricing */}
          <div className="border-t border-[#2D2C2C]/8 pt-5">
            <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Bundle / Protocol Pricing</h3>
            <p className="text-[11px] text-gray-600 mb-3">Set a bundle price if this product is included in a multi-product protocol bundle at a discounted rate.</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-gray-600 mb-1.5 block">Bundle Price (AUD)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 text-sm">$</span>
                  <Input {...register("bundlePrice")} placeholder="118.00" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm pl-7" />
                </div>
                <p className="text-[11px] text-gray-600 mt-1">Price when purchased as part of a bundle. Leave blank if not applicable.</p>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label className="text-xs text-gray-600">Bundle Label</Label>
                  <AiFillButton field="bundleDescription" productName={watch("name")} onFill={v => setValue("bundleDescription", v)} />
                </div>
                <Input {...register("bundleDescription")} placeholder="Complete Protocol Bundle" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
                <p className="text-[11px] text-gray-600 mt-1">Short label shown on the product page bundle callout.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SEO ── */}
      {section === "seo" && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="text-xs text-gray-600">Meta Title</Label>
              <AiFillButton field="metaTitle" productName={watch("name")} productSlug={watch("slug")} onFill={v => setValue("metaTitle", v)} />
            </div>
            <Input {...register("metaTitle")} placeholder="NEUROV\u00c9CTRIX\u2122 Core | Reni Cosmetics" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="text-xs text-gray-600">Meta Description</Label>
              <AiFillButton field="metaDescription" productName={watch("name")} productSlug={watch("slug")} context={watch("description")} onFill={v => setValue("metaDescription", v)} />
            </div>
            <Textarea {...register("metaDescription")} rows={3} placeholder="SEO description (150-160 chars)..." className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm resize-none" />
          </div>
        </div>
      )}

      {/* ── INVENTORY ── */}
      {section === "inventory" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">SKU</Label>
              <Input {...register("sku")} placeholder="RC-NVC-001" className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
            <div>
              <Label className="text-xs text-gray-600 mb-1.5 block">Stock Quantity</Label>
              <Input {...register("stockQty", { valueAsNumber: true })} type="number" min={0} className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            </div>
          </div>
          <div>
            <Label className="text-xs text-gray-600 mb-1.5 block">Low Stock Alert Threshold</Label>
            <Input {...register("lowStockThreshold", { valueAsNumber: true })} type="number" min={0} className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            <p className="text-[11px] text-gray-600 mt-1">Alert when stock falls below this number</p>
          </div>
          <div>
            <Label className="text-xs text-gray-600 mb-1.5 block">Formulator Video URL</Label>
            <Input {...register("videoUrl")} placeholder="https://www.youtube.com/embed/..." className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-sm" />
            <p className="text-[11px] text-gray-600 mt-1">YouTube or Vimeo embed URL — shown on the product page</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-5 mt-5 border-t border-[#2D2C2C]/10">
        <Button type="button" variant="ghost" onClick={onCancel} className="text-gray-600 hover:text-[#2D2C2C]">
          <X size={14} className="mr-1.5" /> Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold">
          <Save size={14} className="mr-1.5" />
          {isLoading ? "Saving..." : mode === "create" ? "Create Product" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}

type SortKey = "price_asc" | "price_desc" | "stock_asc" | "stock_desc" | "status_asc" | "status_desc" | "";

// ─── Main AdminProducts page ───────────────────────────────────────────────────
export default function AdminProducts() {
  const searchParams = useSearch();
  const {user}=useAuth();
  const canManage=!!user?.allowedAdminPages?.includes('/admin');
  const canAdjustStock=!!user?.allowedAdminPages?.includes('/admin/operations');
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<any>(null);
  const [sidekickProduct, setSidekickProduct] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [stockAdjust, setStockAdjust] = useState<{ id: number; name: string; current: number } | null>(null);
  const [adjustQty, setAdjustQty] = useState(0);
  const [showStockHistory, setShowStockHistory] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importCsv, setImportCsv] = useState("");
  const [importResult, setImportResult] = useState<{ created: number; updated: number; errors: string[] } | null>(null);
  const activeProduct = editProduct ?? stockAdjust;

  const { data: stockHistory } = trpc.products.stockHistory.useQuery(
    { productId: stockAdjust?.id ?? 0 },
    { enabled: !!stockAdjust && showStockHistory }
  );

  const utils = trpc.useUtils();
  const { data: products, isLoading, isError: productsError, isFetching: productsFetching, refetch: refetchProducts } = trpc.products.list.useQuery({ search: search || undefined });
  const lowStockOnly = new URLSearchParams(searchParams).get("filter") === "low_stock";
  const visibleProducts = useMemo(() => {
    const rows = (products ?? []).filter(product => !lowStockOnly || ((product.stockQty ?? 0) <= (product.lowStockThreshold ?? 10)));
    return [...rows].sort((left, right) => {
      if (!sort) return 0;
      const [field, direction] = sort.split("_");
      const multiplier = direction === "desc" ? -1 : 1;
      if (field === "price") return (Number(left.price) - Number(right.price)) * multiplier;
      if (field === "stock") return ((left.stockQty ?? 0) - (right.stockQty ?? 0)) * multiplier;
      const leftStatus = (left as any).status ?? (left.available ? "live" : "out_of_stock");
      const rightStatus = (right as any).status ?? (right.available ? "live" : "out_of_stock");
      return leftStatus.localeCompare(rightStatus) * multiplier;
    });
  }, [products, lowStockOnly, sort]);

  const bulkImportMutation = trpc.products.bulkImport.useMutation({
    onSuccess: (data) => {
      setImportResult(data);
      utils.products.list.invalidate();
      if (data.errors.length === 0) toast.success(`Import complete: ${data.created} created, ${data.updated} updated.`);
      else toast.warning(`Import done with ${data.errors.length} errors. Check results.`);
    },
    onError: (err) => toast.error(`Import failed: ${err.message}`),
  });

  const handleImport = () => {
    const lines = importCsv.trim().split("\n").filter(Boolean);
    if (lines.length < 2) { toast.error("CSV must have a header row and at least one data row."); return; }
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    const rows = lines.slice(1).map(line => {
      const vals = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
      return Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? ""]));
    });
    bulkImportMutation.mutate({ rows: rows as any });
  };

  const createMutation = trpc.products.create.useMutation({
    onSuccess: () => { toast.success("Product created"); setCreateOpen(false); utils.products.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.products.update.useMutation({
    onSuccess: () => { toast.success("Product updated"); setEditProduct(null); utils.products.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.products.delete.useMutation({
    onSuccess: () => { toast.success("Product deleted"); setDeleteId(null); utils.products.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const adjustStockMutation = trpc.products.adjustStock.useMutation({
    onSuccess: () => { toast.success("Stock updated"); setStockAdjust(null); setAdjustQty(0); utils.products.list.invalidate(); utils.products.lowStock.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  // Quick status change directly from the table row
  const quickStatusMutation = trpc.products.update.useMutation({
    onSuccess: (_, vars) => {
      utils.products.list.invalidate();
      const label = STATUS_OPTIONS.find(o => o.value === (vars as any).status)?.label ?? "Updated";
      toast.success(`Status set to ${label}`);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <AdminLayout>
      <AdminContextSetter context={(activeProduct ?? sidekickProduct)
        ? { kind: "product", recordId: (activeProduct ?? sidekickProduct).id, label: (activeProduct ?? sidekickProduct).name }
        : { kind: "product", label: "Product catalogue" }} />
      <div className="max-w-7xl mx-auto space-y-6 admin-products-page">
        {/* Header */}
        <div className="flex items-center justify-between admin-products-heading">
          <div>
            <AdminPageHeader title="Products" description="Manage your product catalogue, pricing, and availability" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-gray-600 mt-1">{visibleProducts.length} product{visibleProducts.length === 1 ? "" : "s"}{lowStockOnly ? " needing a stock review" : " in your store"}</p>
          </div>
          {canManage && <div className="flex items-center gap-2 admin-products-actions">
            <Button variant="outline" onClick={() => { setImportOpen(true); setImportResult(null); setImportCsv(""); }} className="border-[#2D2C2C]/20 text-[#2D2C2C] hover:bg-[#EAEADF]/5 text-sm gap-1.5">
              <Upload size={14} /> Import CSV
            </Button>
            <Button onClick={() => setCreateOpen(true)} className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold">
              <Plus size={16} className="mr-2" /> Add Product
            </Button>
          </div>}
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products..."
            className="pl-9 bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
          />
        </div>

        {/* Products Table */}
        <div className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden">
          <div className="overflow-x-auto">
          <div className="min-w-[640px] grid grid-cols-12 gap-4 px-5 py-3 border-b border-[#2D2C2C]/8 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
            <div className="col-span-4">Product</div>
            <button
              onClick={() => setSort(s => s === "price_asc" ? "price_desc" : "price_asc")}
              className="col-span-2 flex items-center gap-1 hover:text-gray-700 transition-colors"
            >
              Price {sort === "price_asc" ? "↑" : sort === "price_desc" ? "↓" : ""}
            </button>
            <button
              onClick={() => setSort(s => s === "stock_asc" ? "stock_desc" : "stock_asc")}
              className="col-span-2 flex items-center gap-1 hover:text-gray-700 transition-colors"
            >
              Stock {sort === "stock_asc" ? "↑" : sort === "stock_desc" ? "↓" : ""}
            </button>
            <button
              onClick={() => setSort(s => s === "status_asc" ? "status_desc" : "status_asc")}
              className="col-span-2 flex items-center gap-1 hover:text-gray-700 transition-colors"
            >
              Status {sort === "status_asc" ? "↑" : sort === "status_desc" ? "↓" : ""}
            </button>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {isLoading ? (
            <div className="px-5 py-12 text-center">
              <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : productsError ? (
            <div className="px-5 py-12 text-center" role="alert" data-admin-list-unavailable="products">
              <p className="text-sm font-medium text-red-800">Products are temporarily unavailable. This is not an empty catalogue.</p>
              <p className="text-xs text-gray-600 mt-1">Do not add products again until the list loads.</p>
              <Button onClick={() => refetchProducts()} disabled={productsFetching} variant="outline" className="mt-4 text-xs">
                {productsFetching ? "Retrying…" : "Retry loading products"}
              </Button>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <Package size={36} className="text-gray-700 mx-auto mb-3" />
              <p className="text-sm text-gray-600">No products yet</p>
              <p className="text-xs text-gray-600 mt-1">Add your first product to get started</p>
              {canManage && <Button onClick={() => setCreateOpen(true)} className="mt-4 bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] text-xs">
                <Plus size={13} className="mr-1.5" /> Add Product
              </Button>}
            </div>
          ) : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {visibleProducts.map(product => {
                const isLowStock = (product.stockQty ?? 0) <= (product.lowStockThreshold ?? 10) && (product.stockQty ?? 0) > 0;
                const isOutOfStock = (product.stockQty ?? 0) === 0;
                const currentStatus: ProductStatus = (product as any).status ?? (product.available ? "live" : "out_of_stock");
                return (
                  <div key={product.id} className="grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-[#EAEADF]/2 transition-colors">
                    {/* Product name + image */}
                    <div className="col-span-4 flex items-center gap-3">
                      {resolveProductImage(product.slug, product.image ?? "") ? (
                        <img src={resolveProductImage(product.slug, product.image ?? "")} alt={product.name} className="w-10 h-10 rounded-sm object-cover bg-gray-800 flex-shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-sm bg-gray-800 flex items-center justify-center flex-shrink-0">
                          <Package size={16} className="text-gray-600" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#2D2C2C] truncate">{product.name}</div>
                        <div className="text-[11px] text-gray-600">{product.slug}</div>
                      </div>
                    </div>

                    {/* Price */}
                    <div className="col-span-2">
                      <div className="text-sm font-semibold text-[#2D2C2C]">${Number(product.price).toFixed(2)}</div>
                      {product.compareAtPrice && (
                        <div className="text-[11px] text-gray-600 line-through">${Number(product.compareAtPrice).toFixed(2)}</div>
                      )}
                    </div>

                    {/* Stock */}
                    <div className="col-span-2">
                      <button
                        disabled={!canAdjustStock}
                        onClick={() => { setSidekickProduct(product); setStockAdjust({ id: product.id, name: product.name, current: product.stockQty ?? 0 }); }}
                        className="flex items-center gap-1.5 group"
                      >
                        <span className={`text-sm font-semibold ${isOutOfStock ? "text-red-700" : isLowStock ? "text-amber-700" : "text-[#2D2C2C]"}`}>
                          {product.stockQty ?? 0}
                        </span>
                        {(isLowStock || isOutOfStock) && <AlertTriangle size={11} className={isOutOfStock ? "text-red-700" : "text-amber-700"} />}
                        <Edit2 size={10} className="text-gray-600 group-hover:text-gray-600 transition-colors" />
                      </button>
                    </div>

                    {/* Status — click to cycle */}
                    <div className="col-span-2">
                      <div className="relative group">
                        <StatusBadge status={currentStatus} />
                        {/* Quick-change dropdown on hover */}
                        {canManage && <div className="absolute left-0 top-full mt-1 z-20 hidden group-hover:flex flex-col gap-1 bg-[#222] border border-[#2D2C2C]/10 rounded-sm p-1.5 shadow-xl min-w-[130px]">
                          {STATUS_OPTIONS.map(opt => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => quickStatusMutation.mutate({
                                id: product.id,
                                status: opt.value,
                                available: opt.value === "live",
                              } as any)}
                              className={`text-left px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${opt.color} hover:bg-[#EAEADF]/5 ${currentStatus === opt.value ? "opacity-40 cursor-default" : ""}`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="col-span-2 flex items-center justify-end gap-2">
                      {canManage && <>
                      <button
                        onClick={() => { setSidekickProduct(product); setEditProduct(product); }}
                        className="p-1.5 text-gray-600 hover:text-[#2D2C2C] hover:bg-[#EAEADF]/10 rounded transition-colors"
                        title="Edit product"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteId(product.id)}
                        className="p-1.5 text-gray-600 hover:text-red-700 hover:bg-red-400/10 rounded transition-colors"
                        title="Delete product"
                      >
                        <Trash2 size={14} />
                      </button>
                      </>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>{/* end overflow-x-auto */}
        </div>
      </div>

      {/* Create Product Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C]">Create New Product</DialogTitle>
          </DialogHeader>
          <ProductForm
            mode="create"
            onSubmit={data => createMutation.mutate(data as any)}
            onCancel={() => setCreateOpen(false)}
            isLoading={createMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Product Dialog */}
      <Dialog open={!!editProduct} onOpenChange={open => !open && setEditProduct(null)}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C]">Edit Product</DialogTitle>
          </DialogHeader>
          {editProduct && (
            <ProductForm
              mode="edit"
              defaultValues={{
                ...editProduct,
                price: String(editProduct.price),
                compareAtPrice: editProduct.compareAtPrice ? String(editProduct.compareAtPrice) : undefined,
                bundlePrice: editProduct.bundlePrice ? String(editProduct.bundlePrice) : undefined,
                status: (editProduct as any).status ?? (editProduct.available ? "live" : "out_of_stock"),
              }}
              onSubmit={data => updateMutation.mutate({ id: editProduct.id, ...data } as any)}
              onCancel={() => setEditProduct(null)}
              isLoading={updateMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Stock Adjust Dialog */}
      <Dialog open={!!stockAdjust} onOpenChange={open => !open && setStockAdjust(null)}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C]">Adjust Stock</DialogTitle>
          </DialogHeader>
          {stockAdjust && (
            <div className="space-y-4">
              <div className="text-sm text-gray-600">
                <span className="text-[#2D2C2C] font-medium">{stockAdjust.name}</span>
                <span className="ml-2 text-gray-600">Current: {stockAdjust.current} units</span>
              </div>
              <div>
                <Label className="text-xs text-gray-600 mb-1.5 block">Adjustment (+ to add, − to remove)</Label>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setAdjustQty(q => q - 1)}
                    className="p-2 bg-[#EAEADF]/5 hover:bg-[#EAEADF]/10 rounded-sm transition-colors">
                    <Minus size={14} className="text-gray-600" />
                  </button>
                  <Input
                    type="number"
                    value={adjustQty}
                    onChange={e => setAdjustQty(parseInt(e.target.value) || 0)}
                    className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-center text-lg font-semibold"
                  />
                  <button type="button" onClick={() => setAdjustQty(q => q + 1)}
                    className="p-2 bg-[#EAEADF]/5 hover:bg-[#EAEADF]/10 rounded-sm transition-colors">
                    <Plus size={14} className="text-gray-600" />
                  </button>
                </div>
                <p className="text-[11px] text-gray-600 mt-1.5">
                  New total: <span className="text-[#2D2C2C] font-medium">{Math.max(0, stockAdjust.current + adjustQty)}</span> units
                </p>
              </div>

              {/* Stock history toggle */}
              <button
                type="button"
                onClick={() => setShowStockHistory(v => !v)}
                className="text-xs text-[#586633] hover:underline flex items-center gap-1"
              >
                <History size={11} /> {showStockHistory ? "Hide" : "Show"} adjustment history
              </button>
              {showStockHistory && stockHistory && (
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {stockHistory.length === 0 ? (
                    <p className="text-xs text-gray-600">No history yet.</p>
                  ) : stockHistory.map((h: any) => (
                    <div key={h.id} className="text-[11px] text-gray-600 flex justify-between">
                      <span>{h.reason ?? "Manual adjustment"}</span>
                      <span className={h.qtyChange > 0 ? "text-green-700" : "text-red-700"}>
                        {h.qtyChange > 0 ? "+" : ""}{h.qtyChange}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button variant="ghost" onClick={() => { setStockAdjust(null); setAdjustQty(0); }} className="flex-1 text-gray-600">
                  Cancel
                </Button>
                <Button
                  onClick={() => adjustStockMutation.mutate({ id: stockAdjust.id, qty: adjustQty })}
                  disabled={adjustQty === 0 || adjustStockMutation.isPending}
                  className="flex-1 bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold"
                >
                  {adjustStockMutation.isPending ? "Saving..." : "Apply"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#2D2C2C]">Delete product?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-600">
              This will permanently remove the product and all associated data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#2D2C2C]/10 text-gray-600 hover:text-[#2D2C2C] bg-transparent">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })}
              className="bg-red-500 hover:bg-red-600 text-[#2D2C2C]"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* CSV Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="bg-white border-[#2D2C2C]/10 text-[#2D2C2C] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#2D2C2C]">Bulk Import Products (CSV)</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-[#F4F4F0] border border-[#2D2C2C]/8 rounded-sm p-3">
              <p className="text-[11px] text-gray-600 font-mono">
                Required columns: <span className="text-gray-700">slug, name, price</span><br />
                Optional: tagline, description, compareAtPrice, stockQty, available, badge, shortDescription
              </p>
            </div>
            <Textarea
              value={importCsv}
              onChange={e => setImportCsv(e.target.value)}
              rows={10}
              placeholder={"slug,name,price,compareAtPrice,stockQty\nneurovectrix-core,NEUROVÉCTRIX™ Core,148.00,198.00,50"}
              className="bg-[#222] border-[#2D2C2C]/10 text-[#2D2C2C] text-xs font-mono resize-none"
            />
            {importResult && (
              <div className={`p-3 rounded-sm text-sm ${importResult.errors.length > 0 ? "bg-amber-400/10 border border-amber-400/20" : "bg-green-400/10 border border-green-400/20"}`}>
                <p className={importResult.errors.length > 0 ? "text-amber-700" : "text-green-700"}>
                  {importResult.created} created · {importResult.updated} updated
                  {importResult.errors.length > 0 && ` · ${importResult.errors.length} errors`}
                </p>
                {importResult.errors.map((e, i) => <p key={i} className="text-red-700 text-xs mt-1">{e}</p>)}
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setImportOpen(false)} className="text-gray-600">Cancel</Button>
              <Button onClick={handleImport} disabled={!importCsv.trim() || bulkImportMutation.isPending} className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] font-semibold">
                {bulkImportMutation.isPending ? "Importing..." : "Import"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
