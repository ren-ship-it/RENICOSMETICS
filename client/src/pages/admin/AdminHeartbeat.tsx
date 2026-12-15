import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
// HeartbeatJobInfo type (mirrors server/_core/heartbeat.ts)
type HeartbeatJobInfo = {
  taskUid: string;
  name: string;
  userId: string;
  description: string;
  cronExpression: string;
  callbackPath: string;
  callbackMethod: string;
  callbackPayload: string;
  isEnable: boolean;
  createdAt?: string | null;
  lastExecutedAt?: string | null;
  nextExecutionAt?: string | null;
};
import {
  Clock, CheckCircle2, XCircle, Pause, Play, Trash2, RefreshCw, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

function formatCron(expr: string): string {
  // Very simple human-readable cron descriptions
  const parts = expr.trim().split(/\s+/);
  if (parts.length < 5) return expr;
  const [min, hour, dom, month, dow] = parts;
  if (min === "0" && hour === "*" && dom === "*" && month === "*" && dow === "*") return "Every hour";
  if (min === "0" && dom === "*" && month === "*" && dow === "*") return `Daily at ${hour}:00`;
  if (min === "0" && hour === "0" && dom === "*" && month === "*" && dow === "1") return "Weekly (Mon midnight)";
  if (min !== "*" && hour !== "*" && dom === "*" && month === "*" && dow === "*") return `Daily at ${hour}:${min.padStart(2, "0")}`;
  return expr;
}

function RelativeTime({ ts }: { ts?: string | null }) {
  if (!ts) return <span className="text-gray-600">—</span>;
  const d = new Date(ts);
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const future = diff < 0;
  const mins = Math.floor(abs / 60000);
  const hours = Math.floor(abs / 3600000);
  const days = Math.floor(abs / 86400000);
  let label = "";
  if (abs < 60000) label = "just now";
  else if (mins < 60) label = `${mins}m`;
  else if (hours < 24) label = `${hours}h`;
  else label = `${days}d`;
  return (
    <span className="text-xs text-gray-600">
      {future ? `in ${label}` : `${label} ago`}
    </span>
  );
}

export default function AdminHeartbeat() {
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const utils = trpc.useUtils();

  const { data, isLoading, refetch, isFetching } = trpc.heartbeat.list.useQuery(undefined, {
    refetchInterval: 60 * 1000,
  });

  const toggle = trpc.heartbeat.toggle.useMutation({
    onSuccess: (_: unknown, vars: { taskUid: string; enable: boolean }) => {
      toast.success(vars.enable ? "Job enabled" : "Job paused");
      utils.heartbeat.list.invalidate();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const deleteJob = trpc.heartbeat.delete.useMutation({
    onSuccess: () => {
      toast.success("Job deleted");
      utils.heartbeat.list.invalidate();
      setDeletingUid(null);
    },
    onError: (e: { message: string }) => {
      toast.error(e.message);
      setDeletingUid(null);
    },
  });

  const jobs: HeartbeatJobInfo[] = data?.jobs ?? [];
  const enabledCount = jobs.filter((j: HeartbeatJobInfo) => j.isEnable).length;

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <AdminPageHeader
              title="Scheduled Jobs"
              description="Heartbeat cron jobs powering automated workflows"
              backHref="/admin"
              backLabel="Back to Dashboard"
            />
            {!isLoading && (
              <p className="text-sm text-gray-600 mt-1">
                {jobs.length} job{jobs.length !== 1 ? "s" : ""} registered
                {jobs.length > 0 && (
                  <span className="ml-1 text-[#586633]">
                    · {enabledCount} active
                  </span>
                )}
              </p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 border-[#2D2C2C]/10 text-gray-600 hover:text-[#2D2C2C] bg-transparent"
          >
            <RefreshCw size={13} className={isFetching ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>

        {/* Jobs list */}
        {isLoading ? (
          <div className="bg-white border border-[#2D2C2C]/8 rounded-none p-12 text-center">
            <div className="w-6 h-6 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="bg-white border border-[#2D2C2C]/8 rounded-none p-16 text-center">
            <Zap size={36} className="text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-600">No scheduled jobs registered yet</p>
            <p className="text-xs text-gray-600 mt-1">
              Jobs are created automatically when the server registers heartbeat tasks.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#2D2C2C]/8 rounded-none overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-12 gap-4 px-5 py-3 border-b border-[#2D2C2C]/8 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
              <div className="col-span-1">Status</div>
              <div className="col-span-3">Name</div>
              <div className="col-span-2">Schedule</div>
              <div className="col-span-2">Last Run</div>
              <div className="col-span-2">Next Run</div>
              <div className="col-span-2 text-right">Actions</div>
            </div>

            <div className="divide-y divide-[#2D2C2C]/5">
              {jobs.map((job: HeartbeatJobInfo) => (
                <div
                  key={job.taskUid}
                  className="grid grid-cols-12 gap-4 px-5 py-4 items-center"
                >
                  {/* Status indicator */}
                  <div className="col-span-1">
                    {job.isEnable ? (
                      <CheckCircle2 size={16} className="text-green-700" />
                    ) : (
                      <Pause size={16} className="text-gray-600" />
                    )}
                  </div>

                  {/* Name + description */}
                  <div className="col-span-3 min-w-0">
                    <div className="text-sm font-medium text-[#2D2C2C] truncate">{job.name}</div>
                    {job.description && (
                      <div className="text-[11px] text-gray-600 truncate mt-0.5">{job.description}</div>
                    )}
                    <div className="text-[10px] text-gray-600 font-mono mt-0.5 truncate">{job.callbackPath}</div>
                  </div>

                  {/* Schedule */}
                  <div className="col-span-2">
                    <div className="text-xs text-[#2D2C2C]">{formatCron(job.cronExpression)}</div>
                    <div className="text-[10px] text-gray-600 font-mono mt-0.5">{job.cronExpression}</div>
                  </div>

                  {/* Last run */}
                  <div className="col-span-2">
                    <RelativeTime ts={job.lastExecutedAt} />
                  </div>

                  {/* Next run */}
                  <div className="col-span-2">
                    <RelativeTime ts={job.nextExecutionAt} />
                  </div>

                  {/* Actions */}
                  <div className="col-span-2 flex items-center justify-end gap-2">
                    <button
                      onClick={() => toggle.mutate({ taskUid: job.taskUid, enable: !job.isEnable })}
                      disabled={toggle.isPending}
                      className="p-1.5 rounded hover:bg-[#EAEADF]/8 transition-colors"
                      title={job.isEnable ? "Pause job" : "Enable job"}
                    >
                      {job.isEnable ? (
                        <Pause size={14} className="text-amber-700" />
                      ) : (
                        <Play size={14} className="text-green-700" />
                      )}
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Delete job "${job.name}"? This cannot be undone.`)) {
                          setDeletingUid(job.taskUid);
                          deleteJob.mutate({ taskUid: job.taskUid });
                        }
                      }}
                      disabled={deletingUid === job.taskUid}
                      className="p-1.5 rounded hover:bg-red-500/10 transition-colors"
                      title="Delete job"
                    >
                      <Trash2 size={14} className="text-red-700" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center gap-6 text-[11px] text-gray-600">
          <div className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-green-700" /> Active</div>
          <div className="flex items-center gap-1.5"><Pause size={12} className="text-gray-600" /> Paused</div>
          <div className="flex items-center gap-1.5"><XCircle size={12} className="text-red-700" /> Deleted</div>
          <div className="flex items-center gap-1.5"><Clock size={12} className="text-[#586633]" /> Times shown in your local timezone</div>
        </div>
      </div>
    </AdminLayout>
  );
}
