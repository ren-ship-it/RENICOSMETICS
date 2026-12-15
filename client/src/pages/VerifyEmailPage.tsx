import { useEffect, useState } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import { useSEO } from "@/hooks/useSEO";
import { trpc } from "@/lib/trpc";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

const OBSIDIAN = "#2D2C2C";
const ALABASTER = "#FAFAF7";
const SAGE = "#6B7A3E";

export default function VerifyEmailPage() {
  useSEO({ title: "Verify Email", description: "Verify your Reni Cosmetics email address.", url: "/verify-email", noindex: true });
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const verify = trpc.customerAuth.verifyEmail.useMutation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    setToken(t);
    setReady(true);
  }, []);

  // Auto-submit as soon as the token is available.
  useEffect(() => {
    if (ready && token && !verify.isSuccess && !verify.isError && !verify.isPending) {
      verify.mutate({ token });
    }
  }, [ready, token]);

  return (
    <PageErrorBoundary pageName="Verify Email">
      <div className="min-h-screen" style={{ background: ALABASTER }}>
        <Navbar />
        <main id="main-content" tabIndex={-1}>
        <div className="pt-36 pb-16" style={{ background: OBSIDIAN }}>
          <div className="container max-w-3xl">
            <span className="text-[10px] tracking-[0.22em] uppercase font-medium" style={{ color: "rgba(234,234,223,0.4)" }}>Account</span>
            <h1 className="font-display font-light mt-3" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", color: "#EAEADF" }}>Email Verification</h1>
          </div>
        </div>

        <div className="container max-w-md py-16 text-center">
          {/* Loading state */}
          {(verify.isPending || (!ready)) && (
            <div className="flex flex-col items-center gap-4">
              <Loader2 size={32} className="animate-spin" style={{ color: SAGE }} />
              <p className="text-sm" style={{ color: "rgba(45,44,44,0.6)" }}>Verifying your email address...</p>
            </div>
          )}

          {/* Success */}
          {verify.isSuccess && (
            <div className="flex flex-col items-center gap-4">
              <CheckCircle2 size={40} style={{ color: SAGE }} />
              <h2 className="font-display text-xl font-light" style={{ color: OBSIDIAN }}>Email Verified</h2>
              <p className="text-sm" style={{ color: "rgba(45,44,44,0.65)" }}>
                Your email address has been confirmed. Sign in to access your account.
              </p>
              <Link href="/account">
                <span className="inline-block mt-2 px-6 py-3 text-[11px] tracking-widest uppercase font-semibold cursor-pointer hover:opacity-80 transition-opacity" style={{ background: OBSIDIAN, color: ALABASTER }}>
                  Go to My Account
                </span>
              </Link>
            </div>
          )}

          {/* Error: invalid/expired token */}
          {verify.isError && (
            <div className="flex flex-col items-center gap-4">
              <XCircle size={40} style={{ color: "#b3261e" }} />
              <h2 className="font-display text-xl font-light" style={{ color: OBSIDIAN }}>Link Expired</h2>
              <p className="text-sm" style={{ color: "rgba(45,44,44,0.65)" }}>
                This verification link is invalid or has expired. You can request a new one from your account page.
              </p>
              <Link href="/account">
                <span className="inline-block mt-2 px-6 py-3 text-[11px] tracking-widest uppercase font-semibold cursor-pointer hover:opacity-80 transition-opacity" style={{ background: OBSIDIAN, color: ALABASTER }}>
                  Request New Link
                </span>
              </Link>
            </div>
          )}

          {/* No token in URL */}
          {ready && !token && !verify.isPending && (
            <div className="flex flex-col items-center gap-4">
              <XCircle size={40} style={{ color: "#b3261e" }} />
              <p className="text-sm" style={{ color: "rgba(45,44,44,0.65)" }}>
                No verification token found. Please use the link from your verification email.
              </p>
              <Link href="/account">
                <span className="inline-block mt-2 px-6 py-3 text-[11px] tracking-widest uppercase font-semibold cursor-pointer hover:opacity-80 transition-opacity" style={{ background: OBSIDIAN, color: ALABASTER }}>
                  Back to Account
                </span>
              </Link>
            </div>
          )}
        </div>
        </main>
        <Footer />
      </div>
    </PageErrorBoundary>
  );
}
