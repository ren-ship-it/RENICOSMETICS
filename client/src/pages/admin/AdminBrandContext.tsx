import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useReniToast } from "@/hooks/useReniToast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Clock,
  History,
  Database,
  Shield,
  Users,
  MessageSquare,
  Sparkles,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

// ─── Tab definitions ──────────────────────────────────────────────────────────
const TABS = [
  { id: "identity", label: "Brand Identity", icon: Sparkles },
  { id: "tone", label: "Tone & Language", icon: MessageSquare },
  { id: "audience", label: "Audience", icon: Users },
  { id: "policies", label: "Products & Policies", icon: Database },
  { id: "compliance", label: "Compliance", icon: Shield },
  { id: "sync", label: "Sync Status", icon: RefreshCw },
  { id: "history", label: "Version History", icon: History },
] as const;

type TabId = (typeof TABS)[number]["id"];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null;
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    synced: { label: "Synced", variant: "default" },
    pending: { label: "Pending", variant: "secondary" },
    partial: { label: "Partial", variant: "outline" },
    error: { label: "Error", variant: "destructive" },
  };
  const cfg = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

function formatTs(ts: Date | null | undefined): string {
  if (!ts) return "Never";
  return new Date(ts).toLocaleString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function AdminBrandContext() {
  const toast = useReniToast();
  const [activeTab, setActiveTab] = useState<TabId>("identity");

  // ── Data fetching ──────────────────────────────────────────────────────────
  const { data: ctx, isLoading, refetch } = trpc.brandContext.get.useQuery();
  const { data: versions, refetch: refetchVersions } = trpc.brandContext.getVersions.useQuery({ limit: 20 });
  const { data: syncLog, refetch: refetchSyncLog } = trpc.brandContext.getSyncLog.useQuery({ limit: 20 });

  // ── Mutations ──────────────────────────────────────────────────────────────
  const updateMut = trpc.brandContext.update.useMutation({
    onSuccess: () => {
      toast.success("Brand context saved", { description: "All AI features will use the updated context." });
      refetch();
      refetchVersions();
    },
    onError: (e) => toast.error("Save failed", { description: e.message }),
  });

  const syncAllMut = trpc.brandContext.syncAll.useMutation({
    onSuccess: () => {
      toast.success("Full sync complete", { description: "Products and FAQs have been synced." });
      refetch();
      refetchSyncLog();
    },
    onError: (e) => toast.error("Sync failed", { description: e.message }),
  });

  const syncProductsMut = trpc.brandContext.syncProducts.useMutation({
    onSuccess: () => {
      toast.success("Products synced");
      refetch();
      refetchSyncLog();
    },
    onError: (e) => toast.error("Sync failed", { description: e.message }),
  });

  const syncFaqsMut = trpc.brandContext.syncFaqs.useMutation({
    onSuccess: () => {
      toast.success("FAQs synced");
      refetch();
      refetchSyncLog();
    },
    onError: (e) => toast.error("Sync failed", { description: e.message }),
  });

  // ── Local form state ───────────────────────────────────────────────────────
  const [form, setForm] = useState({
    brandName: "",
    brandTagline: "",
    brandMission: "",
    toneOfVoice: "clinical" as "clinical" | "luxury" | "approachable" | "editorial",
    brandVoiceNotes: "",
    primaryLanguage: "",
    primaryAudience: "",
    audienceAgeRange: "",
    audienceSkinConcerns: "",
    approvedClaims: "",
    restrictedLanguage: "",
    keyIngredients: "",
    complianceNotes: "",
  });

  const [isDirty, setIsDirty] = useState(false);

  // Populate form from DB
  useEffect(() => {
    if (!ctx) return;
    setForm({
      brandName: ctx.brandName ?? "",
      brandTagline: ctx.brandTagline ?? "",
      brandMission: ctx.brandMission ?? "",
      toneOfVoice: (ctx.toneOfVoice as typeof form.toneOfVoice) ?? "clinical",
      brandVoiceNotes: ctx.brandVoiceNotes ?? "",
      primaryLanguage: ctx.primaryLanguage ?? "",
      primaryAudience: ctx.primaryAudience ?? "",
      audienceAgeRange: ctx.audienceAgeRange ?? "",
      audienceSkinConcerns: Array.isArray(ctx.audienceSkinConcerns)
        ? (ctx.audienceSkinConcerns as string[]).join(", ")
        : "",
      approvedClaims: ctx.approvedClaims ?? "",
      restrictedLanguage: ctx.restrictedLanguage ?? "",
      keyIngredients: ctx.keyIngredients ?? "",
      complianceNotes: ctx.complianceNotes ?? "",
    });
    setIsDirty(false);
  }, [ctx]);

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }

  function handleSave() {
    updateMut.mutate({
      brandName: form.brandName || undefined,
      brandTagline: form.brandTagline || undefined,
      brandMission: form.brandMission || undefined,
      toneOfVoice: form.toneOfVoice,
      brandVoiceNotes: form.brandVoiceNotes || undefined,
      primaryLanguage: form.primaryLanguage || undefined,
      primaryAudience: form.primaryAudience || undefined,
      audienceAgeRange: form.audienceAgeRange || undefined,
      audienceSkinConcerns: form.audienceSkinConcerns
        ? form.audienceSkinConcerns.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      approvedClaims: form.approvedClaims || undefined,
      restrictedLanguage: form.restrictedLanguage || undefined,
      keyIngredients: form.keyIngredients || undefined,
      complianceNotes: form.complianceNotes || undefined,
    });
    setIsDirty(false);
  }

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          Loading brand context...
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <AdminPageHeader
          title="Brand Context"
          breadcrumbs={[{ label: "AI Hub" }, { label: "Brand Context" }]}
        />

        {/* Header row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <StatusBadge status={ctx?.syncStatus} />
            {ctx?.lastFullSyncAt && (
              <span className="text-xs text-muted-foreground">
                Last sync: {formatTs(ctx.lastFullSyncAt)}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => syncAllMut.mutate()}
            disabled={syncAllMut.isPending}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${syncAllMut.isPending ? "animate-spin" : ""}`} />
            Sync All
          </Button>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 overflow-x-auto border-b border-border pb-0 -mb-px">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        <div className="space-y-6">
          {/* ── Brand Identity ── */}
          {activeTab === "identity" && (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                Core brand identity fields. These are injected into every AI system prompt.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="brandName">Brand Name</Label>
                  <Input
                    id="brandName"
                    value={form.brandName}
                    onChange={(e) => setField("brandName", e.target.value)}
                    placeholder="Reni Cosmetics"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brandTagline">Tagline</Label>
                  <Input
                    id="brandTagline"
                    value={form.brandTagline}
                    onChange={(e) => setField("brandTagline", e.target.value)}
                    placeholder="Science-Driven Luxury for Timeless Skin"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="brandMission">Brand Mission / Story</Label>
                <Textarea
                  id="brandMission"
                  rows={5}
                  value={form.brandMission}
                  onChange={(e) => setField("brandMission", e.target.value)}
                  placeholder="Describe the brand's origin, mission, and what makes it different..."
                />
                <p className="text-xs text-muted-foreground">
                  Used in journal articles, About page copy, and long-form campaign content.
                </p>
              </div>
            </div>
          )}

          {/* ── Tone & Language ── */}
          {activeTab === "tone" && (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                Controls the voice and style of all AI-generated copy.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tone of Voice</Label>
                  <Select
                    value={form.toneOfVoice}
                    onValueChange={(v) =>
                      setField("toneOfVoice", v as typeof form.toneOfVoice)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clinical">Clinical — precise, evidence-based</SelectItem>
                      <SelectItem value="luxury">Luxury — elevated, aspirational</SelectItem>
                      <SelectItem value="approachable">Approachable — warm, accessible</SelectItem>
                      <SelectItem value="editorial">Editorial — narrative, magazine-style</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="primaryLanguage">Primary Language / Locale</Label>
                  <Input
                    id="primaryLanguage"
                    value={form.primaryLanguage}
                    onChange={(e) => setField("primaryLanguage", e.target.value)}
                    placeholder="Australian English"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="brandVoiceNotes">Brand Voice Notes</Label>
                <Textarea
                  id="brandVoiceNotes"
                  rows={6}
                  value={form.brandVoiceNotes}
                  onChange={(e) => setField("brandVoiceNotes", e.target.value)}
                  placeholder={`Examples of the brand voice:\n- "Expression line modulator" not "anti-wrinkle cream"\n- Lead with mechanism, then result\n- Never use em dashes\n- No filler phrases like "elevate your routine"`}
                />
                <p className="text-xs text-muted-foreground">
                  Include example phrases, words to use, and words to avoid. One guideline per line works well.
                </p>
              </div>
            </div>
          )}

          {/* ── Audience ── */}
          {activeTab === "audience" && (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                Defines who the AI is writing for. Used in product descriptions, campaigns, and journal content.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="audienceAgeRange">Age Range</Label>
                  <Input
                    id="audienceAgeRange"
                    value={form.audienceAgeRange}
                    onChange={(e) => setField("audienceAgeRange", e.target.value)}
                    placeholder="35–65"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="audienceSkinConcerns">Primary Skin Concerns</Label>
                  <Input
                    id="audienceSkinConcerns"
                    value={form.audienceSkinConcerns}
                    onChange={(e) => setField("audienceSkinConcerns", e.target.value)}
                    placeholder="fine lines, loss of firmness, uneven tone, barrier damage"
                  />
                  <p className="text-xs text-muted-foreground">Comma-separated list.</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="primaryAudience">Audience Description</Label>
                <Textarea
                  id="primaryAudience"
                  rows={5}
                  value={form.primaryAudience}
                  onChange={(e) => setField("primaryAudience", e.target.value)}
                  placeholder="Describe the target customer: demographics, lifestyle, skincare sophistication level, what they've tried before, what they're looking for..."
                />
              </div>
            </div>
          )}

          {/* ── Products & Policies ── */}
          {activeTab === "policies" && (
            <div className="space-y-6">
              <p className="text-sm text-muted-foreground">
                Product and FAQ snapshots are auto-synced when products or FAQs are created or updated.
                Use the manual sync buttons below if you need to force a refresh.
              </p>

              {/* Product snapshot status */}
              <div className="border border-border rounded-sm p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">Product Snapshot</p>
                    <p className="text-xs text-muted-foreground">
                      Last synced: {formatTs(ctx?.productSnapshotUpdatedAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => syncProductsMut.mutate()}
                    disabled={syncProductsMut.isPending}
                  >
                    <RefreshCw
                      className={`w-4 h-4 mr-2 ${syncProductsMut.isPending ? "animate-spin" : ""}`}
                    />
                    Sync Products
                  </Button>
                </div>
                {ctx?.productSnapshot != null && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground flex items-center gap-1">
                      <ChevronRight className="w-3 h-3" />
                      View snapshot
                    </summary>
                    <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-x-auto max-h-48">
                      {JSON.stringify(ctx.productSnapshot as Record<string, unknown>, null, 2)}
                    </pre>
                  </details>
                )}
              </div>

              {/* FAQ snapshot status */}
              <div className="border border-border rounded-sm p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">FAQ Snapshot</p>
                    <p className="text-xs text-muted-foreground">
                      Last synced: {formatTs(ctx?.faqSnapshotUpdatedAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => syncFaqsMut.mutate()}
                    disabled={syncFaqsMut.isPending}
                  >
                    <RefreshCw
                      className={`w-4 h-4 mr-2 ${syncFaqsMut.isPending ? "animate-spin" : ""}`}
                    />
                    Sync FAQs
                  </Button>
                </div>
                {ctx?.faqSnapshot != null && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground flex items-center gap-1">
                      <ChevronRight className="w-3 h-3" />
                      View snapshot
                    </summary>
                    <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-x-auto max-h-48">
                      {JSON.stringify(ctx.faqSnapshot as Record<string, unknown>, null, 2)}
                    </pre>
                  </details>
                )}
              </div>

              {/* Full sync */}
              <div className="flex items-center gap-3 pt-2">
                <Button
                  onClick={() => syncAllMut.mutate()}
                  disabled={syncAllMut.isPending}
                >
                  <RefreshCw
                    className={`w-4 h-4 mr-2 ${syncAllMut.isPending ? "animate-spin" : ""}`}
                  />
                  Full Sync (Products + FAQs)
                </Button>
                <span className="text-xs text-muted-foreground">
                  Rebuilds all AI context snapshots from the live database.
                </span>
              </div>
            </div>
          )}

          {/* ── Compliance ── */}
          {activeTab === "compliance" && (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                Compliance guardrails are injected into every AI prompt. The AI will refuse to generate
                content that violates these rules.
              </p>
              <div className="space-y-2">
                <Label htmlFor="approvedClaims">Approved Claims</Label>
                <Textarea
                  id="approvedClaims"
                  rows={5}
                  value={form.approvedClaims}
                  onChange={(e) => setField("approvedClaims", e.target.value)}
                  placeholder={`Claims the AI is permitted to make:\n- "visibly reduces fine lines"\n- "firms and lifts the jawline"\n- "restores barrier function"\n- "clinically tested ingredients"`}
                />
                <p className="text-xs text-muted-foreground">
                  One claim per line. These are the only claims the AI should make on customer-facing surfaces.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="restrictedLanguage">Restricted Language</Label>
                <Textarea
                  id="restrictedLanguage"
                  rows={5}
                  value={form.restrictedLanguage}
                  onChange={(e) => setField("restrictedLanguage", e.target.value)}
                  placeholder={`Words and phrases the AI must never use:\n- em dashes (-- or —)\n- "treats", "cures", "prevents"\n- "anti-aging cream" (use "anti-ageing serum")\n- "dermatologist recommended" (unless verified)`}
                />
                <p className="text-xs text-muted-foreground">
                  One restriction per line. Include TGA-prohibited claims, brand voice violations, and competitor references.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="keyIngredients">Key Ingredients (Internal Reference)</Label>
                <Textarea
                  id="keyIngredients"
                  rows={4}
                  value={form.keyIngredients}
                  onChange={(e) => setField("keyIngredients", e.target.value)}
                  placeholder={`Internal ingredient notes for AI context:\n- Argireline Amplified: expression line modulator, targets muscle contraction\n- Hyaluronic Acid: multi-weight hydration, 3 molecular weights\n- Niacinamide: barrier support, brightening`}
                />
                <p className="text-xs text-muted-foreground">
                  For internal AI use only. INCI names are never shown on customer-facing surfaces.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="complianceNotes">Additional Compliance Notes</Label>
                <Textarea
                  id="complianceNotes"
                  rows={4}
                  value={form.complianceNotes}
                  onChange={(e) => setField("complianceNotes", e.target.value)}
                  placeholder="TGA compliance notes, regulatory requirements, country-specific restrictions..."
                />
              </div>
            </div>
          )}

          {/* ── Sync Status ── */}
          {activeTab === "sync" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Real-time view of the AI context sync state. Auto-sync runs on every product or FAQ mutation.
              </p>

              {/* Status cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="border border-border rounded-sm p-4 space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Overall Status</p>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ctx?.syncStatus} />
                  </div>
                </div>
                <div className="border border-border rounded-sm p-4 space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Last Full Sync</p>
                  <p className="text-sm font-medium">{formatTs(ctx?.lastFullSyncAt)}</p>
                </div>
                <div className="border border-border rounded-sm p-4 space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Product Snapshot</p>
                  <p className="text-sm font-medium">{formatTs(ctx?.productSnapshotUpdatedAt)}</p>
                </div>
                <div className="border border-border rounded-sm p-4 space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">FAQ Snapshot</p>
                  <p className="text-sm font-medium">{formatTs(ctx?.faqSnapshotUpdatedAt)}</p>
                </div>
              </div>

              {/* Sync error */}
              {ctx?.syncError && (
                <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-sm">
                  <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-destructive">Sync Error</p>
                    <p className="text-xs text-muted-foreground mt-1">{ctx.syncError}</p>
                  </div>
                </div>
              )}

              {/* Recent sync log */}
              <div>
                <h3 className="text-sm font-medium mb-3">Recent Sync Events</h3>
                {!syncLog || syncLog.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sync events recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wide">
                          <th className="text-left py-2 pr-4">Time</th>
                          <th className="text-left py-2 pr-4">Source</th>
                          <th className="text-left py-2 pr-4">Status</th>
                          <th className="text-left py-2 pr-4">Records</th>
                          <th className="text-left py-2">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {syncLog.map((log) => (
                          <tr key={log.id} className="border-b border-border/50">
                            <td className="py-2 pr-4 text-muted-foreground text-xs">
                              {formatTs(log.createdAt)}
                            </td>
                            <td className="py-2 pr-4">
                              <Badge variant="outline" className="text-xs">
                                {log.source}
                              </Badge>
                            </td>
                            <td className="py-2 pr-4">
                              <StatusBadge status={log.status} />
                            </td>
                            <td className="py-2 pr-4 text-muted-foreground">
                              {log.recordsUpdated}
                            </td>
                            <td className="py-2 text-muted-foreground text-xs max-w-xs truncate">
                              {log.errorMessage ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Manual sync actions */}
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  size="sm"
                  onClick={() => syncAllMut.mutate()}
                  disabled={syncAllMut.isPending}
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${syncAllMut.isPending ? "animate-spin" : ""}`} />
                  Full Sync
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => syncProductsMut.mutate()}
                  disabled={syncProductsMut.isPending}
                >
                  Sync Products
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => syncFaqsMut.mutate()}
                  disabled={syncFaqsMut.isPending}
                >
                  Sync FAQs
                </Button>
              </div>
            </div>
          )}

          {/* ── Version History ── */}
          {activeTab === "history" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Every time brand context is updated, a snapshot is saved here. You can inspect what changed
                and when.
              </p>
              {!versions || versions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No version history yet.</p>
              ) : (
                <div className="space-y-3">
                  {versions.map((v) => (
                    <VersionCard key={v.id} version={v} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky save bar — shown on editable tabs */}
        {["identity", "tone", "audience", "compliance"].includes(activeTab) && isDirty && (
          <div className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border p-4 flex items-center justify-between gap-4 shadow-lg">
            <p className="text-sm text-muted-foreground">You have unsaved changes.</p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (ctx) {
                    setForm({
                      brandName: ctx.brandName ?? "",
                      brandTagline: ctx.brandTagline ?? "",
                      brandMission: ctx.brandMission ?? "",
                      toneOfVoice: (ctx.toneOfVoice as typeof form.toneOfVoice) ?? "clinical",
                      brandVoiceNotes: ctx.brandVoiceNotes ?? "",
                      primaryLanguage: ctx.primaryLanguage ?? "",
                      primaryAudience: ctx.primaryAudience ?? "",
                      audienceAgeRange: ctx.audienceAgeRange ?? "",
                      audienceSkinConcerns: Array.isArray(ctx.audienceSkinConcerns)
                        ? (ctx.audienceSkinConcerns as string[]).join(", ")
                        : "",
                      approvedClaims: ctx.approvedClaims ?? "",
                      restrictedLanguage: ctx.restrictedLanguage ?? "",
                      keyIngredients: ctx.keyIngredients ?? "",
                      complianceNotes: ctx.complianceNotes ?? "",
                    });
                    setIsDirty(false);
                  }
                }}
              >
                Discard
              </Button>
              <Button size="sm" onClick={handleSave} disabled={updateMut.isPending}>
                {updateMut.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

// ─── Version card ─────────────────────────────────────────────────────────────
function VersionCard({ version }: { version: { id: number; createdAt: Date; triggeredBy: string; adminEmail: string | null; changedFields: unknown; snapshot: unknown } }) {
  const [expanded, setExpanded] = useState(false);
  const fields = Array.isArray(version.changedFields) ? (version.changedFields as string[]) : [];

  return (
    <div className="border border-border rounded-sm p-4 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">v{version.id}</span>
            <Badge variant="outline" className="text-xs">
              {version.triggeredBy}
            </Badge>
            {version.adminEmail && (
              <span className="text-xs text-muted-foreground">{version.adminEmail}</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatTs(version.createdAt)}
          </p>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {fields.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {fields.map((f) => (
            <Badge key={f} variant="secondary" className="text-xs">
              {f}
            </Badge>
          ))}
        </div>
      )}

      {expanded && (
        <details open>
          <summary className="text-xs text-muted-foreground cursor-pointer">Snapshot</summary>
          <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-x-auto max-h-64">
            {JSON.stringify(version.snapshot as Record<string, unknown>, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}
