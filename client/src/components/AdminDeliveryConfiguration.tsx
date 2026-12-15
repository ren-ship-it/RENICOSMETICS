import { useEffect, useState } from "react";
import { Link } from "wouter";
import { CheckCircle2, ExternalLink, Loader2, PackageCheck, Save, Truck, Gift, AlertTriangle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import type { DeliveryConfiguration } from "@shared/deliveryConfiguration";
import { COUNTRY_OPTIONS, PROPOSED_CARRIER_RESTRICTIONS, STANDARD_PARCEL_DESTINATION_CODES, type CarrierRestriction } from "@shared/shippingPolicy";

type DeliveryConfig = DeliveryConfiguration;

const input = "w-full rounded-sm border border-[#2D2C2C]/15 bg-white px-3 py-2 text-sm text-[#1A1A18] focus:border-[#586633] focus:outline-none";
const label = "grid gap-1 text-xs font-medium text-[#374151]";

function moneyFromCents(cents: number | null) { return cents === null ? "" : (cents / 100).toFixed(2); }
function centsFromMoney(value: string) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : Number.NaN;
}

export default function AdminDeliveryConfiguration() {
  const utils = trpc.useUtils();
  const settings = trpc.deliveryConfiguration.adminGet.useQuery();
  const [draft, setDraft] = useState<DeliveryConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const save = trpc.deliveryConfiguration.update.useMutation({
    onSuccess: async () => {
      setDirty(false);
      toast.success("Delivery settings published", { description: "Storefront messaging and server checkout rules now use these values." });
      await Promise.all([utils.deliveryConfiguration.adminGet.invalidate(), utils.deliveryConfiguration.publicConfig.invalidate(), utils.shipping.policy.invalidate()]);
    },
    onError: error => toast.error("Delivery settings were not saved", { description: error.message }),
  });

  useEffect(() => {
    if (settings.data && !dirty) setDraft(settings.data as DeliveryConfig);
  }, [settings.data, dirty]);

  const update = (change: (previous: DeliveryConfig) => DeliveryConfig) => {
    setDraft(previous => previous ? change(previous) : previous);
    setDirty(true);
  };
  const submit = () => {
    if (!draft) return;
    save.mutate(draft);
  };

  if (settings.isLoading || !draft) return <section className="admin-delivery-settings" aria-busy="true"><Loader2 className="animate-spin" size={18} /> Loading shipping controls</section>;

  const productWeights = draft.packaging.productWeights;
  return <section className="admin-delivery-settings" aria-labelledby="delivery-settings-heading">
    <header className="admin-delivery-settings-heading">
      <div><span className="admin-kicker">Canonical operations policy</span><h2 id="delivery-settings-heading">Shipping, delivery and complimentary gift</h2><p>Saved values control checkout quotes, cart thresholds and delivery copy. Carrier credentials are never entered here.</p></div>
      <button type="button" onClick={submit} disabled={!dirty || save.isPending} className="admin-delivery-save">{save.isPending ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {dirty ? "Save and publish settings" : "All changes saved"}</button>
    </header>

    <fieldset className="admin-delivery-card"><legend><Truck size={17} /> Shipping & Packaging</legend>
      <p className="admin-delivery-hint">Amounts are stored as whole cents. Standard shipping is the current live quote method. Express remains unavailable until a verified carrier integration returns a rate.</p>
      <div className="admin-delivery-grid">
        <label className={label}>Australia Standard (A$)<input className={input} inputMode="decimal" value={moneyFromCents(draft.shipping.domesticFeeCents)} onChange={e => update(current => ({ ...current, shipping: { ...current.shipping, domesticFeeCents: centsFromMoney(e.target.value) } }))} /></label>
        <label className={label}>International flat rate (A$)<input className={input} inputMode="decimal" value={moneyFromCents(draft.shipping.internationalFeeCents)} onChange={e => update(current => ({ ...current, shipping: { ...current.shipping, internationalFeeCents: centsFromMoney(e.target.value) } }))} /></label>
        <label className={label}>Free Australian shipping threshold (A$)<input className={input} inputMode="decimal" value={moneyFromCents(draft.shipping.freeDomesticThresholdCents)} onChange={e => update(current => ({ ...current, shipping: { ...current.shipping, freeDomesticThresholdCents: centsFromMoney(e.target.value), thresholdInclusive: true } }))} /></label>
        <label className="admin-delivery-check"><input type="checkbox" checked={draft.shipping.thresholdInclusive} onChange={e => update(current => ({ ...current, shipping: { ...current.shipping, thresholdInclusive: e.target.checked } }))} /> Include the exact threshold</label>
      </div>
      <DestinationControls draft={draft} update={update} />
      <div className="admin-delivery-grid admin-delivery-grid-tight">
        <label className={label}>Box length (mm)<input className={input} type="number" min="1" value={draft.packaging.boxLengthMm} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, boxLengthMm: Number(e.target.value) } }))} /></label>
        <label className={label}>Box width (mm)<input className={input} type="number" min="1" value={draft.packaging.boxWidthMm} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, boxWidthMm: Number(e.target.value) } }))} /></label>
        <label className={label}>Box height (mm)<input className={input} type="number" min="1" value={draft.packaging.boxHeightMm} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, boxHeightMm: Number(e.target.value) } }))} /></label>
        <label className={label}>Box and padding tare (g), once per parcel<input className={input} type="number" min="0" value={draft.packaging.boxTareGrams} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, boxTareGrams: Number(e.target.value) } }))} /></label>
        <label className={label}>Maximum products per parcel<input className={input} type="number" min="1" value={draft.packaging.capacityMaxItems} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, capacityMaxItems: Number(e.target.value) } }))} /></label>
        <label className={label}>Orders above capacity<select className={input} value={draft.packaging.overCapacityHandling} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, overCapacityHandling: e.target.value as DeliveryConfig["packaging"]["overCapacityHandling"] } }))}><option value="unavailable_quote">Hold quote for packing assessment</option><option value="multiple_parcels">Plan multiple parcels</option></select></label>
      </div>
      <div className="admin-delivery-subsection"><div><strong>Per-SKU gross packed weights</strong><p>Enter measured values only when verified. Estimates remain labelled and are not a carrier quote.</p></div><button type="button" onClick={() => update(current => ({ ...current, packaging: { ...current.packaging, productWeights: [...current.packaging.productWeights, { productSlug: "", grams: 0, status: "estimated" }] } }))}>Add SKU weight</button></div>
      {productWeights.map((entry, index) => <div className="admin-delivery-weight" key={`${entry.productSlug}-${index}`}><input className={input} value={entry.productSlug} placeholder="Product slug" aria-label={`Weight ${index + 1} product slug`} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, productWeights: current.packaging.productWeights.map((value, i) => i === index ? { ...value, productSlug: e.target.value } : value) } }))} /><input className={input} type="number" min="0" value={entry.grams} aria-label={`Weight ${index + 1} grams`} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, productWeights: current.packaging.productWeights.map((value, i) => i === index ? { ...value, grams: Number(e.target.value) } : value) } }))} /><select className={input} value={entry.status} aria-label={`Weight ${index + 1} status`} onChange={e => update(current => ({ ...current, packaging: { ...current.packaging, productWeights: current.packaging.productWeights.map((value, i) => i === index ? { ...value, status: e.target.value as "measured" | "estimated" } : value) } }))}><option value="estimated">Estimated</option><option value="measured">Measured</option></select><button type="button" onClick={() => update(current => ({ ...current, packaging: { ...current.packaging, productWeights: current.packaging.productWeights.filter((_, i) => i !== index) } }))}>Remove</button></div>)}
    </fieldset>

    <fieldset className="admin-delivery-card"><legend><PackageCheck size={17} /> Delivery & Support</legend>
      <div className="admin-delivery-grid">
        <label className={label}>Dispatch within (business days)<input className={input} type="number" min="0" max="10" value={draft.support.dispatchBusinessDays} onChange={e => update(current => ({ ...current, support: { ...current.support, dispatchBusinessDays: Number(e.target.value) } }))} /></label>
        <label className={label}>Dispatch postcode<input className={input} inputMode="numeric" maxLength={4} value={draft.support.dispatchPostcode} onChange={e => update(current => ({ ...current, support: { ...current.support, dispatchPostcode: e.target.value } }))} /></label>
        <label className={label}>Domestic carrier estimate<textarea className={input} rows={2} value={draft.support.domesticTransitEstimate} onChange={e => update(current => ({ ...current, support: { ...current.support, domesticTransitEstimate: e.target.value } }))} /></label>
        <label className={label}>International carrier estimate<textarea className={input} rows={2} value={draft.support.internationalTransitEstimate} onChange={e => update(current => ({ ...current, support: { ...current.support, internationalTransitEstimate: e.target.value } }))} /></label>
        <label className={label}>Support email<input className={input} type="email" value={draft.support.supportEmail} onChange={e => update(current => ({ ...current, support: { ...current.support, supportEmail: e.target.value } }))} /></label>
        <label className={label}>Support reply target (business days)<input className={input} type="number" min="1" max="5" value={draft.support.supportResponseBusinessDays} onChange={e => update(current => ({ ...current, support: { ...current.support, supportResponseBusinessDays: Number(e.target.value) } }))} /></label>
        <label className={label}>Support business days<input className={input} value={draft.support.supportBusinessDaysLabel} onChange={e => update(current => ({ ...current, support: { ...current.support, supportBusinessDaysLabel: e.target.value } }))} /></label>
        <label className={label}>Carrier/account label<input className={input} value={draft.support.carrierLabel} onChange={e => update(current => ({ ...current, support: { ...current.support, carrierLabel: e.target.value } }))} /></label>
      </div>
      <div className="admin-delivery-provider"><AlertTriangle size={16} /><div><strong>Express rate connection</strong><p>No verified carrier quote integration is configured in this project. Keep Express unavailable until a secure provider configuration has been completed and tested.</p></div><span>Unavailable</span></div>
      <label className={`${label} mt-4`}>Operations note about Express configuration<textarea className={input} rows={2} value={draft.support.expressUnavailableMessage} onChange={e => update(current => ({ ...current, support: { ...current.support, expressUnavailableMessage: e.target.value, expressStatus: "unconfigured" } }))} /></label>
    </fieldset>

    <fieldset className="admin-delivery-card"><legend><Gift size={17} /> Complimentary Gift</legend>
      <p className="admin-delivery-hint">Eligibility is checked against discounted merchandise only, excluding shipping. Checkout adds or removes the gift server-side, including Buy It Now.</p>
      <div className="admin-delivery-grid">
        <label className="admin-delivery-check"><input type="checkbox" checked={draft.gift.enabled} onChange={e => update(current => ({ ...current, gift: { ...current.gift, enabled: e.target.checked } }))} /> Offer this gift</label>
        <label className={label}>Gift product slug<input className={input} value={draft.gift.productSlug} onChange={e => update(current => ({ ...current, gift: { ...current.gift, productSlug: e.target.value } }))} /></label>
        <label className={label}>Customer-facing name<input className={input} value={draft.gift.displayName} onChange={e => update(current => ({ ...current, gift: { ...current.gift, displayName: e.target.value } }))} /></label>
        <label className={label}>Size label<input className={input} value={draft.gift.sizeLabel} onChange={e => update(current => ({ ...current, gift: { ...current.gift, sizeLabel: e.target.value } }))} /></label>
        <label className={label}>Eligibility threshold (A$)<input className={input} inputMode="decimal" value={moneyFromCents(draft.gift.thresholdCents)} onChange={e => update(current => ({ ...current, gift: { ...current.gift, thresholdCents: centsFromMoney(e.target.value) } }))} /></label>
        <label className={label}>Gift packed weight (g)<input className={input} type="number" min="0" value={draft.gift.packedWeightGrams} onChange={e => update(current => ({ ...current, gift: { ...current.gift, packedWeightGrams: Number(e.target.value) } }))} /></label>
        <label className={label}>Weight status<select className={input} value={draft.gift.weightStatus} onChange={e => update(current => ({ ...current, gift: { ...current.gift, weightStatus: e.target.value as DeliveryConfig["gift"]["weightStatus"] } }))}><option value="not_supplied">Not supplied</option><option value="estimated">Estimated</option><option value="measured">Measured</option></select></label>
        <label className={label}>Stock handling<select className={input} value={draft.gift.stockHandling} onChange={e => update(current => ({ ...current, gift: { ...current.gift, stockHandling: e.target.value as DeliveryConfig["gift"]["stockHandling"] } }))}><option value="not_tracked">Not tracked</option><option value="require_catalogue_stock">Require catalogue stock</option></select></label>
      </div>
    </fieldset>

    <aside className="admin-delivery-links"><CheckCircle2 size={17} /><div><strong>Product-specific information stays in the product tools.</strong><p>Edit final INCI, use guidance, suitability, duration, galleries, captions and evidence disclosures in the existing editor. Published content replaces only its matching product slots.</p></div><Link href="/admin/products">Product editor <ExternalLink size={13} /></Link><Link href="/admin/content">Content workspace <ExternalLink size={13} /></Link></aside>
  </section>;
}

const countryName = (code: string) => COUNTRY_OPTIONS.find(c => c.code === code)?.label ?? code;

/** Permanent exclusions and temporary carrier restrictions; saved with the rest of the delivery settings. */
function DestinationControls({ draft, update }: { draft: DeliveryConfig; update: (change: (previous: DeliveryConfig) => DeliveryConfig) => void }) {
  const restrictions: CarrierRestriction[] = draft.shipping.carrierRestrictions ?? [];
  const setRestrictions = (next: CarrierRestriction[]) => update(c => ({ ...c, shipping: { ...c.shipping, carrierRestrictions: next } }));
  const missingProposals = PROPOSED_CARRIER_RESTRICTIONS.filter(p => !restrictions.some(r => r.country === p.country && r.carrier === p.carrier));
  return (
    <div className="admin-delivery-grid" data-destination-controls>
      <label className={label}>
        Excluded destinations (ISO codes, comma separated)
        <input
          className={input}
          value={draft.shipping.excludedCountries.join(", ")}
          onChange={e => update(c => ({ ...c, shipping: { ...c.shipping, excludedCountries: e.target.value.split(",").map(x => x.trim().toUpperCase()).filter(Boolean) } }))}
        />
        <span className="font-normal text-[11px] text-gray-600">Destinations outside the Australia Post Standard Parcel coverage list ({STANDARD_PARCEL_DESTINATION_CODES.size} destinations plus Australia) are always refused.</span>
      </label>
      <div className="grid gap-2 text-xs">
        <p className="font-medium text-[#374151]">Temporary carrier restrictions</p>
        {restrictions.length === 0 && <p className="text-gray-600">None recorded.</p>}
        {restrictions.map((r, i) => (
          <div key={`${r.country}-${r.carrier}-${i}`} className="border border-[#2D2C2C]/10 p-2 grid gap-1" data-carrier-restriction={r.country}>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={r.active} onChange={e => setRestrictions(restrictions.map((x, j) => (j === i ? { ...x, active: e.target.checked } : x)))} />
              <strong>{countryName(r.country)} ({r.country})</strong> · {r.carrier} · {r.active ? "Active: checkout refuses this destination" : "Recorded, not active"}
            </label>
            <span>{r.reason}</span>
            <span>Source: <a className="underline" href={r.sourceUrl} target="_blank" rel="noopener noreferrer">{r.sourceUrl}</a> · Verified {r.verifiedOn}</span>
            <label className={label}>Verified on (YYYY-MM-DD)<input className={input} value={r.verifiedOn} onChange={e => setRestrictions(restrictions.map((x, j) => (j === i ? { ...x, verifiedOn: e.target.value } : x)))} /></label>
            <button type="button" className="underline justify-self-start" onClick={() => setRestrictions(restrictions.filter((_, j) => j !== i))}>Remove record</button>
          </div>
        ))}
        {missingProposals.map(p => (
          <button key={p.country} type="button" className="underline justify-self-start" onClick={() => setRestrictions([...restrictions, { ...p, active: false }])}>
            Add prepared record: {countryName(p.country)} ({p.carrier}, inactive)
          </button>
        ))}
        <p className="text-[11px] text-gray-600">Records are saved with “Publish delivery settings”. Only active records change checkout.</p>
      </div>
    </div>
  );
}
