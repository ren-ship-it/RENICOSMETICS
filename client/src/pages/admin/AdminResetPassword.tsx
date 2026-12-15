import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import AdminBrand from "@/components/AdminBrand";
import { trpc } from "@/lib/trpc";
import { usePrivateResetPage } from "@/hooks/usePrivateResetPage";
import { useSEO } from "@/hooks/useSEO";
import "@/admin.css";

function resetTokenFromUrl(): string {
  return new URLSearchParams(window.location.search).get("token") ?? "";
}

export default function AdminResetPassword() {
  useSEO({
    title: "Admin password reset",
    description: "Private Reni Cosmetics administrator password reset.",
    noindex: true,
  });
  usePrivateResetPage();

  const [token] = useState(resetTokenFromUrl);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reset = trpc.adminAuth.resetPassword.useMutation();
  const done = reset.isSuccess;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("This recovery link is invalid or incomplete. Request a new one from the sign-in page.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    try {
      await reset.mutateAsync({ token, password });
      setPassword("");
      setConfirm("");
      window.history.replaceState({}, document.title, "/admin/reset-password");
    } catch (err) {
      setError(err instanceof Error ? err.message : "This reset link is invalid, expired or has already been used.");
    }
  };

  return (
    <div className="admin-login" data-testid="admin-reset-password-page">
      <section className="admin-login-editorial">
        <Link href="/" aria-label="Reni Cosmetics store"><AdminBrand variant="dark" /></Link>
        <div>
          <span className="admin-eyebrow">Private access</span>
          <h1>Choose a new<br />password.</h1>
          <p>Your password is changed only after you submit this private form.</p>
        </div>
        <span className="admin-eyebrow">Reni Cosmetics · Administration</span>
      </section>
      <main className="admin-login-form">
        <div>
          <span className="admin-eyebrow">One-time recovery</span>
          <h2>Set a new password.</h2>
          {done ? (
            <div data-testid="admin-reset-password-success">
              <CheckCircle2 size={34} aria-hidden="true" style={{ color: "#6B7A3E", marginBottom: 18 }} />
              <p className="admin-muted" style={{ marginBottom: 24 }}>
                Your password has been reset. Existing admin sessions have been signed out. Sign in with your new password.
              </p>
              <Link href="/admin/login" className="admin-button inline-flex items-center gap-2">
                Go to sign in <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5" aria-busy={reset.isPending}>
              <div>
                <label htmlFor="admin-new-password">New password</label>
                <div className="admin-password-field">
                  <input
                    id="admin-new-password"
                    type={visible ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={200}
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                  />
                  <button type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? "Hide password" : "Show password"}>
                    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <p className="admin-muted" style={{ marginTop: 8, fontSize: 11 }}>Use at least 8 characters, including a letter and a number.</p>
              </div>
              <div>
                <label htmlFor="admin-confirm-password">Confirm new password</label>
                <input
                  id="admin-confirm-password"
                  type={visible ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={200}
                  value={confirm}
                  onChange={event => setConfirm(event.target.value)}
                />
              </div>
              {error && <p role="alert" className="admin-error">{error}</p>}
              <button type="submit" className="admin-button w-full" disabled={reset.isPending} data-testid="admin-reset-password-submit">
                {reset.isPending ? <Loader2 size={15} className="animate-spin" /> : null}
                Save new password <ArrowRight size={15} />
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
