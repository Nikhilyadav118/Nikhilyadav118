import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";
import { money } from "@/lib/utils";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const invoices = await prisma.invoice.findMany({ where: { resident: { hostelId: hid } }, include: { resident: { include: { user: true } } }, orderBy: { createdAt: "desc" } });
  return (
    <div>
      <PageHeader title="Rent & billing" actions={
        <form action={async () => {
          "use server";
          const { generateRent } = await import("@/lib/domain");
          const { requireSession } = await import("@/lib/auth");
          const session = await requireSession();
          await generateRent(session.user);
        }}><button className="btn btn-primary">Generate this month's rent</button></form>
      } />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-soft"><th className="p-3">Invoice</th><th>Resident</th><th>Total</th><th>Paid</th><th>Status</th></tr></thead>
          <tbody>
            {invoices.map(i => (
              <tr key={i.id} className="border-t">
                <td className="p-3">{i.number}</td>
                <td>{i.resident.user.name}</td>
                <td>{money(i.total.toString())}</td>
                <td>{money(i.paidAmount.toString())}</td>
                <td><StatusBadge>{i.status}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card mt-6 p-5">
        <h2 className="mb-3 font-semibold">Record payment</h2>
        <JsonForm url="/api/billing" extra={{ action: "pay" }} fields={[
          { name: "residentId", label: "Resident ID" },
          { name: "invoiceId", label: "Invoice ID" },
          { name: "amount", label: "Amount", type: "number" },
          { name: "method", label: "Method", options: ["CASH","UPI","CARD","BANK_TRANSFER","GATEWAY"] },
          { name: "reference", label: "Reference" },
        ]} />
      </div>
    </div>
  );
}
