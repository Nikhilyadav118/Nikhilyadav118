import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hostelScope } from "@/lib/domain";
import { PageHeader, StatusBadge } from "@/components/ui";
import { money } from "@/lib/utils";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const payments = await prisma.payment.findMany({ where: { resident: { hostelId: hid } }, include: { resident: { include: { user: true } }, transaction: true }, orderBy: { createdAt: "desc" }, take: 80 });
  return (
    <div>
      <PageHeader title="Payments" subtitle="Every successful payment is verified on the server." />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-soft"><th className="p-3">Resident</th><th>Amount</th><th>Method</th><th>Status</th><th>Verified</th></tr></thead>
          <tbody>
            {payments.map(p => (
              <tr key={p.id} className="border-t">
                <td className="p-3">{p.resident.user.name}</td>
                <td>{money(p.amount.toString())}</td>
                <td>{p.method}</td>
                <td><StatusBadge>{p.status}</StatusBadge></td>
                <td>{p.transaction?.verified ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
