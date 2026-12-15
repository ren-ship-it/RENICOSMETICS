import { Link } from "wouter";

type PublishedSurface = {
  title: string;
  bodyHtml: string;
  sections: Array<{ id: string; label: string | null; bodyHtml: string; evidenceNote: string | null; visualUrl: string | null }>;
  hero: { eyebrow: string | null; headline: string | null; supportingText: string | null; ctaLabel: string | null; ctaHref: string | null; imageUrl: string | null; alt: string | null } | null;
  evidence: Array<{ label: string; source: string; note: string | null }>;
};

export function PublishedContentSurface({ content, className = "" }: { content: PublishedSurface; className?: string }) {
  return <section className={`published-content-surface ${className}`.trim()} aria-label={content.title}>
    {content.hero?.imageUrl ? <img src={content.hero.imageUrl} alt={content.hero.alt ?? ""} className="published-content-visual" loading="lazy" /> : null}
    {content.hero?.eyebrow ? <p className="published-content-eyebrow">{content.hero.eyebrow}</p> : null}
    <h2>{content.hero?.headline || content.title}</h2>
    {content.hero?.supportingText ? <p className="published-content-supporting">{content.hero.supportingText}</p> : null}
    {content.bodyHtml ? <div className="published-content-body" dangerouslySetInnerHTML={{ __html: content.bodyHtml }} /> : null}
    {content.sections.map(section => <article key={section.id} className="published-content-section">
      {section.visualUrl ? <img src={section.visualUrl} alt="" loading="lazy" /> : null}
      {section.label ? <h3>{section.label}</h3> : null}
      <div dangerouslySetInnerHTML={{ __html: section.bodyHtml }} />
      {section.evidenceNote ? <p className="published-content-evidence">{section.evidenceNote}</p> : null}
    </article>)}
    {content.hero?.ctaHref && content.hero.ctaLabel ? <Link className="published-content-cta" href={content.hero.ctaHref}>{content.hero.ctaLabel}</Link> : null}
    {content.evidence.length ? <details className="published-content-sources"><summary>Content sources and evidence notes</summary><ul>{content.evidence.map(item => <li key={`${item.label}-${item.source}`}><strong>{item.label}</strong>: {item.source}{item.note ? `, ${item.note}` : ""}</li>)}</ul></details> : null}
  </section>;
}
