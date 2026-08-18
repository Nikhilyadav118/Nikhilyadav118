import { JsonForm } from "@/components/forms";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/ui";

export default async function Page() {
  const s = await requireSession();
  const rows = await prisma.laundryRequest.findMany({ where: { resident: { userId: s.user.id } }, orderBy: { createdAt: "desc" } });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Laundry</h1>
      <div className="card mt-4 p-4">
        <JsonForm url="/api/laundry" fields={[
          { name: "itemCount", label: "Item count", type: "number" },
          { name: "slotAt", label: "Pickup slot", type: "datetime-local" },
          { name: "notes", label: "Notes" },
        ]} />
      </div>
      {rows.map(r => (
        <p key={r.id} className="card mt-2 flex justify-between p-3 text-sm">{r.itemCount} items <StatusBadge>{r.status}</StatusBadge></p>
      ))}
    </div>
  );
}
