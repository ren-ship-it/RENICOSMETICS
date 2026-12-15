import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import AdminBrand from "@/components/AdminBrand";
import { trpc } from "@/lib/trpc";
import { usePrivateResetPage } from "@/hooks/usePrivateResetPage";
import { useSEO } from "@/hooks/useSEO";
import "@/admin.css";

export default function AdminForgotPassword() {
  useSEO({
    title: "Admin password recovery",
    description: "Private Reni Cosmetics administrator recovery.",
    noindex: true,
  });
  usePrivateResetPage();

  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = trpc.adminAuth.requestPasswordReset.useMutation();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await request.mutateAsync({ email: email.trim() });
      setSubmitted(true);
      setEmail("");
    } catch {
      setError("We could not process that request right now. Please wait a few minutes and try again.");
    }
  };

  return (
    <div className="admin-login" data-testid="admin-forgot-password-page">
      <section className="admin-login-editorial">
        <Link href="/" aria-label="Reni Cosmetics store"><AdminBrand variant="dark" /></Link>
        <div>
          <span className="admin-eyebrow">Private access</span>
          <h1>Secure<br />recovery.</h1>
          <p>Request a one-time link to reset an existing Reni administration password.</p>
        </div>
        <span className="admin-eyebrow">Reni Cosmetics · Administration</span>
      </section>
      <main className="admin-login-form">
        <div>
          <span className="admin-eyebrow">Password recovery</span>
          <h2>Reset your password.</h2>
          {submitted ? (
            <div data-testid="admin-recovery-request-success">
              <p className="admin-muted" style={{ marginBottom: 24 }}>
                If an eligible administration account uses that email address, a one-time recovery link has been sent. Check your inbox and use the link within one hour.
              </p>
              <Link href="/admin/login" className="admin-button inline-flex items-center gap-2">
                Return to sign in <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5" aria-busy={request.isPending}>
              <div>
                <label htmlFor="admin-recovery-email">Admin email address</label>
                <input
                  id="admin-recovery-email"
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                />
              </div>
              {error && <p role="alert" className="admin-error">{error}</p>}
              <button type="submit" className="admin-button w-full" disabled={request.isPending} data-testid="admin-recovery-request-submit">
                {request.isPending ? <Loader2 size={15} className="animate-spin" /> : null}
                Email recovery link <ArrowRight size={15} />
              </button>
            </form>
          )}
          <Link href="/admin/login" className="inline-flex items-center gap-2 text-xs mt-7">
            <ArrowLeft size={13} /> Back to sign in
          </Link>
        </div>
      </main>
    </div>
  );
}
