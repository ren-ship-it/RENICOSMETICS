/**
 * Existing public FAQ copy used when a product is first opened in Content Workspace.
 * The editor stores subsequent revisions separately; it never invents or seeds claims.
 */
export const PRODUCT_FAQ_BASELINES: Record<string, Array<{ question: string; answer: string }>> = {
  "neurovectrix-core": [
    { question: "How long does NEUROVÉCTRIX Core take to work?", answer: "Use the product consistently as directed and review the cosmetic appearance of your skin over time. Individual results vary. Supporting ingredient studies are not a finished-product clinical trial." },
    { question: "Is NEUROVÉCTRIX Core a medical treatment?", answer: "No. NEUROVÉCTRIX Core is a topical cosmetic product for the appearance of expression lines. It is applied to the skin's surface and is not a medical procedure or a substitute for individual medical advice." },
    { question: "Can I use NEUROVÉCTRIX Core with other serums?", answer: "Yes. Apply NEUROVÉCTRIX Core to clean skin first, allow it to absorb, then follow the stated routine order." },
    { question: "Is NEUROVÉCTRIX Core suitable for sensitive skin?", answer: "Review the ingredient information and patch test before first full application. If you have a known allergy, a diagnosed skin condition or a concern about suitability, seek individual advice before use." },
  ],
  receptorlift: [
    { question: "How long does RECEPTORLIFT take to show results?", answer: "Use the product consistently as directed and review the cosmetic appearance of your skin over time. Individual results vary." },
    { question: "What makes RECEPTORLIFT different from a standard firming serum?", answer: "RECEPTORLIFT is designed as Step 02 of the Reni AM and PM ritual, with use guidance that supports an easy layered routine." },
    { question: "Can RECEPTORLIFT be used with NEUROVÉCTRIX Core?", answer: "Yes. RECEPTORLIFT is Step 02 in the Reni Cosmetics protocol. Apply NEUROVÉCTRIX Core first, allow 60 seconds to absorb, then apply RECEPTORLIFT." },
    { question: "Is RECEPTORLIFT suitable for all skin types?", answer: "Review the ingredient information and patch test before first full application. If you have a known allergy, a diagnosed skin condition or a concern about suitability, seek individual advice before use." },
  ],
  stressdefense: [
    { question: "When should I use STRESSDEFENSE?", answer: "STRESSDEFENSE is formulated exclusively for PM use. Apply it after other PM serums, then follow with DERMASHIELD as the moisturising final step if it is part of your PM routine." },
    { question: "What is STRESSDEFENSE designed for?", answer: "STRESSDEFENSE is a PM cosmetic serum designed for a considered evening ritual and a rested-looking complexion. Supporting ingredient research is not presented as finished-product clinical evidence." },
    { question: "Can I use STRESSDEFENSE if I am pregnant or breastfeeding?", answer: "We recommend consulting your GP or dermatologist before using any active skincare formulation during pregnancy or breastfeeding." },
    { question: "How quickly does STRESSDEFENSE work?", answer: "Follow the stated PM use guidance and review the cosmetic appearance of your skin over time. Individual results vary." },
  ],
  dermashield: [
    { question: "Can I use DERMASHIELD after a laser or chemical peel?", answer: "We cannot confirm suitability after a procedure. Seek advice from the practitioner who performed it or another appropriate health professional before using a new cosmetic product." },
    { question: "How is DERMASHIELD different from a standard moisturiser?", answer: "DERMASHIELD is a moisturising final step within the Reni AM and PM ritual, designed for the appearance of comfortable, well-conditioned skin." },
    { question: "How quickly does DERMASHIELD work?", answer: "Follow the stated AM and PM use guidance and review the appearance and feel of skin over time. Individual results vary." },
    { question: "Is DERMASHIELD suitable for eczema or rosacea-prone skin?", answer: "DERMASHIELD is not presented as treatment for eczema, rosacea or another diagnosed skin condition. Seek individual advice before use if you have one." },
  ],
};
