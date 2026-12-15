import { trpc } from "@/lib/trpc";
import { PublishedContentSurface } from "@/components/PublishedContentSurface";
import type { ReactNode } from "react";

/** Published policy content replaces the matching legal body; the current copy is the fallback until publication. */
export default function PolicyContentOverride({ resourceKey, fallback }: { resourceKey: string; fallback: ReactNode }) {
  const { data } = trpc.contentWorkspace.publicSurface.useQuery({ surface: "policy", resourceKey });
  if (!data || (!data.bodyHtml && !data.sections.length)) return <>{fallback}</>;
  const correctRetiredPublicChatDisclosure = (value: string) => value.replace(
    /Our website chat assistant is AI-generated\. This is disclosed in the chat, and you can always reach a human at hello@renicosmetics\.com\./g,
    "Reni does not offer a public AI chat assistant on this website. You can reach our team at hello@renicosmetics.com.",
  );
  const content = resourceKey === "privacy"
    ? { ...data, bodyHtml: correctRetiredPublicChatDisclosure(data.bodyHtml), sections: data.sections.map(section => ({ ...section, bodyHtml: correctRetiredPublicChatDisclosure(section.bodyHtml) })) }
    : data;
  return <section style={{ background: "#FFFFFF" }}><div className="container py-12 md:py-16" style={{ maxWidth: "54rem" }}><PublishedContentSurface content={content} className="atelier-managed-content atelier-policy-prose" /></div></section>;
}
