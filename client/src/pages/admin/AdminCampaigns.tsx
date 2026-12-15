import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Send, Clock, Users, AlertTriangle, Sparkles, Loader2 as Loader2Icon } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import AdminContextSetter from "@/components/AdminContextSetter";

function CampaignAiBtn({ field, context, onFill }: { field: string; context?: string; onFill: (value: string) => void }) {
  const fill = trpc.copilot.fillField.useMutation({ onSuccess: data => onFill(data.value) });
  return (
    <button
      type="button"
      onClick={() => fill.mutate({ field, context })}
      disabled={fill.isPending}
      className="inline-flex items-center gap-1 rounded-sm border border-[#6B7A3E]/35 px-2 py-1 text-[10px] font-medium text-[#465123] hover:bg-[#6B7A3E]/10 disabled:opacity-40"
    >
      {fill.isPending ? <Loader2Icon size={10} className="animate-spin" /> : <Sparkles size={10} />}
      {fill.isPending ? "Generating…" : "Draft with AI"}
    </button>
  );
}

const fieldClass = "mt-1.5 w-full border border-[#2D2C2C]/15 bg-white text-[#2D2C2C] placeholder:text-gray-500 focus-visible:ring-[#6B7A3E]/35";
const labelClass = "text-xs font-medium text-gray-700";

export default function AdminCampaigns() {
  const { data: history, isLoading: historyLoading, refetch } = trpc.campaigns.list.useQuery();
  const [subject, setSubject] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [confirming, setConfirming] = useState(false);

  const sendMutation = trpc.campaigns.send.useMutation({
    onSuccess: data => {
      toast.success(`Campaign accepted for ${data.sent} of ${data.total} active subscribers.`, {
        description: data.failed > 0 ? `${data.failed} recipient${data.failed === 1 ? " was" : "s were"} not sent because of delivery or suppression status.` : undefined,
      });
      setSubject(""); setPreviewText(""); setHeadline(""); setBody(""); setCtaLabel(""); setCtaUrl(""); setConfirming(false);
      refetch();
    },
    onError: error => { toast.error(`Send failed: ${error.message}`); setConfirming(false); },
  });

  const valid = subject.trim().length >= 3 && headline.trim().length >= 3 && body.trim().length >= 10;
  const requestSend = () => {
    if (!confirming) { setConfirming(true); return; }
    sendMutation.mutate({ subject, previewText: previewText || undefined, headline, body, ctaLabel: ctaLabel || undefined, ctaUrl: ctaUrl || undefined });
  };

  return (
    <AdminLayout>
      <AdminContextSetter context={{ kind: "content", label: "Campaign management" }} />
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <AdminPageHeader title="Campaigns" description="Prepare a subscriber email, review its details, then explicitly confirm delivery." backHref="/admin" backLabel="Back to Dashboard" />
          <p className="mt-1 text-sm text-gray-600">Campaign delivery remains a separate, confirmed action. Drafting fields does not send an email.</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="space-y-4 border border-[#2D2C2C]/10 bg-[#F4F4F0] p-5" aria-labelledby="campaign-compose-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="campaign-compose-title" className="text-sm font-semibold text-[#2D2C2C]">Compose</h2>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#586633]">Review before sending</span>
            </div>
            <div>
              <div className="flex items-center justify-between gap-3"><Label htmlFor="campaign-subject" className={labelClass}>Subject line *</Label><CampaignAiBtn field="campaignSubject" onFill={setSubject} /></div>
              <Input id="campaign-subject" value={subject} onChange={event => setSubject(event.target.value)} placeholder="Your Reni Protocol" maxLength={200} className={fieldClass} />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3"><Label htmlFor="campaign-preview" className={labelClass}>Preview text</Label><CampaignAiBtn field="campaignPreviewText" context={subject} onFill={setPreviewText} /></div>
              <Input id="campaign-preview" value={previewText} onChange={event => setPreviewText(event.target.value)} placeholder="Shown below the subject in the inbox" maxLength={200} className={fieldClass} />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3"><Label htmlFor="campaign-headline" className={labelClass}>Headline *</Label><CampaignAiBtn field="campaignHeadline" context={subject} onFill={setHeadline} /></div>
              <Input id="campaign-headline" value={headline} onChange={event => setHeadline(event.target.value)} placeholder="Considered cosmetic skincare" maxLength={200} className={fieldClass} />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3"><Label htmlFor="campaign-body" className={labelClass}>Body *</Label><CampaignAiBtn field="campaignBody" context={headline || subject} onFill={setBody} /></div>
              <Textarea id="campaign-body" value={body} onChange={event => setBody(event.target.value)} placeholder="Write the customer email in plain text." rows={6} maxLength={10000} className={`${fieldClass} resize-y`} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label htmlFor="campaign-cta-label" className={labelClass}>CTA label</Label><Input id="campaign-cta-label" value={ctaLabel} onChange={event => setCtaLabel(event.target.value)} placeholder="Shop the collection" maxLength={80} className={fieldClass} /></div>
              <div><Label htmlFor="campaign-cta-url" className={labelClass}>CTA URL</Label><Input id="campaign-cta-url" value={ctaUrl} onChange={event => setCtaUrl(event.target.value)} placeholder="https://renicosmetics.com/shop" maxLength={500} className={fieldClass} /></div>
            </div>
            {confirming ? <div className="flex gap-3 border border-red-700/25 bg-red-50 p-3 text-xs text-red-950"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-700" /><p>This will request delivery to all active subscribers. Check the copy, links and audience before confirming.</p></div> : null}
            <Button onClick={requestSend} disabled={!valid || sendMutation.isPending} className={`w-full gap-2 ${confirming ? "bg-red-700 hover:bg-red-800" : "bg-[#2D2C2C] hover:bg-[#4A4949]"}`}>
              <Send size={14} />{sendMutation.isPending ? "Requesting delivery…" : confirming ? "Confirm campaign delivery" : "Review campaign delivery"}
            </Button>
            {confirming ? <Button variant="ghost" className="w-full text-xs text-gray-700" onClick={() => setConfirming(false)}>Cancel review</Button> : null}
          </section>

          <section className="border border-[#2D2C2C]/10 bg-white p-5" aria-labelledby="campaign-history-title">
            <div className="mb-4 flex items-center justify-between gap-3"><h2 id="campaign-history-title" className="text-sm font-semibold text-[#2D2C2C]">Campaign history</h2><Button variant="outline" size="sm" onClick={() => refetch()} className="text-xs">Refresh</Button></div>
            {historyLoading ? <p className="text-sm text-gray-600">Loading campaign history…</p> : !history?.length ? <div className="py-12 text-center text-gray-600"><Send size={28} className="mx-auto mb-3" /><p className="text-sm">No campaigns have been sent yet.</p></div> : <div className="space-y-3">{history.map(row => {
              const output = row.output as { recipientCount?: number; sent?: number; failed?: number } | null;
              return <article key={row.id} className="border border-[#2D2C2C]/10 bg-[#FAFAF7] p-4"><div className="mb-2 flex items-start justify-between gap-3"><p className="text-sm font-medium text-[#2D2C2C]">{(row.inputsSummary as { subject?: string } | null)?.subject ?? "Campaign"}</p>{output?.failed && output.failed > 0 ? <Badge variant="destructive" className="shrink-0 text-xs">{output.failed} not sent</Badge> : <Badge className="shrink-0 bg-[#6B7A3E]/15 text-xs text-[#465123]">Accepted</Badge>}</div><div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600"><span className="flex items-center gap-1"><Users size={11} />{output?.sent ?? 0} accepted for sending</span><span className="flex items-center gap-1"><Clock size={11} />{new Date(row.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}</span></div></article>;
            })}</div>}
          </section>
        </div>
      </div>
    </AdminLayout>
  );
}
