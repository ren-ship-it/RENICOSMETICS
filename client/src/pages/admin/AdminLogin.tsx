import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Loader2, Eye, EyeOff, ArrowLeft, ArrowRight } from "lucide-react";
import AdminBrand from "@/components/AdminBrand";
import { useSEO } from "@/hooks/useSEO";
import "@/admin.css";

export default function AdminLogin() {
  useSEO({
    title: "Admin sign in",
    description: "Reni Cosmetics administration",
    noindex: true,
  });
  const [, navigate] = useLocation();
  const { user, loading, refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = trpc.adminAuth.login.useMutation();
  useEffect(() => {
    if (!loading && user?.role === "admin") navigate(user.mfaRequired && !user.mfaEnabled ? "/admin/security" : user.allowedAdminPages?.[0] ?? "/admin/security");
  }, [loading, user, navigate]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login.mutateAsync({
        email: email.trim(),
        password,
        code: mfaRequired ? code : undefined,
      });
      const session = await refresh();
      if (session.error) {
        setError("We could not verify your session right now. Wait a few minutes and try again.");
        return;
      }
      if (session.data?.role !== "admin") {
        setError(
          "Your sign-in could not be saved. Allow cookies for this site and try again."
        );
        return;
      }
      setPassword("");
      window.location.assign(session.data.mfaRequired && !session.data.mfaEnabled ? "/admin/security" : session.data.allowedAdminPages?.[0] ?? "/admin/security");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Sign-in failed. Please try again.";
      if (message === "MFA_REQUIRED") {
        setMfaRequired(true);
        setCode("");
      } else setError(message);
    }
  };
  return (
    <div className="admin-login">
      <section className="admin-login-editorial">
        <Link href="/" aria-label="Reni Cosmetics store">
          <AdminBrand variant="dark" />
        </Link>
        <div>
          <span className="admin-eyebrow">Behind the brand</span>
          <h1>
            The Reni
            <br />
            workspace.
          </h1>
          <p>
            Orders, products and customer care.
            <br />
            Every detail, in one place.
          </p>
        </div>
        <span className="admin-eyebrow">Reni Cosmetics · Administration</span>
      </section>
      <main className="admin-login-form">
        <div>
          <span className="admin-eyebrow">Private access</span>
          <h2>Welcome back.</h2>
          <p className="admin-muted" style={{ marginBottom: 30 }}>
            Sign in with your admin email and password.
          </p>
          <form
            onSubmit={submit}
            className="space-y-5"
            aria-busy={login.isPending}
          >
            <div>
              <label htmlFor="admin-email">Email address</label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                maxLength={254}
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  setMfaRequired(false);
                  setCode("");
                }}
              />
            </div>
            <div>
              <label htmlFor="admin-password">Password</label>
              <div className="admin-password-field">
                <input
                  id="admin-password"
                  type={visible ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  maxLength={200}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setVisible(v => !v)}
                  aria-label={visible ? "Hide password" : "Show password"}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {mfaRequired && (
              <div>
                <label htmlFor="admin-code">Authentication code</label>
                <input
                  id="admin-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  required
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
                />
                <p className="admin-muted">
                  Enter the six-digit code from your authenticator.
                </p>
              </div>
            )}
            {error && (
              <p role="alert" className="admin-error">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="admin-button w-full"
              disabled={login.isPending || (mfaRequired && code.length !== 6)}
            >
              {login.isPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : null}
              Sign in
              <ArrowRight size={15} />
            </button>
          </form>
          <Link href="/admin/forgot-password" className="inline-flex items-center gap-2 text-xs mt-5">
            Forgot your password? Reset it securely
            <ArrowRight size={13} />
          </Link>
          <p className="admin-muted" style={{ marginTop: 24, fontSize: 11 }}>
            Your email and password stay as you set them. A session may expire
            for security; signing in again uses the same credentials.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs mt-7"
          >
            <ArrowLeft size={13} />
            Back to the store
          </Link>
        </div>
      </main>
    </div>
  );
}
