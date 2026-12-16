/**
 * WriteReviewModal - luxury multi-step review submission for Reni Cosmetics.
 *
 * Step 1: Star rating + skin context (skin type, weeks used)
 * Step 2: Written review (name, location, title, body)
 * Step 3: Success confirmation
 *
 * Design language: obsidian/cream, Playfair Display headings, minimal borders,
 * generous whitespace, no card shadows - editorial luxury, not SaaS.
 */
import { useState, useEffect, useRef } from "react";
import { Star, X, ArrowRight, ArrowLeft, CheckCircle2, Loader2, Camera } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const OBSIDIAN = "#2D2C2C";
const CREAM = "#FAFAF7";
const GOLD = "#C9A96E";
const SAGE = "#6B7A3E";

const SKIN_TYPES = ["Normal", "Dry", "Oily", "Combination", "Sensitive", "Mature"];
const WEEKS_OPTIONS = [
  { value: 1, label: "Less than 1 week" },
  { value: 2, label: "1-2 weeks" },
  { value: 4, label: "2-4 weeks" },
  { value: 8, label: "1-2 months" },
  { value: 16, label: "2-4 months" },
  { value: 24, label: "4-6 months" },
  { value: 52, label: "6+ months" },
];

function StarSelector({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hovered, setHovered] = useState(0);
  const labels = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];
  const display = hovered || value;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map(i => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(i)}
            className="transition-transform hover:scale-110 focus:outline-none"
            aria-label={`${i} star${i > 1 ? "s" : ""}`}
          >
            <Star
              size={36}
              fill={i <= display ? GOLD : "transparent"}
              color={i <= display ? GOLD : "rgba(45,44,44,0.25)"}
              strokeWidth={1.5}
            />
          </button>
        ))}
      </div>
      <p className="text-sm font-medium tracking-wide" style={{ color: display ? GOLD : "rgba(45,44,44,0.55)", minHeight: "1.25rem" }}>
        {labels[display]}
      </p>
    </div>
  );
}

function ProgressDots({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-2 justify-center mb-8">
      {[1, 2].map(s => (
        <div
          key={s}
          className="rounded-full transition-all duration-300"
          style={{
            width: step === s ? 24 : 8,
            height: 8,
            background: step === s ? GOLD : "rgba(45,44,44,0.15)",
          }}
        />
      ))}
    </div>
  );
}

interface WriteReviewModalProps {
  productSlug: string;
  productName: string;
  onClose: () => void;
}

/** Customer review photos stay off until consent capture and moderation exist (owner decision). */
const REVIEW_PHOTOS_ENABLED = false;

export default function WriteReviewModal({ productSlug, productName, onClose }: WriteReviewModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [rating, setRating] = useState(0);
  const [skinType, setSkinType] = useState("");
  const [weeksUsed, setWeeksUsed] = useState<number | null>(null);
  const [form, setForm] = useState({ customerName: "", location: "", title: "", body: "" });
  const [error, setError] = useState<string | null>(null);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const uploadPhotoMutation = trpc.photoReviews.upload.useMutation();

  const submit = trpc.reviews.submit.useMutation({
    onSuccess: () => {
      utils.reviews.summary.invalidate({ productSlug });
      utils.reviews.listForProduct.invalidate({ productSlug });
      setStep(3);
      toast.success("Review submitted", {
        description: "Thank you. Your review is pending approval and will appear shortly.",
      });
    },
    onError: (e) => {
      setError(e.message ?? "Something went wrong. Please try again.");
      toast.error("Review submission failed", { description: e.message ?? "Please try again." });
    },
  });

  // Lock body scroll when modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const handleStep1Next = () => {
    if (!rating) { setError("Please select a star rating to continue."); return; }
    setError(null);
    setStep(2);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.customerName.trim()) { setError("Please enter your name."); return; }
    if (form.body.trim().length < 10) { setError("Please write at least a sentence about your experience."); return; }
    // Submit review first; then upload photos with the returned reviewId
    submit.mutate(
      {
        productSlug,
        productName,
        customerName: form.customerName.trim(),
        location: form.location.trim() || undefined,
        rating,
        title: form.title.trim() || undefined,
        body: form.body.trim(),
        skinType: skinType || undefined,
        weeksUsed: weeksUsed ?? undefined,
      },
      {
        onSuccess: (result: any) => {
          if (REVIEW_PHOTOS_ENABLED && photoFiles.length > 0 && result?.id) {
            setPhotoUploading(true);
            photoFiles.forEach(f => {
              const mimeType = (f.type as "image/jpeg" | "image/png" | "image/webp") || "image/jpeg";
              const r = new FileReader();
              r.onload = () => {
                const dataUrl = r.result as string;
                const base64 = dataUrl.split(",")[1] ?? "";
                uploadPhotoMutation.mutate({ reviewId: result.id, base64, mimeType });
              };
              r.readAsDataURL(f);
            });
            setPhotoUploading(false);
          }
        },
      }
    );
  };

  return (
    <div
      ref={overlayRef}
      data-customer-overlay="review"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: "rgba(20,18,18,0.72)", backdropFilter: "blur(6px)" }}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
    >
      <div
        className="relative w-full sm:max-w-lg mx-auto sm:mx-4 rounded-t-3xl sm:rounded-2xl overflow-hidden"
        style={{ background: CREAM, maxHeight: "92dvh", overflowY: "auto" }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full hover:bg-black/8 transition-colors"
          aria-label="Close"
        >
          <X size={18} color={OBSIDIAN} />
        </button>

        <div className="px-7 pt-8 pb-8">
          {/* Step 3 - Success */}
          {step === 3 && (
            <div className="text-center py-6">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
                style={{ background: `${SAGE}18` }}
              >
                <CheckCircle2 size={32} color={SAGE} />
              </div>
              <h2 className="font-display text-2xl font-medium mb-3" style={{ color: OBSIDIAN }}>
                Thank you, {form.customerName.split(" ")[0]}.
              </h2>
              <p className="text-sm leading-relaxed mb-1" style={{ color: "rgba(45,44,44,0.65)" }}>
                Your review has been received and is now with our team for review.
              </p>
              <p className="text-sm leading-relaxed mb-8" style={{ color: "rgba(45,44,44,0.5)" }}>
                Once approved, it will appear on the product page with a <span style={{ color: SAGE, fontWeight: 600 }}>Verified Purchase</span> badge.
              </p>
              <button
                onClick={onClose}
                className="px-8 py-3 text-[11px] tracking-widest uppercase font-semibold"
                style={{ background: OBSIDIAN, color: CREAM }}
              >
                Close
              </button>
            </div>
          )}

          {/* Step 1 - Rating + context */}
          {step === 1 && (
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-2" style={{ color: GOLD }}>
                Share Your Experience
              </p>
              <h2 className="font-display text-2xl font-medium mb-1" style={{ color: OBSIDIAN }}>
                How would you rate
              </h2>
              <h2 className="font-display text-2xl font-medium mb-6" style={{ color: OBSIDIAN }}>
                {productName}?
              </h2>

              <ProgressDots step={1} />

              {/* Star selector */}
              <div className="mb-8">
                <StarSelector value={rating} onChange={n => { setRating(n); setError(null); }} />
              </div>

              {/* Skin type */}
              <div className="mb-5">
                <p className="text-[11px] uppercase tracking-widest font-semibold mb-3" style={{ color: "rgba(45,44,44,0.45)" }}>
                  Your skin type <span className="normal-case tracking-normal font-normal opacity-60">(optional)</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {SKIN_TYPES.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSkinType(skinType === s ? "" : s)}
                      className="px-3.5 py-1.5 text-[12px] font-medium rounded-full border transition-colors"
                      style={{
                        borderColor: skinType === s ? OBSIDIAN : "rgba(45,44,44,0.18)",
                        background: skinType === s ? OBSIDIAN : "transparent",
                        color: skinType === s ? CREAM : "rgba(45,44,44,0.65)",
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weeks used */}
              <div className="mb-7">
                <p className="text-[11px] uppercase tracking-widest font-semibold mb-3" style={{ color: "rgba(45,44,44,0.45)" }}>
                  How long have you used it? <span className="normal-case tracking-normal font-normal opacity-60">(optional)</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {WEEKS_OPTIONS.map(w => (
                    <button
                      key={w.value}
                      type="button"
                      onClick={() => setWeeksUsed(weeksUsed === w.value ? null : w.value)}
                      className="px-3.5 py-1.5 text-[12px] font-medium rounded-full border transition-colors"
                      style={{
                        borderColor: weeksUsed === w.value ? OBSIDIAN : "rgba(45,44,44,0.18)",
                        background: weeksUsed === w.value ? OBSIDIAN : "transparent",
                        color: weeksUsed === w.value ? CREAM : "rgba(45,44,44,0.65)",
                      }}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && <p className="text-xs mb-4" style={{ color: "#b3261e" }}>{error}</p>}

              <button
                type="button"
                onClick={handleStep1Next}
                className="w-full flex items-center justify-center gap-2 py-3.5 text-[11px] tracking-widest uppercase font-semibold"
                style={{ background: OBSIDIAN, color: CREAM }}
              >
                Continue <ArrowRight size={13} />
              </button>
            </div>
          )}

          {/* Step 2 - Written review */}
          {step === 2 && (
            <form onSubmit={handleSubmit}>
              <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-2" style={{ color: GOLD }}>
                Share Your Experience
              </p>
              <h2 className="font-display text-2xl font-medium mb-6" style={{ color: OBSIDIAN }}>
                Tell us more
              </h2>

              <ProgressDots step={2} />

              {/* Rating recap */}
              <div className="flex items-center gap-2 mb-6 pb-5" style={{ borderBottom: "1px solid rgba(45,44,44,0.1)" }}>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map(i => (
                    <Star key={i} size={16} fill={i <= rating ? GOLD : "transparent"} color={i <= rating ? GOLD : "rgba(45,44,44,0.2)"} strokeWidth={1.5} />
                  ))}
                </div>
                <span className="text-[11px]" style={{ color: "rgba(45,44,44,0.45)" }}>
                  {productName}
                  {skinType ? ` · ${skinType} skin` : ""}
                  {weeksUsed ? ` · ${WEEKS_OPTIONS.find(w => w.value === weeksUsed)?.label}` : ""}
                </span>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest font-semibold mb-1.5" style={{ color: "rgba(45,44,44,0.45)" }}>
                      Your name *
                    </label>
                    <input
                      className="w-full px-3.5 py-2.5 text-sm bg-white border focus:outline-none focus:ring-1"
                      style={{ borderColor: "rgba(45,44,44,0.18)", color: OBSIDIAN, focusRingColor: GOLD } as any}
                      placeholder="e.g. Sarah M."
                      value={form.customerName}
                      onChange={e => setForm({ ...form, customerName: e.target.value })}
                      maxLength={128}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest font-semibold mb-1.5" style={{ color: "rgba(45,44,44,0.45)" }}>
                      Location
                    </label>
                    <input
                      className="w-full px-3.5 py-2.5 text-sm bg-white border focus:outline-none focus:ring-1"
                      style={{ borderColor: "rgba(45,44,44,0.18)", color: OBSIDIAN } as any}
                      placeholder="e.g. Melbourne, VIC"
                      value={form.location}
                      onChange={e => setForm({ ...form, location: e.target.value })}
                      maxLength={128}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-widest font-semibold mb-1.5" style={{ color: "rgba(45,44,44,0.45)" }}>
                    Review headline
                  </label>
                  <input
                    className="w-full px-3.5 py-2.5 text-sm bg-white border focus:outline-none focus:ring-1"
                    style={{ borderColor: "rgba(45,44,44,0.18)", color: OBSIDIAN } as any}
                    placeholder="Summarise your experience in a line"
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                    maxLength={200}
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-widest font-semibold mb-1.5" style={{ color: "rgba(45,44,44,0.45)" }}>
                    Your review *
                  </label>
                  <textarea
                    className="w-full px-3.5 py-2.5 text-sm bg-white border focus:outline-none focus:ring-1 resize-none"
                    style={{ borderColor: "rgba(45,44,44,0.18)", color: OBSIDIAN } as any}
                    rows={5}
                    placeholder={`Share your honest experience with ${productName} - what changed for your skin, how it felt, what you noticed.`}
                    value={form.body}
                    onChange={e => setForm({ ...form, body: e.target.value })}
                    maxLength={4000}
                  />
                  <p className="text-[10px] mt-1 text-right" style={{ color: "rgba(45,44,44,0.3)" }}>
                    {form.body.length}/4000
                  </p>
                </div>

                {/* AUD-29: Photo upload */}
                {/* R4-8: customer review photos are switched off. Reviews returned no id, so photos were never
                    attached, and customer imagery needs consent and moderation before it can be published. */}
                {REVIEW_PHOTOS_ENABLED && (
                <div>
                  <label className="block text-[10px] uppercase tracking-widest font-semibold mb-1.5" style={{ color: "rgba(45,44,44,0.45)" }}>
                    Add photos (optional)
                  </label>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={e => {
                      const files = Array.from(e.target.files ?? []).slice(0, 4);
                      setPhotoFiles(files);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="flex items-center gap-2 px-4 py-2.5 text-[11px] tracking-widest uppercase font-semibold border w-full justify-center"
                    style={{ borderColor: "rgba(45,44,44,0.18)", color: "rgba(45,44,44,0.55)" }}
                  >
                    <Camera size={13} />
                    {photoFiles.length > 0 ? `${photoFiles.length} photo${photoFiles.length > 1 ? "s" : ""} selected` : "Upload photos (max 4)"}
                  </button>
                  {photoFiles.length > 0 && (
                    <div className="flex gap-2 mt-2 flex-wrap">
                      {photoFiles.map((f, i) => (
                        <div key={i} className="relative">
                          <img src={URL.createObjectURL(f)} alt="" className="w-16 h-16 object-cover" />
                          <button
                            type="button"
                            onClick={() => setPhotoFiles(prev => prev.filter((_, j) => j !== i))}
                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-white"
                            style={{ background: OBSIDIAN, fontSize: 9 }}
                          >×</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                )}
              </div>

              {error && <p className="text-xs mt-3" style={{ color: "#b3261e" }}>{error}</p>}

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => { setStep(1); setError(null); }}
                  className="flex items-center gap-1.5 px-4 py-3 text-[11px] tracking-widest uppercase font-semibold border"
                  style={{ borderColor: "rgba(45,44,44,0.2)", color: "rgba(45,44,44,0.6)" }}
                >
                  <ArrowLeft size={12} /> Back
                </button>
                <button
                  type="submit"
                  disabled={submit.isPending}
                  className="flex-1 flex items-center justify-center gap-2 py-3 text-[11px] tracking-widest uppercase font-semibold disabled:opacity-50"
                  style={{ background: OBSIDIAN, color: CREAM }}
                >
                  {submit.isPending ? <><Loader2 size={13} className="animate-spin" /> Submitting…</> : "Submit Review"}
                </button>
              </div>

              <p className="text-[10px] text-center mt-4" style={{ color: "rgba(45,44,44,0.55)" }}>
                Reviews are reviewed by our team before publishing. Once approved, your review will appear with a Verified Purchase badge.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
