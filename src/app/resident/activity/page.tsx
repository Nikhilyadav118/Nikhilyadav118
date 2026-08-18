import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { format } from "date-fns";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({ where: { userId: s.user.id } });
  const rows = await prisma.activityLog.findMany({
    where: { hostelId: r.hostelId, OR: [{ actorId: s.user.id }, { entityId: r.id }] },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Activity</h1>
      <ul className="mt-4 space-y-2">
        {rows.map(a => (
          <li key={a.id} className="card p-4 text-sm">
            {a.message}
            <div className="text-xs text-soft">{format(a.createdAt, "d MMM, h:mm a")}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
