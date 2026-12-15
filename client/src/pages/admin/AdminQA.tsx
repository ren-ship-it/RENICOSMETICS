import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { MessageSquare, CheckCircle, XCircle, RefreshCw } from "lucide-react";

export default function AdminQA() {
  const [statusFilter, setStatusFilter] = useState<"pending" | "published" | "rejected" | "all">("pending");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");

  const utils = trpc.useUtils();

  const { data: questions, isLoading } = trpc.productQA.adminList.useQuery({
    status: statusFilter,
    limit: 50,
    offset: 0,
  });

  const answerMutation = trpc.productQA.adminAnswer.useMutation({
    onSuccess: () => {
      toast.success("Answer saved and published");
      setSelectedId(null);
      setAnswer("");
      utils.productQA.adminList.invalidate();
    },
    onError: () => toast.error("Failed to save answer"),
  });

  const rejectMutation = trpc.productQA.adminReject.useMutation({
    onSuccess: () => {
      toast.success("Question rejected");
      setSelectedId(null);
      utils.productQA.adminList.invalidate();
    },
    onError: () => toast.error("Failed to reject question"),
  });

  const selected = questions?.find(q => q.id === selectedId);

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <AdminPageHeader title="Product Q&A" description="Customer questions and answers on product pages" backHref="/admin/content" backLabel="Back to Content" breadcrumbs={[{ label: "Content", href: "/admin/content" }]} />
            <p className="text-sm text-muted-foreground mt-1">Answer customer questions about your products</p>
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* List */}
          <div className="lg:col-span-2 space-y-3">
            {isLoading && (
              <div className="flex items-center justify-center h-40 text-muted-foreground">
                <RefreshCw size={20} className="animate-spin mr-2" /> Loading...
              </div>
            )}
            {!isLoading && (!questions || questions.length === 0) && (
              <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                <MessageSquare size={32} className="mb-2 opacity-30" />
                <p className="text-sm">No {statusFilter === "all" ? "" : statusFilter} questions</p>
              </div>
            )}
            {questions?.map(q => (
              <div
                key={q.id}
                onClick={() => { setSelectedId(q.id); setAnswer(q.answer ?? ""); }}
                className={`p-4 border rounded-sm cursor-pointer transition-all ${selectedId === q.id ? "border-foreground" : "border-border hover:border-foreground/40"}`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="text-sm font-medium text-foreground line-clamp-2">{q.question}</p>
                  <Badge
                    variant={q.status === "published" ? "default" : q.status === "rejected" ? "destructive" : "secondary"}
                    className="text-xs shrink-0"
                  >
                    {q.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{q.customerName}</span>
                  <span>·</span>
                  <span>{q.productSlug}</span>
                  <span>·</span>
                  <span>{new Date(q.createdAt).toLocaleDateString("en-AU")}</span>
                </div>
                {q.answer && (
                  <p className="text-xs text-muted-foreground mt-2 line-clamp-1 italic">"{q.answer}"</p>
                )}
              </div>
            ))}
          </div>

          {/* Detail Panel */}
          <div className="lg:col-span-1">
            {selected ? (
              <div className="border border-border rounded-sm p-5 sticky top-6 space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Product</p>
                  <p className="text-sm text-foreground font-mono">{selected.productSlug}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Question</p>
                  <p className="text-sm text-foreground">{selected.question}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">From</p>
                  <p className="text-sm text-foreground">{selected.customerName}</p>
                  {selected.customerEmail && (
                    <p className="text-xs text-muted-foreground">{selected.customerEmail}</p>
                  )}
                </div>

                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Your Answer</p>
                  <Textarea
                    placeholder="Write your answer here..."
                    value={answer}
                    onChange={e => setAnswer(e.target.value)}
                    className="text-sm min-h-[120px]"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    onClick={() => {
                      if (!answer.trim()) { toast.error("Please write an answer before publishing."); return; }
                      answerMutation.mutate({ id: selected.id, answer: answer.trim(), publish: true });
                    }}
                    disabled={answerMutation.isPending}
                    className="w-full text-xs"
                    size="sm"
                  >
                    <CheckCircle size={14} className="mr-1.5" /> Answer & Publish
                  </Button>
                  <Button
                    onClick={() => rejectMutation.mutate({ id: selected.id })}
                    disabled={rejectMutation.isPending}
                    variant="destructive"
                    className="w-full text-xs"
                    size="sm"
                  >
                    <XCircle size={14} className="mr-1.5" /> Reject Question
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-border rounded-sm p-8 text-center text-muted-foreground">
                <MessageSquare size={24} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Select a question to answer</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
