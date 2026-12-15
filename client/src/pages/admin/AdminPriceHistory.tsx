/**
 * AdminPriceHistory - Product price change audit trail.
 * C-18: Every price change is logged with old/new values, who changed it, and when.
 */
import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { History, TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function AdminPriceHistory() {
  useEffect(() => { document.title = "Price History | Reni Admin"; }, []);
  const [slug, setSlug] = useState("");
  const [debouncedSlug, setDebouncedSlug] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSlug(slug.trim()), 400);
    return () => clearTimeout(t);
  }, [slug]);

  const { data: history = [], isLoading } = trpc.priceHistory.list.useQuery(
    { slug: debouncedSlug || undefined, limit: 100 },
    { staleTime: 30_000 }
  );

  const formatPrice = (p: string | null | undefined) =>
    p ? `$${parseFloat(p).toFixed(2)}` : " - ";

  const getPriceDirection = (oldP: string, newP: string) => {
    const diff = parseFloat(newP) - parseFloat(oldP);
    if (diff > 0) return <TrendingUp size={14} className="text-red-700" />;
    if (diff < 0) return <TrendingDown size={14} className="text-emerald-700" />;
    return <Minus size={14} className="text-zinc-500" />;
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-2 mb-2">
          <History size={20} className="text-[#586633]" />
          <h2 className="text-lg font-semibold text-[#2D2C2C]">Price History</h2>
          <Badge className="bg-zinc-700 text-zinc-200">{history.length} entries</Badge>
        </div>
        <p className="text-xs text-zinc-500">Every price change is logged automatically when an admin updates a product price.</p>

        <div className="max-w-xs">
          <Input
            placeholder="Filter by product slug…"
            value={slug}
            onChange={e => setSlug(e.target.value)}
            className="bg-zinc-900 border-zinc-600 text-[#2D2C2C] text-sm"
          />
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-zinc-500 text-sm">Loading…</div>
        ) : history.length === 0 ? (
          <div className="text-center py-16 text-zinc-500">
            <History size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No price changes recorded yet.</p>
            <p className="text-xs mt-1">Changes are captured automatically when you update a product's price.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-700 text-left">
                  <th className="pb-2 text-xs text-zinc-400 font-medium pr-4">Product</th>
                  <th className="pb-2 text-xs text-zinc-400 font-medium pr-4">Old Price</th>
                  <th className="pb-2 text-xs text-zinc-400 font-medium pr-4"></th>
                  <th className="pb-2 text-xs text-zinc-400 font-medium pr-4">New Price</th>
                  <th className="pb-2 text-xs text-zinc-400 font-medium pr-4">Changed By</th>
                  <th className="pb-2 text-xs text-zinc-400 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {history.map(row => (
                  <tr key={row.id} className="hover:bg-zinc-800/50">
                    <td className="py-3 pr-4">
                      <div className="text-[#2D2C2C] font-medium">{row.productName}</div>
                      <div className="text-xs text-zinc-500">{row.productSlug}</div>
                    </td>
                    <td className="py-3 pr-4 text-zinc-400">{formatPrice(row.oldPrice)}</td>
                    <td className="py-3 pr-4">
                      {getPriceDirection(row.oldPrice ?? "0", row.newPrice ?? "0")}
                    </td>
                    <td className="py-3 pr-4 text-[#2D2C2C] font-medium">{formatPrice(row.newPrice)}</td>
                    <td className="py-3 pr-4 text-zinc-400 text-xs">{row.changedBy ?? "admin"}</td>
                    <td className="py-3 text-zinc-500 text-xs">
                      {row.createdAt ? new Date(row.createdAt).toLocaleString() : " - "}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
