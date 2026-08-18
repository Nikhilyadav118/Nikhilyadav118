import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import Link from "next/link";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await requireSession().catch(() => null);
  if (!s) redirect("/login");
  return (
    <div className="mx-auto min-h-screen max-w-lg">
      <header className="flex items-center justify-between px-4 py-3">
        <p className="text-xs font-bold tracking-[0.2em] text-brand">RENTIFY PG · SECURITY</p>
        <form action={async () => { "use server"; const { destroySession } = await import("@/lib/auth"); await destroySession(); redirect("/login"); }}>
          <button className="text-sm">Logout</button>
        </form>
      </header>
      <nav className="flex gap-2 overflow-auto px-4 text-sm">
        <Link className="btn btn-ghost" href="/security">Scan</Link>
        <Link className="btn btn-ghost" href="/security/presence">Who&apos;s in</Link>
        <Link className="btn btn-ghost" href="/security/visitors">Visitors</Link>
        <Link className="btn btn-ghost" href="/security/parking">Bikes</Link>
      </nav>
      <div className="p-4">{children}</div>
    </div>
  );
}
