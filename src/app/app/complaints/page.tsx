import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const rows = await prisma.complaint.findMany({ where: { resident: { hostelId: hid } }, include: { resident: { include: { user: true } }, comments: true }, orderBy: { createdAt: "desc" } });
  return (
    <div>
      <PageHeader title="Complaints" />
      {rows.map((r) => (
        <article key={r.id} className="card mb-3 p-4">
          <div className="flex justify-between"><p className="font-medium">{r.title}</p><StatusBadge>{r.status}</StatusBadge></div>
          <p className="text-sm text-soft">{r.category} · {r.resident.user.name}</p>
          <p className="mt-2 text-sm">{r.description}</p>
          <div className="mt-3">
            <JsonForm url="/api/complaints" method="PATCH" extra={{ id: r.id }} fields={[
              { name: "status", label: "Status", options: ["OPEN","ASSIGNED","IN_PROGRESS","RESOLVED","CLOSED"] },
              { name: "priority", label: "Priority", options: ["LOW","MEDIUM","HIGH","URGENT"] },
              { name: "comment", label: "Comment" },
            ]} />
          </div>
        </article>
      ))}
    </div>
  );
}
