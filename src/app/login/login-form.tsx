"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/components/providers";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [identifier, setIdentifier] = useState("admin@rentify.test");
  const [password, setPassword] = useState("Demo@1234");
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
      <section className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#5b4dff55,transparent_40%),radial-gradient(circle_at_80%_80%,#14b8a644,transparent_40%)]" />
        <div className="relative">
          <p className="text-sm font-semibold tracking-[0.2em] text-white/70">RENTIFY PG</p>
          <h1 className="mt-6 max-w-md font-display text-5xl font-semibold leading-tight">
            Smart PG Management. Simple Living.
          </h1>
          <p className="mt-4 max-w-sm text-white/70">Everything in your PG, in one place.</p>
        </div>
        <ul className="relative space-y-3 text-sm text-white/80">
          <li>Live occupancy, attendance and gate movement</li>
          <li>Food, rent, visitors, parking and maintenance</li>
          <li>QR workflows for security in seconds</li>
        </ul>
      </section>
      <section className="flex items-center justify-center p-6">
        <form onSubmit={onSubmit} className="card w-full max-w-md p-8" aria-label="Login">
          <p className="text-sm font-semibold tracking-[0.18em] text-brand">RENTIFY PG</p>
          <h2 className="mt-3 font-display text-2xl font-semibold">Welcome back</h2>
          <p className="mt-1 text-sm text-soft">Sign in to your property workspace.</p>
          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="id">Email / Phone</label>
              <input id="id" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="mt-1" />
            </div>
            {otpSent ? (
              <div>
                <label htmlFor="code">One-time code</label>
                <input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
              </div>
            ) : (
              <div>
                <label htmlFor="password">Password</label>
                <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" />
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
                    await api("/api/auth/otp", { method: "POST", body: JSON.stringify({ identifier }) });
                    setOtpSent(true);
                  } else setOtpSent(false);
                }}
              >
                {otpSent ? "Use password" : "Use OTP"}
              </button>
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}
