import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { homeForRole } from "@/lib/rbac";

export default async function Home() {
  const s = await getSession();
  if (!s) redirect("/login");
  redirect(homeForRole(s.user.role));
}
