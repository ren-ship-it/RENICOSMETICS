import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";

const AM_SLUGS = ["neurovectrix-core", "receptorlift", "dermashield"];
const PM_SLUGS = ["neurovectrix-core", "stressdefense", "dermashield"];

type ManagedHomeContent = {
  bodyHtml: string;
  sections: Array<{ id: string; bodyHtml: string; label: string | null; visible?: boolean; sortOrder?: number }>;
};

function ProtocolList({ slugs }: { slugs: string[] }) {
  const { bySlug } = useStorefrontProducts();
  const rows = slugs.map(slug => bySlug.get(slug)).filter((product): product is NonNullable<typeof product> => Boolean(product));

  return (
    <div className="atelier-routine-list">
      {rows.map((product, index) => (
        <Link key={product.slug} href={`/products/${product.slug}`} className="atelier-routine-step">
          <span>{String(index + 1).padStart(2, "0")}</span>
          <div>
            <strong>{product.name}</strong>
            <small>{product.format}</small>
          </div>
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

/**
 * Information architecture from the approved reference, written without
 * unsubstantiated outcome claims and linked to existing information pages.
 */
export default function AtelierHomeSections({ managedContent }: { managedContent?: ManagedHomeContent }) {
  const [timeOfDay, setTimeOfDay] = useState<"am" | "pm">("am");
  const { bySlug } = useStorefrontProducts();
  const core = bySlug.get("neurovectrix-core");
  const coreFacts = useMemo(() => core ? [
    ["Format", core.format],
    ["Size", core.size],
    ["Routine", "AM and PM"],
  ] : [], [core]);
  const managedSection = (id: string) => managedContent?.sections
    .filter(section => section.visible !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .find(section => section.id === id);
  const formulaSection = managedSection("formula-detail");
  const routineSection = managedSection("routine-note");
  const managedFormulaHtml = formulaSection ? formulaSection.bodyHtml : managedContent?.bodyHtml;
  const managedRoutineHtml = routineSection?.bodyHtml;
  const slotIsVisible = (id: string) => {
    const configured = managedContent?.sections.find(section => section.id === id);
    return configured?.visible !== false;
  };

  return (
    <>
      <section id="formula" className="atelier-formula-section" aria-labelledby="formula-heading">
        <div className="atelier-formula-copy">
          <p className="atelier-label">Inside the formula</p>
          <h2 id="formula-heading">Start with clarity.<br /><span className="atelier-serif">Then choose.</span></h2>
          <p>
            Each product page separates finished-product information from ingredient-study context, so you can review the details relevant to the formula you are considering.
          </p>
          <Link href="/science" className="atelier-outline-action">Read our approach <ArrowRight size={14} aria-hidden="true" /></Link>
          <span className="atelier-folio" aria-hidden="true">01</span>
        </div>

        {slotIsVisible("formula-detail") && <div className="atelier-formula-detail">
          <p className="atelier-label">Formula detail</p>
          <h2>{core?.name ?? "The collection"}</h2>
          {managedFormulaHtml !== undefined ? (
            <div className="atelier-managed-slot" dangerouslySetInnerHTML={{ __html: managedFormulaHtml }} />
          ) : (
            <p>Product pages state current ingredient-information availability, practical cosmetic use guidance, and clear routine context. Patch test a new cosmetic formula before full use.</p>
          )}
          {coreFacts.length > 0 && (
            <dl className="atelier-specs">
              {coreFacts.map(([term, description]) => <div key={term}><dt>{term}</dt><dd>{description}</dd></div>)}
            </dl>
          )}
          <div className="atelier-detail-links">
            <Link href={core ? `/products/${core.slug}` : "/shop"} className="atelier-text-link">View product detail <ArrowUpRight size={14} aria-hidden="true" /></Link>
            <Link href="/ingredients" className="atelier-text-link">Ingredient reference <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
          <details>
            <summary>How we present evidence</summary>
            <p>Ingredient-study information is not presented as finished-product evidence. Review product information and use guidance before adding a new step to your routine.</p>
          </details>
          <details>
            <summary>Why the packaging is consistent</summary>
            <p>The current collection uses white and clear airless pump packaging. Format and size are shown on each product page.</p>
          </details>
        </div>}
      </section>

      <section id="routine" className="atelier-section atelier-routine" aria-labelledby="routine-heading">
        <div className="container atelier-routine-grid">
          <div>
            <p className="atelier-label">The ritual</p>
            <h2 id="routine-heading">A routine with<br /><span className="atelier-serif">a clear order.</span></h2>
            <p className="atelier-routine-copy">Use the current Phase 1 collection as a simple guide. Individual product pages remain the authoritative source for directions and suitability information.</p>
            <Link href="/layering-guide" className="atelier-text-link">Read the layering guide <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
          <div>
            <div className="atelier-routine-tabs" role="group" aria-label="Routine time">
              <button type="button" aria-pressed={timeOfDay === "am"} onClick={() => setTimeOfDay("am")}>AM routine</button>
              <button type="button" aria-pressed={timeOfDay === "pm"} onClick={() => setTimeOfDay("pm")}>PM routine</button>
            </div>
            <ProtocolList slugs={timeOfDay === "am" ? AM_SLUGS : PM_SLUGS} />
            {slotIsVisible("routine-note") && (managedRoutineHtml !== undefined ? <div className="atelier-routine-note atelier-managed-slot" dangerouslySetInnerHTML={{ __html: managedRoutineHtml }} /> : <p className="atelier-routine-note">Use directions on each product page. In the morning, follow your routine with sunscreen as appropriate.</p>)}
          </div>
        </div>
      </section>
    </>
  );
}
