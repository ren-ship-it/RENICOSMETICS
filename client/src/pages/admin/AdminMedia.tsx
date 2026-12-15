import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Upload, Loader2, Copy, Check, Trash2, ImageIcon } from "lucide-react";

export default function AdminMedia() {
  const utils = trpc.useUtils();
  const list = trpc.media.list.useQuery();
  const upload = trpc.media.upload.useMutation({ onSuccess: () => utils.media.list.invalidate() });
  const remove = trpc.media.remove.useMutation({ onSuccess: () => utils.media.list.invalidate() });

  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const onFile = async (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > 5 * 1024 * 1024) { setError("Image exceeds 5MB. Optimise it first."); return; }
    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    upload.mutate({ filename: file.name, contentType: file.type, dataBase64 }, { onError: e => setError(e.message) });
  };

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
        <AdminPageHeader title="Media Library" description="Upload and manage images and assets" backHref="/admin" backLabel="Back to Dashboard" />
        <p className="text-sm text-gray-600 mb-6">Upload images, then copy a URL into a product or journal post.</p>

        <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[#2D2C2C]/15 rounded-none py-10 cursor-pointer hover:border-[#6B7A3E]/40 transition-colors mb-6">
          {upload.isPending ? <Loader2 size={22} className="animate-spin text-[#586633]" /> : <Upload size={22} className="text-gray-600" />}
          <span className="text-sm text-gray-600">{upload.isPending ? "Uploading…" : "Click to upload an image (max 5MB)"}</span>
          <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
        </label>
        {error && <p className="text-xs text-red-700 mb-4">{error}</p>}

        {list.isLoading ? (
          <p className="text-sm text-gray-600">Loading…</p>
        ) : (list.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-gray-600 py-8 text-center">No media yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {list.data!.map(m => (
              <div key={m.id} className="bg-white border border-[#2D2C2C]/8 rounded-sm overflow-hidden group">
                <div className="aspect-square bg-[#F4F4F0] flex items-center justify-center overflow-hidden">
                  <img src={m.url} alt={m.filename ?? "media"} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="p-2 flex items-center justify-between gap-1">
                  <button
                    onClick={() => { navigator.clipboard.writeText(m.url); setCopiedId(m.id); setTimeout(() => setCopiedId(null), 1500); }}
                    className="flex items-center gap-1 text-[10px] text-gray-600 hover:text-[#2D2C2C] truncate"
                    title={m.url}
                  >
                    {copiedId === m.id ? <Check size={11} className="text-green-700" /> : <Copy size={11} />}
                    {copiedId === m.id ? "Copied" : "Copy URL"}
                  </button>
                  <button onClick={() => { if (confirm("Remove from library?")) remove.mutate({ id: m.id }); }} className="text-gray-600 hover:text-red-700" aria-label="Remove"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
