import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { format } from "date-fns";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const rows = await prisma.activityLog.findMany({ where: { hostelId: hid }, orderBy: { createdAt: "desc" }, take: 80 });
  return (
    <div>
      <PageHeader title="Activity" />
      <ol className="space-y-3">
        {rows.map(r => (
          <li key={r.id} className="card flex gap-4 p-4 text-sm">
            <span className="w-16 text-soft">{format(r.createdAt, "HH:mm")}</span>
            <div>
              <p>{r.message}</p>
              <p className="text-xs text-soft">{r.type}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
