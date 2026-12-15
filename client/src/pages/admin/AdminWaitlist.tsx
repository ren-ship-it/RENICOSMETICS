import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Bell, Search, Users, CheckCircle2, Clock } from "lucide-react";

export default function AdminWaitlist() {
  const [search, setSearch] = useState("");
  const [notifyingSlug, setNotifyingSlug] = useState<string | null>(null);

  const { data: entries = [], isLoading, refetch } = trpc.waitlist.listAll.useQuery();

  const notifyMutation = trpc.waitlist.notifyProduct.useMutation({
    onSuccess: (data) => {
      toast.success(`Sent ${data.sent} back-in-stock email${data.sent !== 1 ? "s" : ""}`);
      setNotifyingSlug(null);
      refetch();
    },
    onError: (err) => {
      toast.error(err.message);
      setNotifyingSlug(null);
    },
  });

  // Group entries by product slug
  const grouped = entries.reduce<Record<string, typeof entries>>((acc, e) => {
    if (!acc[e.productSlug]) acc[e.productSlug] = [];
    acc[e.productSlug].push(e);
    return acc;
  }, {});

  const filteredSlugs = Object.keys(grouped).filter((slug) => {
    const q = search.toLowerCase();
    return (
      slug.toLowerCase().includes(q) ||
      grouped[slug].some((e) => e.email.toLowerCase().includes(q))
    );
  });

  const totalEntries = entries.length;
  const unnotifiedCount = entries.filter((e) => !e.notified).length;

  return (
    <AdminLayout>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <AdminPageHeader title="Waitlist" description="Customers waiting for out-of-stock or coming soon products" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-muted-foreground mt-1">
              Customers waiting for back-in-stock notifications
            </p>
          </div>
          <div className="flex gap-3">
            <div className="text-center">
              <div className="text-2xl font-bold text-foreground">{totalEntries}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-amber-500">{unnotifiedCount}</div>
              <div className="text-xs text-muted-foreground">Pending</div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by product or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Product groups */}
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading waitlist...</div>
        ) : filteredSlugs.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No waitlist entries found.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSlugs.map((slug) => {
              const productEntries = grouped[slug];
              const unnotified = productEntries.filter((e) => !e.notified);
              const productName = productEntries[0]?.productName ?? slug;

              return (
                <div key={slug} className="border border-border rounded-sm overflow-hidden">
                  {/* Product header */}
                  <div className="flex items-center justify-between px-4 py-3 bg-muted/30">
                    <div className="flex items-center gap-3">
                      <Bell className="w-4 h-4 text-muted-foreground" />
                      <div>
                        <span className="font-medium text-foreground">{productName}</span>
                        <span className="text-xs text-muted-foreground ml-2">/{slug}</span>
                      </div>
                      <Badge variant="secondary">{productEntries.length} total</Badge>
                      {unnotified.length > 0 && (
                        <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/20">
                          {unnotified.length} pending
                        </Badge>
                      )}
                    </div>
                    <Button
                      size="sm"
                      disabled={unnotified.length === 0 || notifyMutation.isPending}
                      onClick={() => {
                        setNotifyingSlug(slug);
                        notifyMutation.mutate({ productSlug: slug });
                      }}
                    >
                      {notifyingSlug === slug && notifyMutation.isPending
                        ? "Sending..."
                        : `Notify ${unnotified.length} pending`}
                    </Button>
                  </div>

                  {/* Email list */}
                  <div className="divide-y divide-border">
                    {productEntries
                      .filter((e) => {
                        const q = search.toLowerCase();
                        return !q || e.email.toLowerCase().includes(q) || slug.toLowerCase().includes(q);
                      })
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between px-4 py-2.5 text-sm"
                        >
                          <span className="text-foreground">{entry.email}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              {new Date(entry.createdAt).toLocaleDateString("en-AU")}
                            </span>
                            {entry.notified ? (
                              <Badge className="bg-green-500/10 text-green-600 border-green-500/20 gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                Notified
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 gap-1">
                                <Clock className="w-3 h-3" />
                                Pending
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
