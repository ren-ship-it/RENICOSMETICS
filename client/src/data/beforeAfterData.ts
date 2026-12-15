/**
 * Before/After image data for each product.
 * Captions distinguish visual context from evidence for a finished cosmetic product.
 */

export interface BeforeAfterEntry {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  /** Transparent visual-evidence context */
  clinicalClaim: string;
  /** e.g. "28 days" */
  timeframe: string;
  /** Skin zone shown in the image */
  zone: string;
}

export const BEFORE_AFTER_DATA: Record<string, BeforeAfterEntry> = {
  "neurovectrix-core": {
    beforeSrc:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/neurovectrix-before-v2-FnkTqjh5vupd2zPnS5mGzW.png",
    afterSrc:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/neurovectrix-after-v2-CtQdCj7VUxrFXiowf6ghyW.png",
    beforeAlt: "Forehead expression-line image, before reference",
    afterAlt: "Forehead expression-line image, after reference",
    clinicalClaim:
      "This image pair is visual context only. Any ingredient-study information should be read separately and does not demonstrate an outcome for this finished cosmetic product. Individual cosmetic response varies.",
    timeframe: "Visual context",
    zone: "Forehead",
  },
  "receptorlift": {
    beforeSrc: "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/ba-rl-jawline-before-v3-BfhfWBcPTghtnnaxk6uL5n.webp",
    afterSrc: "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/ba-rl-jawline-after-v3-J4imPeK69s9xgPAc3G8zNS.webp",
    beforeAlt: "Cheek image, before reference",
    afterAlt: "Cheek image, after reference",
    clinicalClaim:
      "This image pair is visual context only. Any ingredient-study information should be read separately and does not demonstrate an outcome for this finished cosmetic product. Individual cosmetic response varies.",
    timeframe: "Visual context",
    zone: "Cheek",
  },
  "stressdefense": {
    beforeSrc:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/stressdefense-before-287hqeLRL2fC28qAZk4G6c.png",
    afterSrc:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/stressdefense-after-dZEAcJBzAAfweT6gtZnpLv.png",
    beforeAlt: "Under-eye image, before reference",
    afterAlt: "Under-eye image, after reference",
    clinicalClaim:
      "This image pair is visual context only. Any ingredient-study information should be read separately and does not demonstrate an outcome for this finished cosmetic product. Individual cosmetic response varies.",
    timeframe: "Visual context",
    zone: "Under-eye",
  },
  "dermashield": {
    beforeSrc: "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/ba-ds-redness-before-v3-QtFTKfAbTJmDdxFyHp8Ta3.webp",
    afterSrc: "https://d2xsxph8kpxj0f.cloudfront.net/310519663375502795/fiWabj6oJEMnYrutYEZXeW/ba-ds-redness-after-v3-ea4iDojALdgJZfY6GcL4zd.webp",
    beforeAlt: "Cheek image, before reference",
    afterAlt: "Cheek image, after reference",
    clinicalClaim:
      "This image pair is visual context only. Any ingredient-study information should be read separately and does not demonstrate an outcome for this finished cosmetic product. Individual cosmetic response varies.",
    timeframe: "Visual context",
    zone: "Cheek",
  },
};
