"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NAV, can, type Permission } from "@/lib/rbac";
import type { Role } from "@prisma/client";
import { api } from "./providers";
import { Search } from "lucide-react";

type User = { name: string; role: Role; hostelId: string | null };

function NavLink({ href, label }: { href: string; label: string }) {
  const path = usePathname();
  const active = path === href || (href !== "/app" && path.startsWith(href));
  return (
    <Link
      href={href}
      className={`block rounded-xl px-3 py-2 text-sm ${active ? "bg-mute font-semibold" : "text-soft hover:bg-mute"}`}
    >
      {label}
    </Link>
  );
}

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Record<string, { id?: string; name?: string; title?: string; residentCode?: string; number?: string }[]>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmd(true);
      }
      if (e.key === "Escape") setCmd(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!cmd || q.length < 2) return;
    const t = setTimeout(() => {
      api<typeof results>(`/api/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => undefined);
    }, 150);
    return () => clearTimeout(t);
  }, [q, cmd]);

  useEffect(() => {
    const es = new EventSource("/api/events");
    return () => es.close();
  }, []);

  const sections = useMemo(() => {
    const vis = (p: Permission) => can(user.role, p);
    return {
      overview: vis(NAV.overview.permission),
      operations: NAV.operations.filter((i) => vis(i.permission)),
      finance: NAV.finance.filter((i) => vis(i.permission)),
      management: NAV.management.filter((i) => vis(i.permission)),
      insights: NAV.insights.filter((i) => vis(i.permission)),
      system: NAV.system.filter((i) => vis(i.permission)),
    };
  }, [user.role]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className={`border-r bg-elev p-4 ${open ? "block" : "hidden"} lg:block`}>
        <p className="px-3 text-xs font-bold tracking-[0.2em] text-brand">RENTIFY PG</p>
        <nav className="mt-6 space-y-5" aria-label="Main">
          {sections.overview ? (
            <div>
              <NavLink href="/app" label="Overview" />
            </div>
          ) : null}
          {sections.operations.length ? (
            <div>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-soft">Operations</p>
              {sections.operations.map((i) => (
                <NavLink key={i.href} {...i} />
              ))}
            </div>
          ) : null}
          {sections.finance.length ? (
            <div>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-soft">Finance</p>
              {sections.finance.map((i) => (
                <NavLink key={i.href} {...i} />
              ))}
            </div>
          ) : null}
          {sections.management.length ? (
            <div>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-soft">Management</p>
              {sections.management.map((i) => (
                <NavLink key={i.href} {...i} />
              ))}
            </div>
          ) : null}
          {sections.insights.length ? (
            <div>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-soft">Insights</p>
              {sections.insights.map((i) => (
                <NavLink key={i.href} {...i} />
              ))}
            </div>
          ) : null}
          {sections.system.length ? (
            <div>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-soft">System</p>
              {sections.system.map((i) => (
                <NavLink key={i.href} {...i} />
              ))}
            </div>
          ) : null}
        </nav>
      </aside>
      <div>
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b bg-elev/90 px-4 py-3 backdrop-blur">
          <button className="btn btn-ghost lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="Toggle menu">
            Menu
          </button>
          <button className="btn btn-ghost hidden items-center gap-2 text-soft sm:inline-flex" onClick={() => setCmd(true)}>
            <Search size={16} /> Search <kbd className="text-xs">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-soft">{user.name}</span>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                await fetch("/api/auth/session", { method: "DELETE" });
                router.push("/login");
              }}
            >
              Logout
            </button>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
      {cmd ? (
        <div className="fixed inset-0 z-50 bg-black/40 p-4" onClick={() => setCmd(false)}>
          <div className="card mx-auto mt-24 max-w-lg p-4" onClick={(e) => e.stopPropagation()}>
            <input autoFocus placeholder="Search residents, rooms, payments…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Global search" />
            <div className="mt-3 max-h-80 space-y-2 overflow-auto text-sm">
              {Object.entries(results).map(([k, items]) =>
                items?.length ? (
                  <div key={k}>
                    <p className="text-xs uppercase text-soft">{k}</p>
                    {items.map((item, idx) => (
                      <p key={item.id || idx}>{item.name || item.title || item.residentCode || item.number}</p>
                    ))}
                  </div>
                ) : null,
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
