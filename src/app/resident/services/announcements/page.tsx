import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({ where: { userId: s.user.id } });
  const rows = await prisma.announcement.findMany({ where: { hostelId: r.hostelId }, orderBy: { createdAt: "desc" }, take: 20 });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Announcements</h1>
      {rows.map(a => (
        <article key={a.id} className="card mt-3 p-4">
          <p className="font-medium">{a.title}</p>
          <p className="text-sm text-soft">{a.body}</p>
        </article>
      ))}
    </div>
  );
}
