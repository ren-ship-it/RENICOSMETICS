import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import AnnouncementBar from "@/components/AnnouncementBar";
import HeroSection from "@/components/HeroSection";
import ShopGrid from "@/components/ShopGrid";
import FourFormulaComparison from "@/components/FourFormulaComparison";
import AtelierHomeSections from "@/components/AtelierHomeSections";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";

export default function Home() {
  const { data: managedHome } = trpc.contentWorkspace.publicSurface.useQuery({ surface: "home", resourceKey: "global" });
  useSEO({
    title: managedHome?.seoTitle || "Reni Cosmetics | Considered Cosmetic Skincare",
    description: managedHome?.seoDescription || "Explore Reni Cosmetics' considered four-product Phase 1 routine, with clear formula information, practical use guidance and Australian shipping details.",
    url: "/",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <PageErrorBoundary pageName="Home">
      <div className="min-h-screen atelier-canvas">
        <AnnouncementBar />
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div>
          <HeroSection campaign={managedHome ?? undefined} />
          <section className="atelier-proof-strip" aria-label="Collection principles">
            <div><strong>Clear formulation information</strong><span>Know what you are choosing.</span></div>
            <div><strong>A defined routine</strong><span>Know where each step belongs.</span></div>
            <div><strong>Airless pump collection</strong><span>Formats and sizes shown clearly.</span></div>
          </section>
          <ShopGrid />
          <FourFormulaComparison />
          <AtelierHomeSections managedContent={managedHome ?? undefined} />
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
