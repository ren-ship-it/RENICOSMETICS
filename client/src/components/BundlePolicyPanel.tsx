import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import type { BundlePolicy } from "@shared/bundle";

const DESCRIPTIONS: Record<BundlePolicy, { title: string; detail: string }> = {
  "exact-one-set": {
    title: "Current rule: A$90 off exactly one complete protocol",
    detail: "The saving applies only when the basket is exactly one of each of the four protocol products and nothing else.",
  },
  "per-complete-set": {
    title: "Proposed rule: A$90 off each complete protocol set",
    detail: "A$90 for every complete set of the four products. Extra individual products keep the saving; an incomplete further set earns nothing.",
  },
};

/** Owner-only switch for the server-authoritative protocol bundle rule. Changes apply to new checkouts only. */
export default function BundlePolicyPanel() {
  const utils = trpc.useUtils();
  const current = trpc.bundlePolicy.get.useQuery(undefined, { retry: 1 });
  const [choice, setChoice] = useState<BundlePolicy | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const save = trpc.bundlePolicy.set.useMutation({
    onSuccess: r => {
      toast.success("Bundle rule saved", { description: `Now: ${DESCRIPTIONS[r.current].title}` });
      setConfirmed(false);
      setChoice(null);
      utils.bundlePolicy.get.invalidate();
    },
    onError: e => toast.error("Bundle rule not changed", { description: e.message }),
  });
  const active = current.data?.policy;
  const selected = choice ?? active;
  return (
    <section className="bg-[#F4F4F0] border border-[#2D2C2C]/8 p-5" data-bundle-policy={active ?? "loading"} aria-labelledby="bundle-policy-heading">
      <h3 id="bundle-policy-heading" className="text-sm font-semibold text-[#2D2C2C]">Protocol bundle pricing</h3>
      <p className="text-[11px] text-gray-600 mb-3">Owner only. Checkout always calculates the saving on the server. Past orders keep the totals they were charged.</p>
      {current.isError && <p className="text-xs text-amber-700">The current rule could not be loaded. Nothing will change until it loads.</p>}
      {active && (
        <div className="grid gap-2 text-xs">
          {(Object.keys(DESCRIPTIONS) as BundlePolicy[]).map(p => (
            <label key={p} className="flex items-start gap-2">
              <input type="radio" name="bundle-policy" value={p} checked={selected === p} onChange={() => { setChoice(p); setConfirmed(false); }} />
              <span>
                <strong>{DESCRIPTIONS[p].title}</strong>{p === active ? " (active)" : ""}
                <span className="block text-gray-600">{DESCRIPTIONS[p].detail}</span>
              </span>
            </label>
          ))}
          {selected && selected !== active && (
            <>
              <label className="flex items-center gap-2 text-amber-800">
                <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
                I confirm this pricing change is approved and should apply to new checkouts now.
              </label>
              <button type="button" className="justify-self-start px-4 py-2 bg-[#2D2C2C] text-[#FAFAF7] disabled:opacity-50" disabled={!confirmed || save.isPending} onClick={() => save.mutate({ policy: selected, confirm: true })}>
                Apply bundle rule
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
