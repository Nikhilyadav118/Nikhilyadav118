import { JsonForm } from "@/components/forms";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({ where: { userId: s.user.id } });
  const visitors = await prisma.visitor.findMany({ where: { residentId: r.id }, orderBy: { entryTime: "desc" }, take: 10 });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Visitors</h1>
      <div className="card mt-4 p-4">
        <JsonForm url="/api/visitors" extra={{ action: "in", residentId: r.id }} fields={[
          { name: "name", label: "Visitor name" },
          { name: "phone", label: "Phone" },
          { name: "purpose", label: "Purpose" },
        ]} />
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        {visitors.map(v => <li key={v.id} className="card p-3">{v.name} · {v.exitTime ? "left" : "inside"}</li>)}
      </ul>
    </div>
  );
}
