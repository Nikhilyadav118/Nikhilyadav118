"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/providers";
import { AuthBrandPanel } from "@/components/auth-brand";

type AccountType = "owner" | "student";

export default function SignupForm() {
  const router = useRouter();
  const [role, setRole] = useState<AccountType>("owner");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    organizationName: "",
    hostelName: "",
    city: "",
    propertyCode: "",
  });

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const payload =
        role === "owner"
          ? {
              role,
              name: form.name,
              email: form.email,
              phone: form.phone,
              password: form.password,
              organizationName: form.organizationName,
              hostelName: form.hostelName,
              city: form.city,
            }
          : {
              role,
              name: form.name,
              email: form.email,
              phone: form.phone,
              password: form.password,
              propertyCode: form.propertyCode,
            };
      const data = await api<{ redirect: string; hostelCode?: string }>("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (data.hostelCode) {
        sessionStorage.setItem("rentify_hostel_code", data.hostelCode);
      }
      router.push(data.redirect || (role === "owner" ? "/app" : "/resident"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <AuthBrandPanel />
      <section className="flex items-center justify-center p-6">
        <form onSubmit={onSubmit} className="card w-full max-w-md p-8" aria-label="Sign up">
          <p className="text-sm font-semibold tracking-[0.18em] text-brand">RENTIFY PG</p>
          <h2 className="mt-3 font-display text-2xl font-semibold">Create your account</h2>
          <p className="mt-1 text-sm text-soft">Owners run a PG. Students join an existing property.</p>

          <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-mute p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={role === "owner"}
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${role === "owner" ? "bg-elev shadow-sm" : "text-soft"}`}
              onClick={() => setRole("owner")}
            >
              Property owner
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === "student"}
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${role === "student" ? "bg-elev shadow-sm" : "text-soft"}`}
              onClick={() => setRole("student")}
            >
              Student
            </button>
          </div>

          <div className="mt-5 space-y-3">
            <div>
              <label htmlFor="name">Full name</label>
              <input id="name" className="mt-1" value={form.name} onChange={(e) => set("name", e.target.value)} required />
            </div>
            <div>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" className="mt-1" value={form.email} onChange={(e) => set("email", e.target.value)} required />
            </div>
            <div>
              <label htmlFor="phone">Phone</label>
              <input id="phone" className="mt-1" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </div>
            {role === "owner" ? (
              <>
                <div>
                  <label htmlFor="org">Organisation / business</label>
                  <input id="org" className="mt-1" value={form.organizationName} onChange={(e) => set("organizationName", e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="hostel">PG / hostel name</label>
                  <input id="hostel" className="mt-1" value={form.hostelName} onChange={(e) => set("hostelName", e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="city">City</label>
                  <input id="city" className="mt-1" value={form.city} onChange={(e) => set("city", e.target.value)} />
                </div>
              </>
            ) : (
              <div>
                <label htmlFor="code">Property code</label>
                <input
                  id="code"
                  className="mt-1"
                  value={form.propertyCode}
                  onChange={(e) => set("propertyCode", e.target.value)}
                  placeholder="Ask your owner (e.g. RD)"
                  required
                />
                <p className="mt-1 text-xs text-soft">Demo property code: RD</p>
              </div>
            )}
            <div>
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="mt-1" value={form.password} onChange={(e) => set("password", e.target.value)} minLength={8} required />
            </div>
            <div>
              <label htmlFor="confirm">Confirm password</label>
              <input id="confirm" type="password" className="mt-1" value={form.confirm} onChange={(e) => set("confirm", e.target.value)} minLength={8} required />
            </div>
            {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
            <button className="btn btn-primary w-full" disabled={loading} type="submit">
              {loading ? "Creating account…" : role === "owner" ? "Create owner account" : "Join as student"}
            </button>
            <p className="text-center text-sm text-soft">
              Already have an account?{" "}
              <a className="font-semibold text-brand" href="/login">
                Login
              </a>
            </p>
          </div>
        </form>
      </section>
    </main>
  );
}
