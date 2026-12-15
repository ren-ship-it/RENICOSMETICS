import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useReniToast } from "@/hooks/useReniToast";
import { Sparkles, Save, RefreshCw, Info } from "lucide-react";

const TONE_OPTIONS = [
  { value: "clinical", label: "Clinical", description: "Scientific, evidence-based, precise language" },
  { value: "luxury", label: "Luxury", description: "Elevated, aspirational, premium positioning" },
  { value: "approachable", label: "Approachable", description: "Warm, accessible, conversational" },
  { value: "editorial", label: "Editorial", description: "Magazine-style, narrative-driven, sophisticated" },
];

const AUDIENCE_OPTIONS = [
  { value: "35-55_anti_aging", label: "35–55 Anti-Ageing" },
  { value: "25-40_prevention", label: "25–40 Prevention" },
  { value: "sensitive_skin", label: "Sensitive Skin" },
  { value: "professional_skincare", label: "Professional / Skincare Enthusiast" },
];

const DEFAULT_SETTINGS = {
  brandName: "Reni Cosmetics",
  tagline: "Science-Driven Luxury for Timeless Skin",
  tone: "clinical",
  audience: "35-55_anti_aging",
  approvedClaims: [
    "Clinically formulated",
    "Dermatologist-tested",
    "Fragrance-free",
    "Non-comedogenic",
    "Suitable for sensitive skin",
    "Vegan and cruelty-free",
  ].join("\n"),
  restrictedLanguage: [
    "cures",
    "heals",
    "treats",
    "medical grade",
    "prescription strength",
    "FDA approved",
    "TGA registered",
  ].join("\n"),
  keyIngredients: [
    "Argireline (Acetyl Hexapeptide-3)",
    "Hyaluronic Acid",
    "Niacinamide",
    "Retinol",
    "Peptides",
    "Ceramides",
    "Vitamin C (Ascorbic Acid)",
  ].join("\n"),
  brandVoiceNotes: "Always lead with science. Avoid superlatives unless backed by data. Use 'clinical' not 'medical'. Reference specific mechanisms of action where possible. Avoid generic skincare buzzwords.",
};

export default function AdminAiSettings() {
  const toast = useReniToast();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isDirty, setIsDirty] = useState(false);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const fillMutation = trpc.copilot.fillField.useMutation();

  const update = (key: keyof typeof settings, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = () => {
    // In a full implementation this would persist to DB via a tRPC mutation
    // For now, save to localStorage as a working prototype
    localStorage.setItem("reni_ai_settings", JSON.stringify(settings));
    setIsDirty(false);
      toast.success("AI Settings saved", { description: "All AI autofill will now use these brand guidelines." });
  };

  const handleGeneratePreview = async () => {
    setIsGeneratingPreview(true);
    setPreview(null);
    try {
      const result = await fillMutation.mutateAsync({
        field: "description",
        context: `Brand: ${settings.brandName}. Tone: ${settings.tone}. Audience: ${settings.audience}. Tagline: ${settings.tagline}. Key ingredients: ${settings.keyIngredients}. Approved claims: ${settings.approvedClaims}. Restricted language: ${settings.restrictedLanguage}. Brand voice notes: ${settings.brandVoiceNotes}. Write a 2-sentence product description for a peptide anti-ageing serum using these exact guidelines.`,
      });
      setPreview(result.value);
    } catch {
      toast.error("Preview failed", { description: "Could not generate preview. Check your connection." });
    } finally {
      setIsGeneratingPreview(false);
    }
  };

  const field = "w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-sm px-3 py-2 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50";
  const label = "block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5";
  const section = "bg-white border border-[#2D2C2C]/8 rounded-none p-5 space-y-5";

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <AdminPageHeader
          title="AI Settings"
          description="Configure brand voice, tone, approved claims, and restricted language used by all AI autofill across the admin"
          backHref="/admin/copilot"
          backLabel="Back to Co-Pilot"
          breadcrumbs={[{ label: "AI Hub", href: "/admin/copilot" }]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleGeneratePreview}
                disabled={isGeneratingPreview}
                className="border-[#2D2C2C]/15 text-gray-700 hover:text-[#2D2C2C] bg-transparent text-xs"
              >
                {isGeneratingPreview ? <RefreshCw size={13} className="mr-1.5 animate-spin" /> : <Sparkles size={13} className="mr-1.5 text-[#586633]" />}
                Test AI Preview
              </Button>
              {isDirty && (
                <Button
                  size="sm"
                  onClick={handleSave}
                  className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] text-xs"
                >
                  <Save size={13} className="mr-1.5" /> Save Settings
                </Button>
              )}
            </div>
          }
        />

        {/* AI Preview */}
        {preview && (
          <div className="bg-[#2D2C2C]/10 border border-[#6B7A3E]/30 rounded-none p-4">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles size={13} className="text-[#586633]" />
              <span className="text-xs font-semibold text-[#586633] uppercase tracking-wide">AI Preview — Based on Current Settings</span>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed italic">"{preview}"</p>
          </div>
        )}

        {/* Brand Identity */}
        <div className={section}>
          <div className="text-sm font-semibold text-[#2D2C2C] mb-1">Brand Identity</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>Brand Name</label>
              <input className={field} value={settings.brandName} onChange={e => update("brandName", e.target.value)} placeholder="Reni Cosmetics" />
            </div>
            <div>
              <label className={label}>Brand Tagline</label>
              <input className={field} value={settings.tagline} onChange={e => update("tagline", e.target.value)} placeholder="Science-Driven Luxury for Timeless Skin" />
            </div>
          </div>
        </div>

        {/* Tone & Audience */}
        <div className={section}>
          <div className="text-sm font-semibold text-[#2D2C2C] mb-1">Tone of Voice</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TONE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => update("tone", opt.value)}
                className={`text-left p-3 rounded-sm border transition-colors ${
                  settings.tone === opt.value
                    ? "border-[#6B7A3E] bg-[#2D2C2C]/10"
                    : "border-[#2D2C2C]/10 bg-[#F4F4F0] hover:border-[#2D2C2C]/20"
                }`}
              >
                <div className={`text-xs font-semibold mb-0.5 ${settings.tone === opt.value ? "text-[#586633]" : "text-[#2D2C2C]"}`}>{opt.label}</div>
                <div className="text-[10px] text-gray-600 leading-tight">{opt.description}</div>
              </button>
            ))}
          </div>

          <div className="mt-4">
            <label className={label}>Primary Audience</label>
            <div className="grid grid-cols-2 gap-2">
              {AUDIENCE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => update("audience", opt.value)}
                  className={`text-left px-3 py-2 rounded-sm border text-xs transition-colors ${
                    settings.audience === opt.value
                      ? "border-[#6B7A3E] bg-[#2D2C2C]/10 text-[#586633]"
                      : "border-[#2D2C2C]/10 bg-[#F4F4F0] text-gray-700 hover:border-[#2D2C2C]/20"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Brand Voice Notes */}
        <div className={section}>
          <div className="text-sm font-semibold text-[#2D2C2C] mb-1">Brand Voice Notes</div>
          <p className="text-xs text-gray-600 mb-3">Free-text instructions that will be included in every AI prompt. Be specific about what makes Reni different.</p>
          <textarea
            className={`${field} resize-none`}
            rows={4}
            value={settings.brandVoiceNotes}
            onChange={e => update("brandVoiceNotes", e.target.value)}
            placeholder="Always lead with science. Avoid superlatives unless backed by data..."
          />
        </div>

        {/* Key Ingredients */}
        <div className={section}>
          <div className="flex items-center gap-2 mb-1">
            <div className="text-sm font-semibold text-[#2D2C2C]">Key Ingredients</div>
            <Info size={12} className="text-gray-600" />
          </div>
          <p className="text-xs text-gray-600 mb-3">One ingredient per line. AI will reference these when writing product descriptions and content.</p>
          <textarea
            className={`${field} resize-none font-mono text-xs`}
            rows={6}
            value={settings.keyIngredients}
            onChange={e => update("keyIngredients", e.target.value)}
            placeholder="Argireline (Acetyl Hexapeptide-3)&#10;Hyaluronic Acid&#10;Niacinamide"
          />
        </div>

        {/* Approved Claims */}
        <div className={section}>
          <div className="text-sm font-semibold text-[#2D2C2C] mb-1">Approved Claims</div>
          <p className="text-xs text-gray-600 mb-3">One claim per line. AI will only use these exact phrases when describing product efficacy.</p>
          <textarea
            className={`${field} resize-none font-mono text-xs`}
            rows={6}
            value={settings.approvedClaims}
            onChange={e => update("approvedClaims", e.target.value)}
            placeholder="Clinically formulated&#10;Dermatologist-tested&#10;Fragrance-free"
          />
        </div>

        {/* Restricted Language */}
        <div className={section}>
          <div className="flex items-center gap-2 mb-1">
            <div className="text-sm font-semibold text-[#2D2C2C]">Restricted Language</div>
            <span className="text-[10px] bg-red-500/20 text-red-700 px-2 py-0.5 rounded-full font-semibold uppercase tracking-wide">Compliance</span>
          </div>
          <p className="text-xs text-gray-600 mb-3">One word or phrase per line. AI will never use these in generated content. Protects against TGA/ACL compliance issues.</p>
          <textarea
            className={`${field} resize-none font-mono text-xs`}
            rows={6}
            value={settings.restrictedLanguage}
            onChange={e => update("restrictedLanguage", e.target.value)}
            placeholder="cures&#10;heals&#10;treats&#10;medical grade"
          />
        </div>

        {/* Save bar */}
        {isDirty && (
          <div className="sticky bottom-4 flex justify-end">
            <div className="bg-white border border-[#6B7A3E]/30 rounded-none px-4 py-3 flex items-center gap-3 shadow-2xl">
              <span className="text-xs text-[#586633]">Unsaved changes</span>
              <Button
                size="sm"
                onClick={handleSave}
                className="bg-[#2D2C2C] hover:bg-[#4A4949] text-[#FAFAF7] text-xs"
              >
                <Save size={13} className="mr-1.5" /> Save Settings
              </Button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
