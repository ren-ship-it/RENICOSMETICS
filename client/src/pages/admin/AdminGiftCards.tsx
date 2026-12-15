import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { PURCHASED_GIFT_CARD_MIN_DAYS, validateGiftCardExpiry } from "@shared/giftCardPolicy";
import { Gift, Plus, Copy, RefreshCw } from "lucide-react";

export default function AdminGiftCards() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    amount: "",
    recipientEmail: "",
    recipientName: "",
    message: "",
    expiresInDays: "",
    kind: "" as "" | "purchased" | "promotional",
  });
  const [issuedCode, setIssuedCode] = useState<string | null>(null);

  const utils = trpc.useUtils();

  const { data: cards, isLoading } = trpc.giftCards.adminList.useQuery({ limit: 50, offset: 0 });

  const issueMutation = trpc.giftCards.adminIssue.useMutation({
    onSuccess: (data) => {
      setIssuedCode(data.code);
      utils.giftCards.adminList.invalidate();
      setForm({ amount: "", recipientEmail: "", recipientName: "", message: "", expiresInDays: "", kind: "" });
    },
    onError: (error) => toast.error(error.message || "Failed to issue gift card"),
  });

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (isNaN(amount) || amount <= 0) { toast.error("Please enter a valid amount."); return; }
    if (!form.kind) { toast.error("Choose whether this card was purchased or is promotional."); return; }
    const days = form.expiresInDays ? parseInt(form.expiresInDays) : undefined;
    const problem = validateGiftCardExpiry(form.kind, days);
    if (problem) { toast.error(problem); return; }
    issueMutation.mutate({
      kind: form.kind,
      amount,
      recipientEmail: form.recipientEmail.trim() || undefined,
      recipientName: form.recipientName.trim() || undefined,
      message: form.message.trim() || undefined,
      expiresInDays: form.expiresInDays ? parseInt(form.expiresInDays) : undefined,
    });
  };

  const STATUS_COLORS: Record<string, string> = {
    active: "default",
    redeemed: "secondary",
    expired: "destructive",
    cancelled: "outline",
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <AdminPageHeader title="Gift Cards" description="Issue and manage gift card codes" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-muted-foreground mt-1">Issue and manage gift cards</p>
          </div>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setIssuedCode(null); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1.5">
                <Plus size={14} /> Issue Gift Card
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Issue a Gift Card</DialogTitle>
              </DialogHeader>
              {issuedCode ? (
                <div className="space-y-4 py-2">
                  <div className="p-4 rounded-sm text-center" style={{ background: "rgba(46,125,50,0.06)", border: "1px solid rgba(46,125,50,0.2)" }}>
                    <p className="text-xs text-muted-foreground mb-2">Gift Card Code</p>
                    <p className="font-mono text-lg font-semibold tracking-widest text-foreground">{issuedCode}</p>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full gap-2"
                    onClick={() => { navigator.clipboard.writeText(issuedCode); toast.success("Code copied!"); }}
                  >
                    <Copy size={14} /> Copy Code
                  </Button>
                  <Button className="w-full" onClick={() => { setIssuedCode(null); setOpen(false); }}>Done</Button>
                </div>
              ) : (
                <form onSubmit={handleIssue} className="space-y-4 py-2">
                  <div>
                    <Label className="text-xs">Amount (AUD) *</Label>
                    <Input
                      required
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="50.00"
                      value={form.amount}
                      onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Recipient Email</Label>
                    <Input
                      type="email"
                      placeholder="customer@email.com"
                      value={form.recipientEmail}
                      onChange={e => setForm(f => ({ ...f, recipientEmail: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Recipient Name</Label>
                    <Input
                      placeholder="Optional"
                      value={form.recipientName}
                      onChange={e => setForm(f => ({ ...f, recipientName: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Personal Message</Label>
                    <Textarea
                      placeholder="Optional message to include"
                      value={form.message}
                      onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                      className="mt-1 min-h-[80px]"
                    />
                  </div>
                  <div>
                    <Label className="text-xs" htmlFor="gift-card-kind">Card type</Label>
                    <select
                      id="gift-card-kind"
                      className="mt-1 w-full border rounded-sm p-2 text-sm bg-white"
                      value={form.kind}
                      onChange={e => setForm(f => ({ ...f, kind: e.target.value as "" | "purchased" | "promotional" }))}
                      required
                    >
                      <option value="">Choose…</option>
                      <option value="purchased">Purchased by a customer (minimum 3-year validity)</option>
                      <option value="promotional">Promotional / free (not sold)</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs">Expires in (days). Leave blank for no expiry.</Label>
                    <Input
                      type="number"
                      min="1"
                      placeholder={form.kind === "purchased" ? `${PURCHASED_GIFT_CARD_MIN_DAYS} or more` : "Optional"}
                      value={form.expiresInDays}
                      onChange={e => setForm(f => ({ ...f, expiresInDays: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={issueMutation.isPending}>
                    {issueMutation.isPending ? "Issuing..." : "Issue Gift Card"}
                  </Button>
                </form>
              )}
            </DialogContent>
          </Dialog>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center h-40 text-muted-foreground">
            <RefreshCw size={20} className="animate-spin mr-2" /> Loading...
          </div>
        )}

        {!isLoading && (!cards || cards.length === 0) && (
          <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
            <Gift size={32} className="mb-2 opacity-30" />
            <p className="text-sm">No gift cards issued yet</p>
          </div>
        )}

        {cards && cards.length > 0 && (
          <div className="border border-border rounded-sm overflow-hidden">
            <div className="overflow-x-auto"><table className="w-full text-sm" style={{ minWidth: 560 }}>
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left p-3 text-xs text-muted-foreground font-medium">Code</th>
                  <th className="text-left p-3 text-xs text-muted-foreground font-medium">Recipient</th>
                  <th className="text-right p-3 text-xs text-muted-foreground font-medium">Balance</th>
                  <th className="text-right p-3 text-xs text-muted-foreground font-medium">Initial</th>
                  <th className="text-left p-3 text-xs text-muted-foreground font-medium">Status</th>
                  <th className="text-left p-3 text-xs text-muted-foreground font-medium">Issued</th>
                  <th className="text-left p-3 text-xs text-muted-foreground font-medium">Expires</th>
                  <th className="text-left p-3 text-xs text-muted-foreground font-medium">Type</th>
                </tr>
              </thead>
              <tbody>
                {cards.map(card => (
                  <tr key={card.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                    <td className="p-3 font-mono text-xs text-foreground">{card.code}</td>
                    <td className="p-3 text-xs text-muted-foreground">{card.recipientEmail ?? "—"}</td>
                    <td className="p-3 text-right text-xs font-medium text-foreground">
                      ${parseFloat(card.currentBalance ?? "0").toFixed(2)}
                    </td>
                    <td className="p-3 text-right text-xs text-muted-foreground">
                      ${parseFloat(card.initialBalance ?? "0").toFixed(2)}
                    </td>
                    <td className="p-3">
                      <Badge variant={(STATUS_COLORS[card.status ?? "active"] as any) ?? "secondary"} className="text-xs">
                        {card.status ?? "active"}
                      </Badge>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {new Date(card.createdAt).toLocaleDateString("en-AU")}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {card.expiresAt ? new Date(card.expiresAt).toLocaleDateString("en-AU") : "No expiry"}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {card.kind === "purchased" ? "Purchased" : card.kind === "promotional" ? "Promotional" : "Not recorded"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
