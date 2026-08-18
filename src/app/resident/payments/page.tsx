import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { money } from "@/lib/utils";
import { StatusBadge } from "@/components/ui";
import PayButton from "./pay-button";

export default async function Page() {
  const s = await requireSession();
  const invoices = await prisma.invoice.findMany({
    where: { resident: { userId: s.user.id } },
    include: { payments: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Payments</h1>
      {invoices.map(i => (
        <article key={i.id} className="card mt-3 p-4">
          <div className="flex justify-between">
            <p className="font-medium">{i.number}</p>
            <StatusBadge>{i.status}</StatusBadge>
          </div>
          <p className="text-sm">{money(i.total.toString())} · paid {money(i.paidAmount.toString())}</p>
          {i.status !== "PAID" ? <PayButton invoiceId={i.id} /> : null}
        </article>
      ))}
    </div>
  );
}
