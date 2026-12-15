import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { Crown, Search, ChevronDown, ChevronUp, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const TIER_COLORS: Record<string, { text: string; bg: string }> = {
  protocol: { text: "#8A4B0D", bg: "rgba(205,127,50,0.12)" },
  advanced: { text: "#6B7A3E", bg: "rgba(201,169,110,0.12)" },
  clinical: { text: "#596273", bg: "rgba(136,136,136,0.12)" },
};

const TIER_ORDER = ["clinical", "advanced", "protocol"];

export default function AdminMemberships() {
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTier, setEditTier] = useState<string>("");

  const utils = trpc.useUtils();
  const [tierFilter, setTierFilter] = useState<"all" | "protocol" | "advanced" | "clinical">("all");
  const { data: allMembers, isLoading } = trpc.membership.adminList.useQuery({
    tier: tierFilter,
    limit: 100,
  });
  const members = (allMembers ?? []).filter(m =>
    !search || m.customerEmail.toLowerCase().includes(search.toLowerCase())
  );

  const setTier = trpc.membership.adminSetTier.useMutation({
    onSuccess: () => {
      toast.success("Tier updated");
      utils.membership.adminList.invalidate();
      setEditingId(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const sorted = [...(members ?? [])].sort((a, b) => {
    const ai = TIER_ORDER.indexOf(a.tier);
    const bi = TIER_ORDER.indexOf(b.tier);
    return sortDir === "asc" ? bi - ai : ai - bi;
  });

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <AdminPageHeader title="Protocol Memberships" description="Manage subscription membership tiers and benefits" backHref="/admin" backLabel="Back to Dashboard" />
            <p className="text-sm text-gray-600 mt-1">
              {members?.length ?? 0} member{members?.length !== 1 ? "s" : ""}
              {" · "}Tiers auto-assigned by cumulative spend ($0 Protocol · $500 Advanced · $1,000 Clinical)
            </p>
          </div>
        </div>

        {/* Tier summary */}
        <div className="grid grid-cols-3 gap-4">
          {TIER_ORDER.map(tier => {
            const count = (members ?? []).filter(m => m.tier === tier).length;
            const colors = TIER_COLORS[tier];
            return (
              <div key={tier} className="bg-white border border-[#2D2C2C]/8 rounded-none p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Crown size={12} style={{ color: colors.text }} />
                  <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: colors.text }}>
                    {tier}
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#2D2C2C]">{count}</div>
                <div className="text-[11px] text-gray-600">members</div>
              </div>
            );
          })}
        </div>

        {/* Search + sort */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by email..."
              className="pl-9 bg-white border-[#2D2C2C]/10 text-[#2D2C2C] text-sm"
            />
          </div>
          <button
            onClick={() => setSortDir(d => d === "asc" ? "desc" : "asc")}
            className="flex items-center gap-1.5 px-3 py-2 text-xs text-gray-600 bg-white border border-[#2D2C2C]/10 rounded-sm hover:text-[#2D2C2C] transition-colors"
          >
            Tier {sortDir === "desc" ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
          </button>
        </div>

        {/* Members table */}
        <div className="overflow-x-auto"><div className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden" style={{ minWidth: 560 }}>
          <div className="grid grid-cols-12 gap-4 px-5 py-3 border-b border-[#2D2C2C]/8 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
            <div className="col-span-4">Customer</div>
            <div className="col-span-2">Tier</div>
            <div className="col-span-2">Cumulative Spend</div>
            <div className="col-span-2">Member Since</div>
            <div className="col-span-2">Actions</div>
          </div>

          {isLoading ? (
            <div className="px-5 py-12 text-center">
              <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : !sorted.length ? (
            <div className="px-5 py-16 text-center">
              <Users size={36} className="text-gray-700 mx-auto mb-3" />
              <p className="text-sm text-gray-600">No members yet</p>
            </div>
          ) : (
            <div className="divide-y divide-[#2D2C2C]/5">
              {sorted.map(member => {
                const colors = TIER_COLORS[member.tier] ?? TIER_COLORS.protocol;
                const isEditing = editingId === member.id;
                return (
                  <div key={member.id} className="grid grid-cols-12 gap-4 px-5 py-4 items-center">
                    {/* Email */}
                    <div className="col-span-4">
                      <div className="text-sm text-[#2D2C2C] font-medium truncate">{member.customerEmail}</div>
                    </div>

                    {/* Tier badge */}
                    <div className="col-span-2">
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest px-2 py-1 rounded-full"
                        style={{ color: colors.text, background: colors.bg }}
                      >
                        <Crown size={9} />
                        {member.tier}
                      </span>
                    </div>

                    {/* Spend */}
                    <div className="col-span-2">
                      <span className="text-sm text-[#586633] font-semibold">
                        ${Number(member.cumulativeSpend).toFixed(2)}
                      </span>
                    </div>

                    {/* Since */}
                    <div className="col-span-2">
                      <span className="text-xs text-gray-600">
                        {new Date(member.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="col-span-2">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={editTier}
                            onChange={e => setEditTier(e.target.value)}
                            className="text-xs bg-[#F4F4F0] border border-[#2D2C2C]/20 text-[#2D2C2C] rounded px-2 py-1"
                          >
                            {TIER_ORDER.map(t => (
                              <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => setTier.mutate({ customerId: member.customerId, tier: editTier as any })}
                            disabled={setTier.isPending}
                            className="text-[10px] px-2 py-1 bg-[#2D2C2C] text-[#FAFAF7] rounded font-semibold hover:opacity-80"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-[10px] px-2 py-1 bg-[#EAEADF]/10 text-gray-600 rounded hover:text-[#2D2C2C]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditingId(member.id); setEditTier(member.tier); }}
                          className="text-[10px] text-[#586633] hover:underline"
                        >
                          Override tier
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </div>{/* /overflow-x-auto */}
      </div>
    </AdminLayout>
  );
}
