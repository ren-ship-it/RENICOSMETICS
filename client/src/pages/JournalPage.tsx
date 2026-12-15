import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";
import { ARTICLES, CATEGORY_COLORS, articleFromDb } from "@/data/journal";
import { ASSETS } from "@/data/assets";




export default function JournalPage() {
  const dbList = trpc.content.journalList.useQuery();
  const articles = dbList.data && dbList.data.length ? dbList.data.map(articleFromDb) : ARTICLES;
  useSEO({
    title: "The Reni Journal",
    description: "In-depth articles on ingredient research, transparent cosmetic product information and practical AM and PM routine guidance.",
    url: "/journal",
    image: ASSETS.journalIngredients,
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="Journal">
      <div className="min-h-screen" style={{ background: "#FAFAF7" }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>

        {/* Header */}
        <div className="pt-24 pb-12" style={{ background: "#FAFAF7", borderBottom: "1px solid rgba(45,44,44,0.1)" }}>
          <div className="container">
            <div className="flex items-center gap-3 mb-5">
              <div className="reni-divider" />
              <span className="reni-tag">The Journal</span>
            </div>
            <h1
              className="font-medium mb-3"
              style={{ fontSize: "clamp(2.2rem, 5vw, 4rem)", color: "#202426", letterSpacing: "-0.04em" }}
            >
              Science. Formulation. Protocol.
            </h1>
            <p className="text-sm max-w-lg" style={{ color: "#4F5B5E" }}>
              In-depth articles on the science behind the Reni system, the ingredients we use, and the principles that guide our formulation philosophy.
            </p>
          </div>
        </div>

        {/* Formulator's Journal Video Series — section hidden until video content is published.
           To re-enable: change `null &&` to a real condition, e.g. `hasVideos &&` */}
        {(false as boolean) && (<section className="py-16" style={{ background: "#1A1A18" }}>
          <div className="container">
            <div className="flex items-center gap-3 mb-3">
              <div className="reni-divider" style={{ background: "rgba(201,169,110,0.4)" }} />
              <span className="text-[9px] tracking-[0.25em] uppercase font-medium" style={{ color: "rgba(201,169,110,0.7)" }}>Video Series</span>
            </div>
            <h2 className="font-display text-3xl font-light mb-3" style={{ color: "#FAFAF8" }}>
              Formulator's Journal
            </h2>
            <p className="text-sm mb-10 max-w-lg" style={{ color: "rgba(250,250,248,0.5)" }}>
              Behind-the-scenes formulation sessions, ingredient deep-dives, and protocol science explained directly from the lab.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { title: "Why We Don't Use Retinol", description: "A formulator's perspective on why retinol is not in the Reni protocol, and what we use instead.", duration: "12 min", status: "Coming Soon" },
                { title: "The Neuromuscular Junction Explained", description: "How topical neuromodulators work at the molecular level and why concentration matters.", duration: "18 min", status: "Coming Soon" },
                { title: "Reading a Clinical Study", description: "How to evaluate ingredient claims, spot weak study design, and understand what the data actually shows.", duration: "22 min", status: "Coming Soon" },
              ].map((video, i) => (
                <div key={i} className="p-5" style={{ border: "1px solid rgba(250,250,248,0.08)" }}>
                  <div className="aspect-video flex items-center justify-center mb-4" style={{ background: "rgba(250,250,248,0.04)" }}>
                    <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(201,169,110,0.15)", border: "1px solid rgba(201,169,110,0.3)" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="#C9A96E"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[9px] tracking-[0.2em] uppercase px-2 py-0.5" style={{ background: "rgba(201,169,110,0.1)", color: "rgba(201,169,110,0.7)", border: "1px solid rgba(201,169,110,0.2)" }}>{video.status}</span>
                    <span className="text-[9px]" style={{ color: "rgba(250,250,248,0.3)" }}>{video.duration}</span>
                  </div>
                  <h3 className="text-sm font-medium mb-2" style={{ color: "#FAFAF8" }}>{video.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "rgba(250,250,248,0.45)" }}>{video.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>)}
        {/* Articles */}
        <div className="container py-14">

          {/* Featured article */}
          <Link href={`/journal/${articles[0].id}`} className="block mb-16 group">
            <div
              className="grid grid-cols-1 lg:grid-cols-2 gap-0 overflow-hidden"
              style={{ border: "1px solid rgba(45,44,44,0.12)" }}
            >
              {/* Image */}
              <div className="atelier-journal-card-media overflow-hidden" style={{ aspectRatio: "4/3", background: "#EEF1F1" }}>
                <img
                  src={articles[0].image}
                  alt={articles[0].title}
                  className="w-full h-full object-contain p-8 transition-transform duration-700 group-hover:scale-[1.02]"
                />
              </div>
              {/* Content */}
              <div
                className="flex flex-col justify-center p-10 md:p-14"
                style={{ background: "#1C2225" }}
              >
                <div className="flex items-center gap-3 mb-5">
                  <span
                    className="text-[9px] font-semibold tracking-[0.2em] uppercase px-2.5 py-1"
                  style={{ background: CATEGORY_COLORS[articles[0].category] || "#596B70", color: "#FFFFFF" }}
                  >
                    {articles[0].category}
                  </span>
                  <span className="text-[10px] tracking-widest uppercase font-medium" style={{ color: "#D7E0DF" }}>
                    Featured
                  </span>
                </div>
                <h2
                  className="font-medium leading-snug mb-5"
                  style={{ fontSize: "clamp(1.5rem, 3vw, 2.2rem)", color: "#EAEADF", letterSpacing: "-0.01em" }}
                >
                  {articles[0].title}
                </h2>
                <p className="text-sm leading-relaxed mb-8" style={{ color: "#D7E0DF" }}>
                  {articles[0].excerpt}
                </p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-xs" style={{ color: "#D7E0DF" }}>{articles[0].date}</span>
                    <span className="text-xs" style={{ color: "#D7E0DF" }}>·</span>
                    <span className="text-xs" style={{ color: "#D7E0DF" }}>{articles[0].readTime}</span>
                  </div>
                  <span
                    className="flex items-center gap-2 text-[11px] tracking-[0.16em] uppercase font-medium transition-opacity group-hover:opacity-70"
                    style={{ color: "#F3F5F2" }}
                  >
                    Read Article <ArrowRight size={12} />
                  </span>
                </div>
              </div>
            </div>
          </Link>

          {/* Article grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {articles.slice(1).map((article) => (
              <Link
                key={article.id}
                href={`/journal/${article.id}`}
                className="flex flex-col group"
                style={{ border: "1px solid rgba(45,44,44,0.1)", background: "#FFFFFF" }}
              >
                {/* Article image */}
                <div className="atelier-journal-card-media overflow-hidden" style={{ aspectRatio: "16/9", background: "#EEF1F1" }}>
                  <img
                    src={article.image}
                    alt={article.title}
                    className="w-full h-full object-contain p-7 transition-transform duration-700 group-hover:scale-[1.02]"
                  />
                </div>
                {/* Content */}
                <div className="p-6 flex flex-col flex-1">
                  <span
                    className="inline-block text-[9px] font-semibold tracking-[0.2em] uppercase px-2.5 py-1 mb-4 self-start"
                    style={{ background: CATEGORY_COLORS[article.category] || "#596B70", color: "#FAFAF7" }}
                  >
                    {article.category}
                  </span>
                  <h3
                    className="text-lg font-medium mb-3 leading-snug flex-1"
                    style={{ color: "#202426" }}
                  >
                    {article.title}
                  </h3>
                  <p className="text-xs leading-relaxed mb-5" style={{ color: "#4F5B5E" }}>
                    {article.excerpt}
                  </p>
                  <div
                    className="flex items-center justify-between pt-4"
                    style={{ borderTop: "1px solid rgba(45,44,44,0.1)" }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[10px]" style={{ color: "#4F5B5E" }}>{article.date}</span>
                      <span className="text-[10px]" style={{ color: "#596367" }}>·</span>
                      <span className="text-[10px]" style={{ color: "#4F5B5E" }}>{article.readTime}</span>
                    </div>
                    <span
                      className="flex items-center gap-1.5 text-[10px] tracking-widest uppercase font-medium transition-opacity group-hover:opacity-60"
                      style={{ color: "#4F5B5E" }}
                    >
                      Read <ArrowRight size={10} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
