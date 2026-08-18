import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const items = await prisma.inventoryItem.findMany({ where: { hostelId: hid }, include: { transactions: { take: 5, orderBy: { createdAt: "desc" } } } });
  return (
    <div>
      <PageHeader title="Inventory" subtitle="Stock is never overwritten — every change is a transaction." />
      <div className="card mb-6 p-5">
        <JsonForm url="/api/inventory" extra={{ action: "create" }} fields={[
          { name: "name", label: "Item" },
          { name: "category", label: "Category", options: ["Food Items","Cleaning Items","Bedsheets","Blankets","Pillows","Toiletries","Electrical Items","Maintenance Tools","Kitchen Supplies"] },
          { name: "quantity", label: "Opening qty", type: "number" },
          { name: "reorderLevel", label: "Reorder level", type: "number" },
        ]} />
      </div>
      {items.map(i => (
        <article key={i.id} className="card mb-3 p-4">
          <div className="flex justify-between">
            <p className="font-medium">{i.name}</p>
            <StatusBadge tone={Number(i.quantity) <= Number(i.reorderLevel) ? "danger" : "ok"}>{i.quantity.toString()} {i.unit}</StatusBadge>
          </div>
          <div className="mt-3">
            <JsonForm url="/api/inventory" extra={{ action: "txn", itemId: i.id }} fields={[
              { name: "type", label: "Type", options: ["PURCHASE","IN","OUT","TRANSFER","ADJUSTMENT"] },
              { name: "quantity", label: "Qty", type: "number" },
              { name: "notes", label: "Notes" },
            ]} />
          </div>
        </article>
      ))}
    </div>
  );
}
