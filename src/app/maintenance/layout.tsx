import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await requireSession().catch(() => null);
  if (!s) redirect("/login");
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-4 py-3">
        <p className="text-xs font-bold tracking-[0.2em] text-brand">RENTIFY PG · MAINTENANCE</p>
        <form action={async () => { "use server"; const { destroySession } = await import("@/lib/auth"); await destroySession(); redirect("/login"); }}>
          <button>Logout</button>
        </form>
      </header>
      <div className="p-4">{children}</div>
    </div>
  );
}
