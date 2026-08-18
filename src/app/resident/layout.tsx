import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import Link from "next/link";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await requireSession().catch(() => null);
  if (!s) redirect("/login");
  if (s.user.role !== "RESIDENT") redirect("/app");
  return (
    <div className="mx-auto min-h-screen max-w-lg pb-24">
      <header className="flex items-center justify-between px-4 py-3">
        <p className="text-xs font-bold tracking-[0.2em] text-brand">RENTIFY PG</p>
        <form action={async () => {
          "use server";
          const { destroySession } = await import("@/lib/auth");
          await destroySession();
          redirect("/login");
        }}>
          <button className="text-sm text-soft">Logout</button>
        </form>
      </header>
      <div className="px-4">{children}</div>
      <nav className="fixed bottom-0 left-0 right-0 mx-auto flex max-w-lg justify-around border-t bg-elev py-3 text-xs">
        {[
          ["/resident", "Home"],
          ["/resident/activity", "Activity"],
          ["/resident/services", "Services"],
          ["/resident/payments", "Payments"],
          ["/resident/profile", "Profile"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="text-soft">
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
