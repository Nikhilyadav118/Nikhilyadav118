import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";

export default async function Page() {
  const s = await requireSession();
  const rows = await prisma.notification.findMany({ where: { userId: s.user.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <div>
      <PageHeader title="Notifications" />
      {rows.map(n => (
        <article key={n.id} className="card mb-2 p-4">
          <p className="font-medium">{n.title}</p>
          <p className="text-sm text-soft">{n.body}</p>
        </article>
      ))}
    </div>
  );
}
