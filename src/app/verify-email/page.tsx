"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { api } from "@/components/providers";

function Verify() {
  const token = useSearchParams().get("token");
  const [msg, setMsg] = useState("Verifying…");
  useEffect(() => {
    if (!token) return;
    api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) })
      .then(() => setMsg("Email verified. You can sign in."))
      .catch((e) => setMsg(e.message));
  }, [token]);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card p-8 text-center">
        <p>{msg}</p>
        <a className="mt-4 inline-block text-brand" href="/login">Go to login</a>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}
