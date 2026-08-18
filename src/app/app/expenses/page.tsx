import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { JsonForm } from "@/components/forms";
import { money } from "@/lib/utils";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const rows = await prisma.expense.findMany({ where: { hostelId: hid }, orderBy: { date: "desc" } });
  return (
    <div>
      <PageHeader title="Expenses" />
      <div className="card mb-6 p-5">
        <JsonForm url="/api/expenses" fields={[
          { name: "category", label: "Category", options: ["FOOD","ELECTRICITY","WATER","INTERNET","SALARY","MAINTENANCE","CLEANING","SUPPLIES","OTHER"] },
          { name: "amount", label: "Amount", type: "number" },
          { name: "date", label: "Date", type: "date" },
          { name: "vendorName", label: "Vendor" },
          { name: "notes", label: "Notes" },
        ]} />
      </div>
      <ul className="space-y-2">
        {rows.map(r => (
          <li key={r.id} className="card flex justify-between p-4 text-sm">
            <span>{r.category} · {r.vendorName}</span>
            <span>{money(r.amount.toString())}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
