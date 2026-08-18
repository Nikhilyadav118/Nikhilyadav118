import { requireSession } from "@/lib/auth";
import { guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { format } from "date-fns";

export default async function Page() {
  const s = await requireSession();
  guard(s.user, "audit:read");
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: true } });
  return (
    <div>
      <PageHeader title="Audit logs" subtitle="Immutable administrative history." />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-soft"><th className="p-3">When</th><th>User</th><th>Action</th><th>Module</th><th>Entity</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-t">
                <td className="p-3">{format(r.createdAt, "d MMM HH:mm")}</td>
                <td>{r.user?.name}</td>
                <td>{r.action}</td>
                <td>{r.module}</td>
                <td>{r.entity} {r.entityId.slice(0,8)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
