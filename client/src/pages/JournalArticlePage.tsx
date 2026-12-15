import { useEffect } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import { trpc } from "@/lib/trpc";
import { ARTICLES, CATEGORY_COLORS, articleFromDb } from "@/data/journal";

export default function JournalArticlePage() {
  const params = useParams<{ slug: string }>();
  const dbPost = trpc.content.journalBySlug.useQuery({ slug: params.slug });
  const dbList = trpc.content.journalList.useQuery();
  const { products } = useStorefrontProducts();
  const article = dbPost.data ? articleFromDb(dbPost.data) : ARTICLES.find(item => item.id === params.slug);

  useSEO({
    title: article ? `${article.title} - Reni Journal` : "Article Not Found",
    description: article?.excerpt || "",
    url: `/journal/${params.slug}`,
    type: "article",
    image: article?.image,
    structuredData: article ? { type: "article" as const, headline: article.title, description: article.excerpt, datePublished: article.date, image: article.image, author: "Reni Cosmetics Editorial" } : undefined,
    breadcrumbs: article ? [{ name: "Home", url: "/" }, { name: "Journal", url: "/journal" }, { name: article.title, url: `/journal/${params.slug}` }] : undefined,
  });

  useEffect(() => { window.scrollTo(0, 0); }, [params.slug]);

  if (!article) return <div className="min-h-screen flex items-center justify-center" style={{ background: "#F8F9F8" }}><div className="text-center"><p className="text-2xl mb-4" style={{ color: "#202426" }}>Article not found.</p><Link href="/journal" className="atelier-button">Back to Journal</Link></div></div>;

  const relatedProducts = products.filter(product => article.relatedProductIds.includes(product.slug) && product.available);
  const allArticles = dbList.data && dbList.data.length ? dbList.data.map(articleFromDb) : ARTICLES;
  const otherArticles = allArticles.filter(item => item.id !== article.id).slice(0, 3);

  return <PageErrorBoundary pageName={`Journal - ${article.title}`}>
    <div className="min-h-screen atelier-journal-article-page" style={{ background: "#F8F9F8" }}>
      <Navbar />
        <main id="main-content" tabIndex={-1}>
      <header className="atelier-journal-article-hero">
        <div className="atelier-journal-article-copy">
          <Link href="/journal" className="atelier-journal-back"><ArrowLeft size={13} />Back to Journal</Link>
          <div className="atelier-journal-meta"><span style={{ background: CATEGORY_COLORS[article.category] || "#596B70" }}>{article.category}</span><time>{article.date}</time><i>·</i><span>{article.readTime}</span></div>
          <h1>{article.title}</h1>
          <p>{article.excerpt}</p>
        </div>
        <figure className="atelier-journal-article-media"><img src={article.image} alt={article.title} /><figcaption>Reni Journal</figcaption></figure>
      </header>

      <div className="container atelier-journal-article-layout">
        <article className="atelier-journal-article-body">
          {article.body.map((paragraph, index) => {
            if (paragraph.startsWith("**") && paragraph.includes("**")) {
              const parts = paragraph.split(/\*\*(.*?)\*\*/g);
              return <p key={index}>{parts.map((part, partIndex) => partIndex % 2 === 1 ? <strong key={partIndex}>{part}</strong> : part)}</p>;
            }
            return <p key={index}>{paragraph}</p>;
          })}
          <aside className="atelier-journal-disclosure">All Reni Journal content is for informational purposes. Products are for topical cosmetic use only. No therapeutic or TGA-registered claims are made.</aside>
        </article>

        <aside className="atelier-journal-sidebar">
          {relatedProducts.length > 0 && <section><p className="atelier-label">Referenced formulas</p><div>{relatedProducts.map(product => <Link key={product.id} href={`/products/${product.slug}`} className="atelier-journal-product-link"><figure><img className="reni-packshot" src={product.image} alt={product.name} /></figure><span><strong>{product.name}</strong><small>{product.tagline}</small><b>{product.price}</b></span><ArrowRight size={13} /></Link>)}</div></section>}
          <section><p className="atelier-label">More articles</p><div>{otherArticles.map(other => <Link key={other.id} href={`/journal/${other.id}`} className="atelier-journal-more-link"><span style={{ background: CATEGORY_COLORS[other.category] || "#596B70" }}>{other.category}</span><strong>{other.title}</strong><small>{other.readTime}</small></Link>)}</div></section>
        </aside>
      </div>
      </main>
        <Footer />
    </div>
  </PageErrorBoundary>;
}
