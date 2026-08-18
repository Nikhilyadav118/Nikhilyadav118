import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { can, homeForRole } from "@/lib/rbac";
import { AppShell } from "@/components/app-shell";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await requireSession().catch(() => null);
  if (!session) redirect("/login");
  if (!can(session.user.role, "dashboard:manage")) {
    redirect(homeForRole(session.user.role));
  }
  return <AppShell user={session.user}>{children}</AppShell>;
}
