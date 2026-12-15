import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";

const FEATURED_SLUGS = ["neurovectrix-core", "receptorlift", "stressdefense"] as const;

const FALLBACK_FEATURES = {
  "neurovectrix-core": { label: "Core", index: "01" },
  receptorlift: { label: "Receptorlift", index: "02" },
  stressdefense: { label: "Stressdefense", index: "03" },
} as const;

type PublishedCampaign = {
  title: string;
  hero: {
    eyebrow: string | null;
    headline: string | null;
    supportingText: string | null;
    ctaLabel: string | null;
    ctaHref: string | null;
    imageUrl: string | null;
    alt: string | null;
  } | null;
};

/**
 * The campaign panel deliberately reads its image and commercial details from the
 * same normalised public catalogue used by product, cart and checkout surfaces.
 * It does not embed the supplied mockup media or duplicate product facts.
 */
export default function HeroSection({ campaign }: { campaign?: PublishedCampaign }) {
  const { bySlug, isLoading } = useStorefrontProducts();
  const [selectedSlug, setSelectedSlug] = useState<(typeof FEATURED_SLUGS)[number]>("neurovectrix-core");

  const selectedProduct = bySlug.get(selectedSlug);
  const featuredProducts = useMemo(
    () => FEATURED_SLUGS.map(slug => ({ slug, product: bySlug.get(slug), ...FALLBACK_FEATURES[slug] })),
    [bySlug],
  );

  const selectedLabel = FALLBACK_FEATURES[selectedSlug].label;
  const selectedIndex = FALLBACK_FEATURES[selectedSlug].index;
  const productHref = selectedProduct ? `/products/${selectedProduct.slug}` : "/shop";
  const campaignHero = campaign?.hero;
  const campaignTitle = campaignHero?.headline?.trim() || "A more considered kind of care.";
  const campaignDescription = campaignHero?.supportingText?.trim() || "Targeted cosmetic skincare, considered airless packaging and a clear place in your daily routine.";
  const campaignHref = campaignHero?.ctaHref?.trim() || productHref;
  const campaignLabel = campaignHero?.ctaLabel?.trim() || (selectedProduct ? `Explore ${selectedLabel}` : "Explore the collection");
  const image = campaignHero?.imageUrl || (selectedProduct ? selectedProduct.image : undefined);
  const imageAlt = campaignHero?.alt || selectedProduct?.name || "Reni Cosmetics";

  return (
    <section className="atelier-hero" data-testid="atelier-hero" aria-labelledby="atelier-hero-title">
      <div className="atelier-hero-copy" data-testid="atelier-hero-copy">
        <div className="atelier-kicker">
          <span>{campaignHero?.eyebrow?.trim() || "The serum edit"}</span>
          <span>{selectedIndex} / 03</span>
        </div>

        <h1 id="atelier-hero-title" className="atelier-hero-title">
          {campaignTitle === "A more considered kind of care." ? <>A more<br />considered<br /><span className="atelier-serif">kind of care.</span></> : campaignTitle}
        </h1>

        <p className="atelier-hero-description">
          {campaignDescription}
        </p>

        <Link href={campaignHref} className="atelier-primary-action" data-testid="atelier-hero-action">
          <span>{campaignLabel}</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>

        <div className="atelier-hero-tabs" role="group" aria-label="Featured serum">
          {featuredProducts.map(({ slug, product, label, index }) => (
            <button
              key={slug}
              type="button"
              aria-pressed={selectedSlug === slug}
              onClick={() => setSelectedSlug(slug)}
              disabled={!product && isLoading}
            >
              {index} / {label}
            </button>
          ))}
        </div>
      </div>

      <figure className="atelier-hero-product" data-testid="atelier-hero-product" aria-live="polite">
        <div className="atelier-hero-image-frame">
          {image ? (
            <img
              key={`${selectedProduct?.slug ?? "campaign"}-${campaignHero?.imageUrl ?? "product"}`}
              src={image}
              alt={imageAlt}
              className="atelier-hero-image"
              data-testid="atelier-hero-image"
              width={960}
              height={1200}
              loading="eager"
              decoding="async"
            />
          ) : (
            <div className="atelier-hero-image-skeleton" aria-label="Loading featured product" />
          )}
        </div>
        <figcaption className="atelier-hero-caption">
          <div>
            <strong>{selectedProduct?.name ?? "Reni Cosmetics"}</strong>
            <span>{selectedProduct ? `${selectedProduct.size} · ${selectedProduct.format.replace(/^\d+\s*mL\s*/i, "")}` : "Airless pump collection"}</span>
          </div>
          <span>{selectedProduct?.price ?? ""}</span>
        </figcaption>
      </figure>
    </section>
  );
}
