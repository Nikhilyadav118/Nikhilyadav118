"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/components/providers";
import { AuthBrandPanel } from "@/components/auth-brand";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ redirect: string }>(otpSent ? "/api/auth/otp" : "/api/auth/session", {
        method: "POST",
        body: JSON.stringify(otpSent ? { identifier, code, remember } : { identifier, password, remember }),
      });
      router.push(params.get("next") || data.redirect || "/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <AuthBrandPanel />
      <section className="flex items-center justify-center p-6">
        <form onSubmit={onSubmit} className="card w-full max-w-md p-8" aria-label="Login">
          <p className="text-sm font-semibold tracking-[0.18em] text-brand">RENTIFY PG</p>
          <h2 className="mt-3 font-display text-2xl font-semibold">Welcome back</h2>
          <p className="mt-1 text-sm text-soft">Sign in as a property owner, staff member, or student.</p>
          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="id">Email / Phone</label>
              <input
                id="id"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1"
                placeholder="you@email.com"
                required
              />
            </div>
            {otpSent ? (
              <div>
                <label htmlFor="code">One-time code</label>
                <input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" required />
              </div>
            ) : (
              <div>
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="w-auto" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember session
            </label>
            {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
            <button className="btn btn-primary w-full" disabled={loading} type="submit">
              {loading ? "Signing in…" : "Login"}
            </button>
            <div className="flex justify-between text-sm">
              <a className="text-brand" href="/forgot-password">Forgot password?</a>
              <button
                type="button"
                className="text-soft"
                onClick={async () => {
                  setError(null);
                  if (!otpSent) {
                    if (!identifier.trim()) {
                      setError("Enter your email or phone first.");
                      return;
                    }
                    try {
                      await api("/api/auth/otp", { method: "POST", body: JSON.stringify({ identifier }) });
                      setOtpSent(true);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not send code");
                    }
                  } else setOtpSent(false);
                }}
              >
                {otpSent ? "Use password" : "Use OTP"}
              </button>
            </div>
            <p className="text-center text-sm text-soft">
              New here?{" "}
              <a className="font-semibold text-brand" href="/signup">
                Create an account
              </a>
            </p>
            <button
              type="button"
              className="w-full text-center text-xs text-soft"
              onClick={() => {
                setIdentifier("admin@rentify.test");
                setPassword("Demo@1234");
              }}
            >
              Fill demo admin login
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
