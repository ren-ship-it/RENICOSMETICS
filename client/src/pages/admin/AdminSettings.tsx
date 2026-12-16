import { useState, useEffect } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Loader2, Save, Globe, Share2, Mail, Building2 } from "lucide-react";
import AdminDeliveryConfiguration from "@/components/AdminDeliveryConfiguration";
import BundlePolicyPanel from "@/components/BundlePolicyPanel";

const GROUP_META: Record<string, { label: string; icon: React.ReactNode; description: string }> = {
  general: {
    label: "General",
    icon: <Globe size={14} />,
    description: "Footer tagline and announcement bar that appears at the top of every page.",
  },
  social: {
    label: "Social Media",
    icon: <Share2 size={14} />,
    description: "Social media profile URLs. Leave blank to hide the icon from the footer.",
  },
  contact: {
    label: "Contact",
    icon: <Mail size={14} />,
    description: "Contact details shown in the footer and structured data.",
  },
  business: {
    label: "Business",
    icon: <Building2 size={14} />,
    description: "Legal and business details.",
  },
  compliance: {
    label: "Licences & certifications",
    icon: <Building2 size={14} />,
    description: "Licence numbers stay private unless you switch on public display. Certification records are private and never shown on the website.",
  },
  communications: {
    label: "Customer communications",
    icon: <Mail size={14} />,
    description: "Automated customer messages. Each is off until you approve it.",
  },
  homepage: {
    label: "Homepage",
    icon: <Globe size={14} />,
    description: "Homepage editorial text.",
  },
};

const GROUP_ORDER = ["general", "homepage", "social", "contact", "business", "compliance", "communications"];

export default function AdminSettings() {
  const utils = trpc.useUtils();
  const { data: settings, isLoading } = trpc.siteSettings.adminList.useQuery();
  const setBulk = trpc.siteSettings.setBulk.useMutation({
    onSuccess: (result) => {
      toast.success(`Saved ${result.updated} setting${result.updated !== 1 ? "s" : ""}`);
      utils.siteSettings.getAll.invalidate();
      utils.siteSettings.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to save settings"),
  });

  const [form, setForm] = useState<Record<string, string>>({});
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const dirty = changed.size > 0;

  useEffect(() => {
    if (settings) {
      const initial: Record<string, string> = {};
      settings.forEach(s => { initial[s.key] = s.value; });
      setForm(initial);
      setChanged(new Set());
    }
  }, [settings]);

  const handleChange = (key: string, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setChanged(prev => new Set(prev).add(key));
  };

  const handleSave = () => {
    // Only changed settings are sent; the form stays dirty until the server confirms the save.
    const updates = Array.from(changed).map(key => ({ key, value: form[key] ?? "" }));
    setBulk.mutate(updates);
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 size={20} className="animate-spin text-gray-600" />
        </div>
      </AdminLayout>
    );
  }

  const grouped: Record<string, typeof settings> = {};
  (settings ?? []).forEach(s => {
    if (!grouped[s.group]) grouped[s.group] = [];
    grouped[s.group]!.push(s);
  });

  const fieldCls = "w-full bg-white border border-[#2D2C2C]/10 rounded-sm px-3 py-2 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50";
  const labelCls = "block text-[11px] font-medium text-gray-600 mb-1.5";

  return (
    <AdminLayout>
      <div className="space-y-6 pb-24">
        <AdminDeliveryConfiguration />
        <BundlePolicyPanel />
        {/* Sticky unsaved-changes bar */}
        {dirty && (
          <div className="sticky top-0 z-20 -mx-4 px-4 py-3 bg-[#0a0a0a]/95 backdrop-blur border-b border-[#2D2C2C]/8 flex items-center justify-between">
            <span className="text-xs text-amber-700">Unsaved changes</span>
            <button
              onClick={handleSave}
              disabled={setBulk.isPending}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:bg-[#E7E8EB] disabled:text-[#596273] disabled:opacity-100 transition-opacity"
            >
              {setBulk.isPending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Save Changes
            </button>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#2D2C2C]">Site Settings</h2>
            <p className="text-xs text-gray-600 mt-0.5">
              Changes here update the live website immediately after saving.
            </p>
          </div>
          <button
            onClick={handleSave}
            disabled={!dirty || setBulk.isPending}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-sm bg-[#2D2C2C] text-[#FAFAF7] hover:bg-[#4A4949] disabled:bg-[#E7E8EB] disabled:text-[#596273] disabled:opacity-100 transition-opacity"
          >
            {setBulk.isPending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Save Changes
          </button>
        </div>

        {GROUP_ORDER.filter(g => grouped[g]?.length).map(groupKey => {
          const meta = GROUP_META[groupKey] ?? { label: groupKey, icon: null, description: "" };
          const rows = grouped[groupKey] ?? [];
          return (
            <div key={groupKey} className="bg-[#F4F4F0] border border-[#2D2C2C]/8 rounded-none p-5">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[#586633]">{meta.icon}</span>
                <h3 className="text-sm font-semibold text-[#2D2C2C]">{meta.label}</h3>
              </div>
              <p className="text-[11px] text-gray-600 mb-5">{meta.description}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {rows.map(s => (
                  <div key={s.key}>
                    <label className={labelCls}>{s.label}</label>
                    {s.kind === "boolean" ? (
                      <label className="flex items-center gap-2 text-sm text-[#2D2C2C]">
                        <input
                          type="checkbox"
                          checked={form[s.key] === "true"}
                          onChange={e => handleChange(s.key, e.target.checked ? "true" : "false")}
                          data-setting={s.key}
                        />
                        {form[s.key] === "true" ? "On" : "Off"}
                      </label>
                    ) : s.kind === "textarea" ? (
                      <textarea
                        className={`${fieldCls} resize-none`}
                        rows={2}
                        value={form[s.key] ?? ""}
                        onChange={e => handleChange(s.key, e.target.value)}
                        placeholder="Leave blank to hide"
                        data-setting={s.key}
                      />
                    ) : (
                      <input
                        type={s.kind === "email" ? "email" : s.kind === "url" ? "url" : "text"}
                        data-setting={s.key}
                        className={fieldCls}
                        value={form[s.key] ?? ""}
                        onChange={e => handleChange(s.key, e.target.value)}
                        placeholder={s.key.includes("url") || s.key.includes("social") ? "https://" : ""}
                      />
                    )}
                    {s.help && <p className="text-[11px] text-gray-600 mt-1">{s.help}</p>}
                    {!s.storefrontEffect && <p className="text-[11px] text-amber-700 mt-1">Stored only: not currently shown on the website.</p>}
                    {!s.public && s.key !== "licence_numbers" && <p className="text-[11px] text-gray-600 mt-1">Private: never shown on the website.</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </AdminLayout>
  );
}
