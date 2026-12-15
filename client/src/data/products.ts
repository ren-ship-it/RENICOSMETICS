import { getProductMedia } from "./productMedia";

export interface Active {
  name: string;
  mechanism: string;
  isHero?: boolean;
}

export interface ProductSpec {
  ph?: string;
  skinTypes: string[];
  doesNotContain: string[];
  countryOfOrigin: string;
  shelfLife: string;
  aicisCompliant: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  pathway: string;
  format: string;
  size: string;
  price: string;
  priceNum: number;
  phase: 1 | 2;
  available: boolean;
  image: string;
  hoverImage?: string;
  video?: string;
  heroActives: Active[];
  howToUse: string;
  fullInci: string;
  description: string;
  badge?: string;
  routineContext: string;
  resultsTimeline: string;
  clinicalCitation: string;
  nextProductSlug?: string;
  nextProductLabel?: string;
  specs: ProductSpec;
}

export const PRODUCTS: Product[] = [
  {
    id: "neurovectrix-core",
    slug: "neurovectrix-core",
    name: "NEUROVÉCTRIX™ Core",
    tagline: "Expression-Line Appearance Serum",
    pathway: "Expression-line appearance",
    format: getProductMedia("neurovectrix-core")!.format,
    size: getProductMedia("neurovectrix-core")!.size,
    price: "$295.00 AUD",
    priceNum: 295,
    phase: 1,
    available: true,
    image: getProductMedia("neurovectrix-core")!.image,
    badge: "Hero Product",
    description:
      "A precision serum for expression-line areas. NEUROVÉCTRIX™ Core is designed as the first step in a consistent AM and PM cosmetic routine.",
    heroActives: [
      { name: "Expression-Line Appearance Complex", mechanism: "A cosmetic-focused complex for the appearance of expression lines.", isHero: true },
      { name: "Hydration Support Matrix", mechanism: "Provides moisture for a smoother-looking finish.", isHero: true },
      { name: "Comforting Base", mechanism: "Supports a lightweight, comfortable topical application." },
    ],
    routineContext: "Layer 1 of the Reni AM and PM routine. Apply first on clean, dry skin before the next product step.",
    resultsTimeline: "Cosmetic response varies. Use consistently as directed and reassess how the product feels and looks within your routine.",
    clinicalCitation: "Ingredient-study information is supplied on the product page as context and is not presented as finished-product clinical evidence.",
    nextProductSlug: "receptorlift",
    nextProductLabel: "RECEPTORLIFT™ — Layer 2",
    howToUse:
      "Apply to clean, dry skin, focusing on expression-line areas such as the forehead, crow's feet and nasolabial folds. Smooth in gently, allow the formula to absorb, then apply RECEPTORLIFT™. Use AM and PM. Avoid the eye contour.",
    fullInci:
      "Available on request. Formulated in Australia to AICIS standards.",
    specs: {
      skinTypes: ["Normal", "Dry", "Combination", "Oily", "Sensitive"],
      doesNotContain: ["Fragrance", "Essential oils", "Parabens", "Sulphates", "Mineral oil", "Silicones"],
      countryOfOrigin: "Australia",
      shelfLife: "24 months unopened. Use within 6 months of opening.",
      aicisCompliant: true,
    },
  },
  {
    id: "receptorlift",
    slug: "receptorlift",
    name: "RECEPTORLIFT™",
    tagline: "Firmness Appearance Serum",
    pathway: "Firmness appearance",
    format: getProductMedia("receptorlift")!.format,
    size: getProductMedia("receptorlift")!.size,
    price: "$320.00 AUD",
    priceNum: 320,
    phase: 1,
    available: true,
    image: getProductMedia("receptorlift")!.image,
    description:
      "A daily serum for customers seeking a firmer-looking, more supported appearance. RECEPTORLIFT™ is designed to layer after NEUROVÉCTRIX™ Core in the Reni AM and PM ritual.",
    heroActives: [
      { name: "Firmness Appearance Complex", mechanism: "A cosmetic-focused complex for a firmer-looking, more supported appearance.", isHero: true },
      { name: "Hydration Support Matrix", mechanism: "Supports soft, conditioned-looking skin.", isHero: true },
      { name: "Comforting Serum Base", mechanism: "Designed for an easy layer within the AM and PM ritual." },
    ],
    routineContext: "Layer 2 of the Reni AM and PM ritual. Apply after NEUROVÉCTRIX™ Core, before DERMASHIELD™.",
    resultsTimeline: "Cosmetic response varies. Use consistently as directed and reassess how the product feels and looks within your routine.",
    clinicalCitation: "Ingredient-study information is supplied on the product page as context and is not presented as finished-product clinical evidence.",
    nextProductSlug: "dermashield",
    nextProductLabel: "DERMASHIELD™ — Layer 3",
    howToUse:
      "Apply to the face and neck after NEUROVÉCTRIX™ Core. Warm between fingertips and press gently into skin using upward strokes. Allow the formula to absorb before the next step. Use AM and PM.",
    fullInci:
      "Available on request. Formulated in Australia to AICIS standards.",
    specs: {
      skinTypes: ["Normal", "Dry", "Combination", "Mature"],
      doesNotContain: ["Fragrance", "Essential oils", "Parabens", "Sulphates", "Mineral oil"],
      countryOfOrigin: "Australia",
      shelfLife: "24 months unopened. Use within 6 months of opening.",
      aicisCompliant: true,
    },
  },
  {
    id: "stressdefense",
    slug: "stressdefense",
    name: "STRESSDEFENSE™",
    tagline: "Evening Cosmetic Serum",
    pathway: "Evening skincare",
    format: getProductMedia("stressdefense")!.format,
    size: getProductMedia("stressdefense")!.size,
    price: "$310.00 AUD",
    priceNum: 310,
    phase: 1,
    available: true,
    image: getProductMedia("stressdefense")!.image,
    description:
      "An evening serum for tired-looking skin. STRESSDEFENSE™ is a PM cosmetic step designed to support a rested-looking complexion within the Reni ritual.",
    heroActives: [
      { name: "Overnight Complex", mechanism: "A PM cosmetic complex for a rested-looking complexion.", isHero: true },
      { name: "Moisture Support", mechanism: "Helps maintain a comfortable, hydrated feel.", isHero: true },
      { name: "Evening Serum Base", mechanism: "Designed to layer comfortably as part of the PM ritual." },
    ],
    routineContext: "Layer 2 of the Reni PM ritual only. Apply after NEUROVÉCTRIX™ Core, before DERMASHIELD™. Not used in the AM routine.",
    resultsTimeline: "Cosmetic response varies. Use consistently as directed and reassess how the product feels and looks within your routine.",
    clinicalCitation: "Ingredient-study information is supplied on the product page as context and is not presented as finished-product clinical evidence.",
    nextProductSlug: "dermashield",
    nextProductLabel: "DERMASHIELD™ — Layer 3",
    howToUse:
      "Apply to clean, dry skin in the PM routine after NEUROVÉCTRIX™ Core. Press gently into the face and neck, then allow the formula to absorb before applying DERMASHIELD™. PM use only.",
    fullInci:
      "Available on request. Formulated in Australia to AICIS standards.",
    specs: {
      skinTypes: ["Normal", "Dry", "Combination", "Sensitive", "Mature"],
      doesNotContain: ["Fragrance", "Essential oils", "Parabens", "Sulphates", "Mineral oil"],
      countryOfOrigin: "Australia",
      shelfLife: "24 months unopened. Use within 6 months of opening.",
      aicisCompliant: true,
    },
  },
  {
    id: "dermashield",
    slug: "dermashield",
    name: "DERMASHIELD™",
    tagline: "Moisturising Cream",
    pathway: "Moisturising support",
    format: getProductMedia("dermashield")!.format,
    size: getProductMedia("dermashield")!.size,
    price: "$265.00 AUD",
    priceNum: 265,
    phase: 1,
    available: true,
    image: getProductMedia("dermashield")!.image,
    description:
      "A moisturising final step for dry-feeling or depleted-looking skin. DERMASHIELD™ is designed to support the appearance of comfortable, well-conditioned skin in the AM and PM ritual.",
    heroActives: [
      { name: "Comfort Complex", mechanism: "A cosmetic moisturising complex for dry-feeling skin.", isHero: true },
      { name: "Barrier Care Base", mechanism: "Supports the appearance of conditioned skin.", isHero: true },
      { name: "Moisture Matrix", mechanism: "Helps reduce the feeling of dryness." },
    ],
    routineContext: "Layer 3 of the Reni AM and PM routine. Apply as the final moisturising step. In the AM, follow with SPF.",
    resultsTimeline: "Cosmetic response varies. Use consistently as directed and reassess how the product feels and looks within your routine.",
    clinicalCitation: "Ingredient-study information is supplied on the product page as context and is not presented as finished-product clinical evidence.",
    nextProductSlug: undefined,
    nextProductLabel: undefined,
    howToUse:
      "Apply as the final moisturising step in AM and PM routines. Press gently into the face and neck. In the AM, follow with SPF.",
    fullInci:
      "Available on request. Formulated in Australia to AICIS standards.",
    specs: {
      skinTypes: ["Dry-feeling skin"],
      doesNotContain: ["Fragrance", "Essential oils", "Parabens", "Sulphates", "Mineral oil"],
      countryOfOrigin: "Australia",
      shelfLife: "24 months unopened. Use within 6 months of opening.",
      aicisCompliant: true,
    },
  },
  {
    id: "neurovectrix-eye",
    slug: "neurovectrix-eye",
    name: "NEUROVÉCTRIX™ Eye-Lift",
    tagline: "Periocular Neuromodulation Concentrate",
    pathway: "Periocular neuromodulation",
    format: getProductMedia("neurovectrix-eye")!.format,
    size: getProductMedia("neurovectrix-eye")!.size,
    price: "$245.00 AUD",
    priceNum: 245,
    phase: 2,
    available: false,
    image: getProductMedia("neurovectrix-eye")!.image,
    badge: "Phase 2",
    description:
      "An eye-area cosmetic serum currently unavailable while its matching product portrait is prepared. Full product information will be confirmed before release.",
    heroActives: [
      { name: "Eyelid Lifting Complex", mechanism: "Targets the upper eyelid musculature to produce a measurable lifting of the eyelid aperture — reducing the appearance of hooded or heavy lids without injection", isHero: true },
      { name: "Periocular Repair Complex", mechanism: "Reduces crow's feet, dark circles, and periorbital discolouration through targeted peptide activity", isHero: true },
      { name: "Puffiness Reduction Factor", mechanism: "Reduces periorbital fluid accumulation and puffiness through targeted tetrapeptide activity" },
    ],
    routineContext: "Applied after NEUROVÉCTRIX™ Core in both AM and PM routines. Replaces Core for the periocular area — do not apply Core directly to the eye contour.",
    resultsTimeline: "Visible eyelid lifting in 28 days. Measurable reduction in periorbital puffiness within 2 weeks.",
    clinicalCitation: "Independent clinical studies, n=20 subjects, 28-day application. Eyelid area measured by validated imaging technology.",
    nextProductSlug: "receptorlift",
    nextProductLabel: "RECEPTORLIFT™ — Layer 2",
    howToUse:
      "Use guidance will be confirmed before this unavailable product is released.",
    fullInci:
      "Available on request. Formulated in Australia to AICIS standards.",
    specs: {
      skinTypes: ["All skin types", "Sensitive", "Mature"],
      doesNotContain: ["Fragrance", "Essential oils", "Parabens", "Sulphates", "Mineral oil"],
      countryOfOrigin: "Australia",
      shelfLife: "24 months unopened. Use within 6 months of opening.",
      aicisCompliant: true,
    },
  },
  {
    id: "lipovectrix",
    slug: "lipovectrix",
    name: "LIPOVÉCTRIX™",
    tagline: "Contour & Jawline Concentrate",
    pathway: "Adipose modulation / contouring",
    format: getProductMedia("lipovectrix")!.format,
    size: getProductMedia("lipovectrix")!.size,
    price: "$350.00 AUD",
    priceNum: 350,
    phase: 2,
    available: false,
    image: getProductMedia("lipovectrix")!.image,
    badge: "Phase 2",
    description:
      "A lower-face cosmetic serum currently unavailable while its matching product portrait is prepared. Full product information will be confirmed before release.",
    heroActives: [
      { name: "Adipose Modulation Complex", mechanism: "Inhibits the biological pathway that drives fat accumulation in the lower face, reducing adipogenesis and limiting ECM disorganisation", isHero: true },
      { name: "Neck Tensioning Factor", mechanism: "Increases the structural proteins responsible for skin tension in the neck, producing a measurable reduction in sagging within 28 days", isHero: true },
      { name: "Contour Remodelling Support", mechanism: "Remodels face contour and activates longevity proteins for sustained structural improvement" },
      { name: "Anti-Inflammatory Botanical", mechanism: "Reduces inflammation in the lower face and supports a more defined appearance" },
    ],
    routineContext: "Applied to the jawline, jowl area, and neck after your serum step, before DERMASHIELD™. PM use recommended for optimal results.",
    resultsTimeline: "Measurable reduction in neck sagging in 28 days. Full contouring effect builds over 8 to 12 weeks of consistent use.",
    clinicalCitation: "Independent clinical study, n=20 subjects, 56-day PM application. Neck skin laxity measured by validated cutometry.",
    nextProductSlug: "dermashield",
    nextProductLabel: "DERMASHIELD™ — Final Layer",
    howToUse:
      "Use guidance will be confirmed before this unavailable product is released.",
    fullInci:
      "Available on request. Formulated in Australia to AICIS standards.",
    specs: {
      skinTypes: ["Normal", "Combination", "Mature", "Loss of definition"],
      doesNotContain: ["Fragrance", "Essential oils", "Parabens", "Sulphates"],
      countryOfOrigin: "Australia",
      shelfLife: "24 months unopened. Use within 6 months of opening.",
      aicisCompliant: true,
    },
  },
];

export const PHASE1_PRODUCTS = PRODUCTS.filter(p => p.phase === 1);
export const ALL_PRODUCTS = PRODUCTS;
