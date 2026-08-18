"use client";

import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { api } from "@/components/providers";
import { Suspense } from "react";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        className="card w-full max-w-md p-8"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/auth/reset", {
              method: "POST",
              body: JSON.stringify({ token: params.get("token"), password }),
            });
            router.push("/login");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Reset failed");
          }
        }}
      >
        <h1 className="font-display text-2xl font-semibold">Choose a new password</h1>
        <label className="mt-6 block" htmlFor="pw">New password</label>
        <input id="pw" type="password" className="mt-1" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
        <button className="btn btn-primary mt-4 w-full" type="submit">Update password</button>
      </form>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
