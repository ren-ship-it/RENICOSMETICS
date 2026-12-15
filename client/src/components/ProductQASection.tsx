import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ThumbsUp, ChevronDown, ChevronUp, MessageSquare } from "lucide-react";

interface Props {
  productSlug: string;
}

export default function ProductQASection({ productSlug }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [question, setQuestion] = useState("");

  const { data: qas, isLoading } = trpc.productQA.list.useQuery({ productSlug, limit: 10 });
  const utils = trpc.useUtils();

  const submitMutation = trpc.productQA.submit.useMutation({
    onSuccess: () => {
      toast.success("Your question has been submitted. We'll answer it shortly.");
      setShowForm(false);
      setName("");
      setEmail("");
      setQuestion("");
    },
    onError: () => toast.error("Failed to submit question. Please try again."),
  });

  const helpfulMutation = trpc.productQA.markHelpful.useMutation({
    onSuccess: () => {
      utils.productQA.list.invalidate({ productSlug });
      toast.success("Marked as helpful", { description: "Thank you for your feedback." });
    },
    onError: () => toast.error("Could not record your vote. Please try again."),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMutation.mutate({
      productSlug,
      customerName: name.trim(),
      customerEmail: email.trim() || undefined,
      question: question.trim(),
    });
  };

  if (isLoading) return null;

  return (
    <section className="atelier-product-qa py-12" id="qa">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="reni-divider" />
          <span className="reni-tag">Questions & Answers</span>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 text-xs tracking-widest uppercase transition-opacity hover:opacity-70"
          style={{ color: "rgba(45,44,44,0.6)" }}
        >
          <MessageSquare size={14} />
          Ask a Question
          {showForm ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Ask a Question Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="mb-8 p-6" style={{ background: "#EEF1F1", border: "1px solid #D4DCDD" }}>
          <p className="text-sm font-medium mb-4" style={{ color: "#2D2C2C" }}>Ask a Question</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 mb-3">
            <div>
              <Label className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Your Name *</Label>
              <Input
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="mt-1 text-sm border-[rgba(45,44,44,0.15)]"
                placeholder="First name"
              />
            </div>
            <div>
              <Label className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Email (optional)</Label>
              <Input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="mt-1 text-sm border-[rgba(45,44,44,0.15)]"
                placeholder="For follow-up notifications"
              />
            </div>
          </div>
          <div className="mb-4">
            <Label className="text-xs tracking-widest uppercase" style={{ color: "rgba(45,44,44,0.5)" }}>Your Question *</Label>
            <Textarea
              required
              value={question}
              onChange={e => setQuestion(e.target.value)}
              className="mt-1 text-sm border-[rgba(45,44,44,0.15)] min-h-[80px]"
              placeholder="What would you like to know about this product?"
            />
          </div>
          <div className="flex gap-3">
            <Button
              type="submit"
              disabled={submitMutation.isPending}
              className="text-xs tracking-widest uppercase h-10 px-6"
              style={{ background: "#1C2225", color: "#fff" }}
            >
              {submitMutation.isPending ? "Submitting..." : "Submit Question"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowForm(false)}
              className="text-xs h-10"
              style={{ color: "rgba(45,44,44,0.5)" }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Q&A List */}
      {!qas || qas.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-sm" style={{ color: "rgba(45,44,44,0.6)" }}>
            No questions yet. Be the first to ask!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {qas.map(qa => (
            <div key={qa.id} className="pb-6" style={{ borderBottom: "1px solid rgba(45,44,44,0.08)" }}>
              {/* Question */}
              <div className="flex items-start gap-3 mb-3">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                  style={{ background: "rgba(45,44,44,0.08)", color: "#2D2C2C" }}
                >
                  Q
                </div>
                <div>
                  <p className="text-sm font-medium" style={{ color: "#2D2C2C" }}>{qa.question}</p>
                  <p className="text-xs mt-0.5" style={{ color: "rgba(45,44,44,0.6)" }}>
                    {qa.customerName} · {new Date(qa.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>

              {/* Answer */}
              {qa.answer && (
                <div className="flex items-start gap-3 ml-10">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                    style={{ background: "#EEF1F1", color: "#40565A" }}
                  >
                    A
                  </div>
                  <div className="flex-1">
                    <p className="text-sm" style={{ color: "rgba(45,44,44,0.8)" }}>{qa.answer}</p>
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-xs" style={{ color: "rgba(45,44,44,0.6)" }}>
                        {qa.answeredBy ?? "Reni Cosmetics"}{qa.answeredAt ? ` · ${new Date(qa.answeredAt).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}` : ""}
                      </p>
                      <button
                        onClick={() => helpfulMutation.mutate({ id: qa.id })}
                        className="flex items-center gap-1.5 text-xs transition-opacity hover:opacity-70"
                        style={{ color: "rgba(45,44,44,0.6)" }}
                        aria-label="Mark this answer as helpful"
                      >
                        <ThumbsUp size={12} />
                        Helpful ({qa.helpful ?? 0})
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
