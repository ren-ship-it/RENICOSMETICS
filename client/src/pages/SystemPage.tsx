import { useEffect } from "react";
import { Link } from "wouter";
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useSEO } from "@/hooks/useSEO";

const PROTOCOL = {
  am: [
    { step: 1, product: "neurovectrix-core", note: "Apply to expression lines. Allow 60 seconds to absorb." },
    { step: 2, product: "receptorlift", note: "Apply to the face and neck. Press in with gentle upward motions." },
    { step: 3, product: "dermashield", note: "Final moisturising step. Follow with SPF in the daytime." },
  ],
  pm: [
    { step: 1, product: "neurovectrix-core", note: "Apply to expression lines. Allow 60 seconds to absorb." },
    { step: 2, product: "stressdefense", note: "Apply to the face and neck. PM only." },
    { step: 3, product: "dermashield", note: "Final moisturising step for the PM routine." },
  ],
};

function ProtocolCard({
  p,
  step,
  note,
}: {
  p: { slug: string; image: string; name: string; tagline: string };
  step: number;
  note: string;
}) {
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-7 h-7 flex items-center justify-center text-xs font-medium"
          style={{ background: "#2D2C2C", color: "#EAEADF" }}
        >
          {step}
        </div>
        <div className="h-px flex-1" style={{ background: "rgba(45,44,44,0.12)" }} />
      </div>
      <Link href={`/products/${p.slug}`} className="block product-card group">
        <div className="reni-packshot-frame" style={{ aspectRatio: "1" }}>
          <img src={p.image} alt={p.name} className="reni-packshot product-card-img w-full h-full object-contain p-6" />
        </div>
        <div className="p-4" style={{ background: "#FAFAF7" }}>
          <div className="font-display text-sm font-medium" style={{ color: "#2D2C2C" }}>{p.name}</div>
          <div className="text-xs mt-0.5 mb-2" style={{ color: "rgba(45,44,44,0.5)" }}>{p.tagline}</div>
          <p className="text-xs italic" style={{ color: "rgba(45,44,44,0.45)" }}>{note}</p>
        </div>
      </Link>
    </div>
  );
}

export default function SystemPage() {
  useSEO({
    title: "The Reni System",
    description: "A considered AM and PM cosmetic routine for the four current Reni Cosmetics Phase 1 products, with clear application order and product guidance.",
    url: "/system",
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const { products } = useStorefrontProducts();
  const getProduct = (id: string) => products.find(p => p.id === id);

  const renderProtocol = (entries: typeof PROTOCOL.am, suffix: "am" | "pm") => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {entries.map(({ step, product: pid, note }) => {
        const p = getProduct(pid);
        if (!p) return null;
        return <ProtocolCard key={pid + suffix} p={p} step={step} note={note} />;
      })}
    </div>
  );

  return (
    <div className="min-h-screen reni-customer-legacy-page reni-system-page" style={{ background: "#F8F9F8" }}>
      <Navbar />
        <main id="main-content" tabIndex={-1}>

      <div className="pt-28 pb-10" style={{ background: "#2D2C2C" }}>
        <div className="container">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-px" style={{ background: "rgba(234,234,223,0.3)" }} />
            <span className="text-xs tracking-widest uppercase font-medium" style={{ color: "rgba(234,234,223,0.45)" }}>The Protocol</span>
          </div>
          <h1 className="font-display font-light mb-4" style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", color: "#EAEADF" }}>
            The Reni AM and PM<br />Cosmetic Routine
          </h1>
          <p className="text-sm max-w-xl leading-relaxed" style={{ color: "rgba(234,234,223,0.55)" }}>
            Four current Phase 1 products with a clear AM and PM application order. Review each product's current ingredient-information status and use guidance before adding it to your routine.
          </p>
        </div>
      </div>

      <div className="container py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
          {[
            { title: "Clear Product Roles", body: "Each Phase 1 product has a defined place in the AM or PM routine, making the current collection easier to navigate." },
            { title: "Ingredient Information", body: "Each current product page states ingredient-information availability, key ingredient context and practical application directions." },
            { title: "Designed for a Simple Order", body: "The routine provides a straightforward application sequence. Introduce new products gradually and allow each layer to settle." },
          ].map(c => (
            <div key={c.title} className="p-6" style={{ background: "#EAEADF" }}>
              <h3 className="font-display text-lg font-medium mb-3" style={{ color: "#2D2C2C" }}>{c.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(45,44,44,0.6)" }}>{c.body}</p>
            </div>
          ))}
        </div>

        <div className="mb-16">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-10 h-10 flex items-center justify-center" style={{ background: "#EAEADF" }}>
              <span className="text-xs font-medium tracking-widest uppercase" style={{ color: "#2D2C2C" }}>AM</span>
            </div>
            <h2 className="font-display text-2xl font-light" style={{ color: "#2D2C2C" }}>Morning Routine</h2>
          </div>
          {renderProtocol(PROTOCOL.am, "am")}
        </div>

        <div className="mb-16">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-10 h-10 flex items-center justify-center" style={{ background: "#2D2C2C" }}>
              <span className="text-xs font-medium tracking-widest uppercase" style={{ color: "#EAEADF" }}>PM</span>
            </div>
            <h2 className="font-display text-2xl font-light" style={{ color: "#2D2C2C" }}>Evening Routine</h2>
          </div>
          {renderProtocol(PROTOCOL.pm, "pm")}
        </div>

        <div className="p-8 flex flex-col md:flex-row md:items-center justify-between gap-6" style={{ background: "#2D2C2C" }}>
          <div>
            <h3 className="font-display text-xl font-light mb-2" style={{ color: "#EAEADF" }}>Start the System</h3>
            <p className="text-xs" style={{ color: "rgba(234,234,223,0.5)" }}>All four Phase 1 products are available now.</p>
          </div>
          <Link href="/shop" className="btn-reni-cream flex-shrink-0">Shop the System</Link>
        </div>
      </div>

      </main>
        <Footer />
    </div>
  );
}
