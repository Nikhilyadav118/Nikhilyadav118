import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, MetricCard } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function VisitorsPage() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const start = new Date(); start.setHours(0,0,0,0);
  const visitors = await prisma.visitor.findMany({ where: { hostelId: hid, entryTime: { gte: start } }, include: { resident: { include: { user: true } } }, orderBy: { entryTime: "desc" } });
  const residents = await prisma.resident.findMany({ where: { hostelId: hid, deletedAt: null }, include: { user: true } });
  return (
    <div>
      <PageHeader title="Visitors" />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <MetricCard label="Today" value={visitors.length} />
        <MetricCard label="Inside" value={visitors.filter(v => !v.exitTime).length} />
        <MetricCard label="Overdue" value={visitors.filter(v => !v.exitTime && Date.now()-v.entryTime.getTime()>4*3600000).length} />
      </div>
      <div className="card mb-6 p-5">
        <JsonForm url="/api/visitors" extra={{ action: "in" }} fields={[
          { name: "residentId", label: "Resident", options: residents.map(r => r.id) },
          { name: "name", label: "Visitor name" },
          { name: "phone", label: "Phone" },
          { name: "purpose", label: "Purpose" },
        ]} />
      </div>
      <div className="space-y-2">
        {visitors.map(v => (
          <form key={v.id} className="card flex items-center justify-between p-4 text-sm" action={async () => {
            "use server";
            const { checkOutVisitor } = await import("@/lib/domain");
            const { requireSession } = await import("@/lib/auth");
            const session = await requireSession();
            await checkOutVisitor(session.user, v.id);
          }}>
            <div>
              <p className="font-medium">{v.name} → {v.resident.user.name}</p>
              <p className="text-soft">{v.purpose} · {v.exitTime ? "Exited" : "Inside"}</p>
            </div>
            {!v.exitTime ? <button className="btn btn-ghost" type="submit">Check out</button> : null}
          </form>
        ))}
      </div>
    </div>
  );
}
