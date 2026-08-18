import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const rows = await prisma.maintenanceRequest.findMany({ where: { hostelId: hid }, include: { resident: { include: { user: true } }, comments: true }, orderBy: { createdAt: "desc" } });
  const staff = await prisma.user.findMany({ where: { role: { in: ["MAINTENANCE_STAFF","CLEANING_STAFF","WARDEN"] }, hostelId: hid } });
  return (
    <div>
      <PageHeader title="Maintenance" />
      <div className="space-y-3">
        {rows.map((r) => (
          <article key={r.id} className="card p-4">
            <div className="flex justify-between gap-2">
              <div>
                <p className="font-medium">{r.title}</p>
                <p className="text-sm text-soft">{r.category} · {r.resident?.user.name}</p>
              </div>
              <StatusBadge>{r.status}</StatusBadge>
            </div>
            <p className="mt-2 text-sm">{r.description}</p>
            <div className="mt-3">
              <JsonForm url="/api/maintenance" method="PATCH" extra={{ id: r.id }} fields={[
                { name: "status", label: "Status", options: ["OPEN","ASSIGNED","IN_PROGRESS","WAITING","COMPLETED","CANCELLED"] },
                { name: "assignedToId", label: "Assign", options: ["", ...staff.map(u => u.id)] },
                { name: "comment", label: "Comment" },
              ]} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
