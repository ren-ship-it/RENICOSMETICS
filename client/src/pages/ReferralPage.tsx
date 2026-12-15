import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useSEO } from "@/hooks/useSEO";
export default function ReferralPage() {
  useSEO({
    title: "Referral programme",
    description: "An update on the Reni referral programme.",
    url: "/referral",
  });
  return (
    <>
      <Navbar />
        <main id="main-content" tabIndex={-1}>
      <div className="max-w-2xl mx-auto px-6 py-32 text-[#2D2C2C]">
        <p className="text-xs tracking-widest uppercase mb-4">Reni Cosmetics</p>
        <h1 className="text-4xl mb-6">Referral programme update</h1>
        <p className="mb-4">
          New referral links are temporarily unavailable while we update the
          programme.
        </p>
        <p className="mb-8">
          If you have an existing referral or reward, please contact us so we
          can review it with you.
        </p>
        <Link href="/contact" className="underline mr-6">
          Contact customer support
        </Link>
        <Link href="/shop" className="underline">
          Continue shopping
        </Link>
      </div>
      </main>
        <Footer />
    </>
  );
}
