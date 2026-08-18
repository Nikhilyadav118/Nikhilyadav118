"use client";

import { useState } from "react";
import { api } from "@/components/providers";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        className="card w-full max-w-md p-8"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            await api("/api/auth/forgot", { method: "POST", body: JSON.stringify({ email }) });
            setDone(true);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not send reset");
          }
        }}
      >
        <h1 className="font-display text-2xl font-semibold">Reset password</h1>
        <p className="mt-1 text-sm text-soft">We’ll send a reset link if the account exists.</p>
        <label className="mt-6 block" htmlFor="email">Email</label>
        <input id="email" type="email" className="mt-1" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
        {done ? <p className="mt-2 text-sm text-ok">If that email is registered, a reset link is on its way.</p> : null}
        <button className="btn btn-primary mt-4 w-full" type="submit">Send reset link</button>
        <a className="mt-4 block text-center text-sm text-brand" href="/login">Back to login</a>
      </form>
    </main>
  );
}
