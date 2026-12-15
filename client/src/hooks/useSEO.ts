import { useEffect } from "react";
import { ASSETS } from "@/data/assets";

interface ProductSchema {
  type: "product";
  name: string;
  description: string;
  price: string;
  currency?: string;
  availability?: "InStock" | "OutOfStock";
  sku?: string;
  brand?: string;
  image?: string;
  ratingValue?: number;
  reviewCount?: number;
}

interface ArticleSchema {
  type: "article";
  headline: string;
  description: string;
  datePublished?: string;
  dateModified?: string;
  author?: string;
  image?: string;
}

interface FAQSchema {
  type: "faq";
  questions: Array<{ question: string; answer: string }>;
}

interface HowToSchema {
  type: "howto";
  name: string;
  description: string;
  steps: Array<{ name: string; text: string }>;
  totalTime?: string; // ISO 8601 duration e.g. "PT2M"
}

type StructuredData = ProductSchema | ArticleSchema | FAQSchema | HowToSchema;

interface BreadcrumbItem {
  name: string;
  url: string;
}

interface SEOProps {
  title: string;
  description: string;
  image?: string;
  url?: string;
  type?: "website" | "product" | "article";
  structuredData?: StructuredData;
  /** Additional structured data blocks injected alongside the primary one */
  additionalStructuredData?: StructuredData[];
  noindex?: boolean;
  breadcrumbs?: BreadcrumbItem[];
  keywords?: string;
}

const BRAND = "Reni Cosmetics";
const DEFAULT_IMAGE = ASSETS.seoDefault;
const BASE_URL = "https://renicosmetics.com";

function absoluteMetadataUrl(value: string): string {
  return new URL(value, BASE_URL).toString();
}

function setMeta(name: string, content: string, property = false) {
  const attr = property ? "property" : "name";
  let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(url: string) {
  let el = document.querySelector("link[rel='canonical']") as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", url);
}

function setStructuredData(data: object, id = "reni-structured-data") {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement("script");
    el.setAttribute("type", "application/ld+json");
    el.setAttribute("id", id);
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

function removeStructuredData(id = "reni-structured-data") {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function buildStructuredData(sd: StructuredData): object {
  if (sd.type === "product") {
    return {
      "@context": "https://schema.org",
      "@type": "Product",
      name: sd.name,
      description: sd.description,
      brand: {
        "@type": "Brand",
        name: sd.brand ?? BRAND,
      },
      image: absoluteMetadataUrl(sd.image ?? DEFAULT_IMAGE),
      sku: sd.sku,
      offers: {
        "@type": "Offer",
        priceCurrency: sd.currency ?? "AUD",
        price: sd.price,
        // Omitted (not defaulted) when availability has not been confirmed.
        ...(sd.availability ? { availability: `https://schema.org/${sd.availability}` } : {}),
        seller: {
          "@type": "Organization",
          name: BRAND,
        },
        url: sd.sku ? `${BASE_URL}/products/${sd.sku}` : `${BASE_URL}/shop`,
      },
      ...(sd.ratingValue && sd.reviewCount && sd.reviewCount > 0 ? {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: sd.ratingValue.toFixed(1),
          reviewCount: sd.reviewCount,
          bestRating: "5",
          worstRating: "1",
        },
      } : {}),
    };
  }

  if (sd.type === "article") {
    return {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: sd.headline,
      description: sd.description,
      image: absoluteMetadataUrl(sd.image ?? DEFAULT_IMAGE),
      // Ensure ISO 8601 date format (YYYY-MM-DD) required by Google Rich Results
      datePublished: sd.datePublished ? new Date(sd.datePublished).toISOString().slice(0, 10) : undefined,
      dateModified: sd.dateModified
        ? new Date(sd.dateModified).toISOString().slice(0, 10)
        : (sd.datePublished ? new Date(sd.datePublished).toISOString().slice(0, 10) : undefined),
      author: {
        "@type": "Person",
        name: sd.author ?? "Reni Cosmetics Editorial",
      },
      publisher: {
        "@type": "Organization",
        name: BRAND,
        logo: {
          "@type": "ImageObject",
          url: absoluteMetadataUrl(ASSETS.logoFullDark),
        },
      },
    };
  }

  if (sd.type === "faq") {
    return {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: sd.questions.map(q => ({
        "@type": "Question",
        name: q.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: q.answer,
        },
      })),
    };
  }

  if (sd.type === "howto") {
    return {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: sd.name,
      description: sd.description,
      ...(sd.totalTime ? { totalTime: sd.totalTime } : {}),
      step: sd.steps.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.name,
        text: s.text,
      })),
    };
  }

  return {};
}

export function useSEO({ title, description, image, url, type = "website", structuredData, additionalStructuredData, noindex, breadcrumbs, keywords }: SEOProps) {
  useEffect(() => {
    const fullTitle = `${title} | ${BRAND}`;
    document.title = fullTitle;

    const canonicalUrl = url ? `${BASE_URL}${url}` : BASE_URL;
    const metadataImage = absoluteMetadataUrl(image ?? DEFAULT_IMAGE);

    setMeta("description", description);
    setMeta("robots", noindex ? "noindex,nofollow" : "index,follow");
    setMeta("og:title", fullTitle, true);
    setMeta("og:description", description, true);
    setMeta("og:image", metadataImage, true);
    setMeta("og:url", canonicalUrl, true);
    setMeta("og:type", type, true);
    setMeta("og:site_name", BRAND, true);
    setMeta("og:locale", "en_AU", true);
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", fullTitle);
    setMeta("twitter:description", description);
    setMeta("twitter:image", metadataImage);

    // Canonical tag
    setCanonical(canonicalUrl);

    // Keywords meta — prefer prop, fall back to window global
    const kw = keywords ?? (typeof (window as any).__seoKeywords === 'string' ? (window as any).__seoKeywords : null);
    if (kw) setMeta("keywords", kw);

    // Breadcrumb schema
    if (breadcrumbs && breadcrumbs.length > 0) {
      setStructuredData({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((item, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: item.name,
          item: `${BASE_URL}${item.url}`,
        })),
      }, "reni-breadcrumb-schema");
    }

    // Organization schema - always present
    setStructuredData({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: BRAND,
      url: BASE_URL,
      logo: absoluteMetadataUrl(ASSETS.logoFullDark),
      contactPoint: {
        "@type": "ContactPoint",
        email: "hello@renicosmetics.com",
        contactType: "customer service",
        areaServed: "AU",
        availableLanguage: "English",
      },
      sameAs: [
        "https://instagram.com/renicosmetics",
        "https://facebook.com/renicosmetics",
        "https://tiktok.com/@renicosmetics",
      ],
    }, "reni-org-schema");

    // LocalBusiness schema - helps Google Maps and local search
    setStructuredData({
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": `${BASE_URL}/#business`,
      name: BRAND,
      url: BASE_URL,
      email: "hello@renicosmetics.com",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Epping",
        addressRegion: "VIC",
        addressCountry: "AU",
      },
      priceRange: "$$$",
      currenciesAccepted: "AUD",
      paymentAccepted: "Credit Card, Debit Card",
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          opens: "09:00",
          closes: "18:00",
        },
      ],
    }, "reni-localbusiness-schema");

    // Page-specific structured data
    if (structuredData) {
      setStructuredData(buildStructuredData(structuredData), "reni-structured-data");
    } else {
      removeStructuredData("reni-structured-data");
    }

    // Additional structured data blocks (FAQPage, HowTo, etc.)
    const additionalIds: string[] = [];
    if (additionalStructuredData && additionalStructuredData.length > 0) {
      additionalStructuredData.forEach((sd, i) => {
        const id = `reni-structured-data-extra-${i}`;
        additionalIds.push(id);
        setStructuredData(buildStructuredData(sd), id);
      });
    }
    // Clean up any extra blocks from a previous render with more items
    for (let i = additionalIds.length; i < 10; i++) {
      removeStructuredData(`reni-structured-data-extra-${i}`);
    }

    return () => {
      removeStructuredData("reni-structured-data");
      removeStructuredData("reni-breadcrumb-schema");
      for (let i = 0; i < 10; i++) {
        removeStructuredData(`reni-structured-data-extra-${i}`);
      }
    };
  }, [title, description, image, url, type, structuredData, additionalStructuredData, noindex, breadcrumbs, keywords]);
}
