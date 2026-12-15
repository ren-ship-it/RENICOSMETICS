/**
 * AdminExperiments - A/B test management dashboard.
 * C-17: Lightweight experiment registry for tracking running tests and results.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { FlaskConical, Plus, Play, Pause, CheckCircle2, Clock } from "lucide-react";

const STATUS_COLOURS: Record<string, string> = {
  draft: "bg-zinc-700 text-zinc-200",
  running: "bg-emerald-700 text-emerald-100",
  paused: "bg-amber-700 text-amber-100",
  completed: "bg-blue-700 text-blue-100",
};

export default function AdminExperiments() {
  useEffect(() => { document.title = "Experiments | Reni Admin"; }, []);
  const { data: experiments = [], refetch } = trpc.experiments.list.useQuery();
  const createMutation = trpc.experiments.create.useMutation({
    onSuccess: () => { toast.success("Experiment created"); refetch(); setShowCreate(false); setName(""); setDescription(""); },
    onError: (e) => toast.error(e.message),
  });
  const updateStatusMutation = trpc.experiments.updateStatus.useMutation({
    onSuccess: () => { toast.success("Status updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targetMetric, setTargetMetric] = useState("");

  const handleCreate = () => {
    if (!name.trim()) { toast.error("Name is required"); return; }
    createMutation.mutate({
      name: name.trim(),
      description: description.trim() || undefined,
      targetMetric: targetMetric.trim() || undefined,
      variants: [
        { name: "Control", weight: 0.5, description: "Baseline variant" },
        { name: "Treatment", weight: 0.5, description: "Test variant" },
      ],
    });
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FlaskConical size={20} className="text-[#586633]" />
            <h2 className="text-lg font-semibold text-[#2D2C2C]">A/B Tests</h2>
            <Badge className="bg-zinc-700 text-zinc-200">{experiments.length}</Badge>
          </div>
          <Button
            size="sm"
            className="bg-[#2D2C2C] hover:bg-[#b8935a] text-[#FAFAF7]"
            onClick={() => setShowCreate(v => !v)}
          >
            <Plus size={14} className="mr-1" /> New Experiment
          </Button>
        </div>

        {showCreate && (
          <div className="bg-zinc-800 border border-zinc-700 rounded-sm p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#2D2C2C]">Create Experiment</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Name *</label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. hero-cta-button-colour" className="bg-zinc-900 border-zinc-600 text-[#2D2C2C] text-sm" />
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Target Metric</label>
                <Input value={targetMetric} onChange={e => setTargetMetric(e.target.value)} placeholder="e.g. add_to_cart rate" className="bg-zinc-900 border-zinc-600 text-[#2D2C2C] text-sm" />
              </div>
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Description</label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What are you testing and why?" rows={2} className="bg-zinc-900 border-zinc-600 text-[#2D2C2C] text-sm resize-none" />
            </div>
            <p className="text-xs text-zinc-500">Two variants (Control 50% / Treatment 50%) are created by default. Edit them after creation.</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleCreate} disabled={createMutation.isPending} className="bg-[#2D2C2C] hover:bg-[#b8935a] text-[#FAFAF7]">
                {createMutation.isPending ? "Creating…" : "Create"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowCreate(false)} className="border-zinc-600 text-zinc-300">Cancel</Button>
            </div>
          </div>
        )}

        {experiments.length === 0 ? (
          <div className="text-center py-16 text-zinc-500">
            <FlaskConical size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No experiments yet. Create one to start tracking A/B tests.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {experiments.map(exp => (
              <div key={exp.id} className="bg-zinc-800 border border-zinc-700 rounded-sm p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-[#2D2C2C] truncate">{exp.name}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${STATUS_COLOURS[exp.status] ?? "bg-zinc-700 text-zinc-200"}`}>
                        {exp.status}
                      </span>
                    </div>
                    {exp.description && <p className="text-xs text-zinc-400 mb-2">{exp.description}</p>}
                    <div className="flex items-center gap-4 text-xs text-zinc-500">
                      {exp.targetMetric && <span>Metric: <span className="text-zinc-300">{exp.targetMetric}</span></span>}
                      {exp.startedAt && <span className="flex items-center gap-1"><Clock size={11} /> Started {new Date(exp.startedAt).toLocaleDateString()}</span>}
                      {exp.winnerVariant && <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 size={11} /> Winner: {exp.winnerVariant}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {exp.status === "draft" && (
                      <Button size="sm" variant="outline" className="border-emerald-700 text-emerald-700 hover:bg-emerald-900/30 text-xs"
                        onClick={() => updateStatusMutation.mutate({ id: exp.id, status: "running" })}>
                        <Play size={11} className="mr-1" /> Start
                      </Button>
                    )}
                    {exp.status === "running" && (
                      <Button size="sm" variant="outline" className="border-amber-700 text-amber-700 hover:bg-amber-900/30 text-xs"
                        onClick={() => updateStatusMutation.mutate({ id: exp.id, status: "paused" })}>
                        <Pause size={11} className="mr-1" /> Pause
                      </Button>
                    )}
                    {(exp.status === "running" || exp.status === "paused") && (
                      <Button size="sm" variant="outline" className="border-blue-700 text-blue-700 hover:bg-blue-900/30 text-xs"
                        onClick={() => updateStatusMutation.mutate({ id: exp.id, status: "completed" })}>
                        <CheckCircle2 size={11} className="mr-1" /> Complete
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
