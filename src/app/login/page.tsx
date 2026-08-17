"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("demo@myme.studio");
  const [password, setPassword] = useState("myme-demo-2026");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const google = Boolean(process.env.NEXT_PUBLIC_GOOGLE_AUTH);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      if (mode === "register") {
        const response = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
      }
      const result = await signIn("credentials", { email, password, redirect: false, callbackUrl: "/dashboard" });
      if (result?.error) throw new Error("Invalid email or password");
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-[min(480px,calc(100%-2rem))] flex-col justify-center gap-8 py-12">
      <Logo />
      <div>
        <h1 className="display text-5xl">Enter the studio.</h1>
        <p className="mt-2 text-mist">Email authentication, sessions, and optional Google sign-in.</p>
      </div>
      <form onSubmit={onSubmit} className="glass space-y-4 rounded-3xl p-6">
        {mode === "register" && (
          <label className="block text-sm">
            Name
            <input className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label className="block text-sm">
          Email
          <input className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="block text-sm">
          Password
          <input className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
        </Button>
        {google && (
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
          >
            Continue with Google
          </Button>
        )}
        <button type="button" className="w-full text-sm text-mist" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Need an account?" : "Have an account?"}
        </button>
        <p className="text-xs text-mist">Demo director: demo@myme.studio / myme-demo-2026</p>
      </form>
    </main>
  );
}
