import LaunchOperations from "@/components/LaunchOperations";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
function PrivacyRequest({ record }: { record: any }) {
  const [resolution, setResolution] = useState("");
  const [reviewed, setReviewed] = useState<string[]>([]);
  const utils = trpc.useUtils();
  const update = trpc.privacyRequests.update.useMutation({
    onSuccess: () => {
      void utils.privacyRequests.list.invalidate();
      void utils.launchReadiness.status.invalidate();
    },
  });
  const systems = [
    ["account_and_addresses", "Account and addresses"],
    [
      "commerce_and_legal_retention",
      "Orders, payments and justified retention",
    ],
    ["marketing_and_support", "Marketing and support records"],
    ["research_and_photos", "Research, insights and photos"],
    ["processors_and_backups", "Processors, backups and customer response"],
  ] as const;
  const closed = ["completed", "declined"].includes(record.status);
  return (
    <article className="border p-4 space-y-3">
      <h3 className="font-medium">
        Request #{record.id} · {record.email}
      </h3>
      <p className="text-sm">
        {record.status} · Owner: {record.assignedTo ?? "Unassigned"} · Target:{" "}
        {new Date(record.dueAt).toLocaleDateString()}
      </p>
      <p className="text-sm">{record.reason || "No reason supplied."}</p>
      {closed ? (
        <p className="text-sm">{record.resolution}</p>
      ) : (
        <>
          <p className="text-xs">
            This queue does not delete data. Review linked systems and
            processors, perform justified deletion/de-identification, document
            retention exceptions, and respond to the customer before marking
            complete.
          </p>
          <button
            className="border px-3 py-2"
            disabled={update.isPending}
            onClick={() =>
              update.mutate({ id: record.id, status: "in_progress" })
            }
          >
            Take ownership
          </button>
          <label className="block text-sm">
            Outcome, retained records and reasons, and customer response
            <textarea
              aria-label={`Resolution for request ${record.id}`}
              className="border p-2 w-full"
              rows={3}
              maxLength={4000}
              value={resolution}
              onChange={e => setResolution(e.target.value)}
            />
          </label>
          {systems.map(([key, label]) => (
            <label className="flex gap-2 text-sm" key={key}>
              <input
                type="checkbox"
                checked={reviewed.includes(key)}
                onChange={e =>
                  setReviewed(a =>
                    e.target.checked ? [...a, key] : a.filter(k => k !== key)
                  )
                }
              />
              {label} reviewed
            </label>
          ))}
          <div className="flex gap-3">
            {(["completed", "declined"] as const).map(status => (
              <button
                key={status}
                className="border px-3 py-2 disabled:opacity-40"
                disabled={
                  update.isPending ||
                  resolution.trim().length < 20 ||
                  reviewed.length < 5
                }
                onClick={() =>
                  update.mutate({
                    id: record.id,
                    status,
                    resolution,
                    reviewedSystems: reviewed as any,
                  })
                }
              >
                {status === "completed"
                  ? "Record manual completion"
                  : "Record reason for declining"}
              </button>
            ))}
          </div>
          {update.error && <p role="alert">{update.error.message}</p>}
        </>
      )}
    </article>
  );
}
export default function AdminLaunch() {
  const readiness = trpc.launchReadiness.status.useQuery(undefined, {
    retry: false,
  });
  const requests = trpc.privacyRequests.list.useQuery(undefined, {
    retry: false,
  });
  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
        <AdminPageHeader
          title="Launch readiness"
          description="Configuration evidence and privacy work requiring an owner"
        />
        <p className="text-sm mb-6">
          Green checks mean the specific condition was met. They do not certify
          payments, delivery, legal compliance or production security.
        </p>
        {readiness.error && <p role="alert">{readiness.error.message}</p>}
        {readiness.data && (
          <>
            <p className="mb-4">
              {readiness.data.blockedChecks} checks need attention.
            </p>
            <div className="space-y-3">
              {readiness.data.checks.map(c => (
                <article key={c.label} className="border p-4 bg-white">
                  <h2 className="font-medium">
                    {c.passed ? "✓" : "!"} {c.label}
                  </h2>
                  <p className="text-sm mt-1">{c.detail}</p>
                </article>
              ))}
            </div>
          </>
        )}
        <LaunchOperations/>
        <h2 className="text-2xl mt-10 mb-4">Privacy requests</h2>
        <p className="text-sm mb-4">
          Up to 200 requests, open requests first, then oldest target. Thirty
          days is an internal handling target; assess the actual legal
          requirements for each request.
        </p>
        {requests.error && <p role="alert">{requests.error.message}</p>}
        <div className="space-y-4">
          {requests.data?.map(r => (
            <PrivacyRequest key={r.id} record={r} />
          ))}
          {requests.data?.length === 0 && <p>No recorded privacy requests.</p>}
        </div>
      </div>
    </AdminLayout>
  );
}
