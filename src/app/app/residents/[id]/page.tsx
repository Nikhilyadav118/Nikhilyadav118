import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function ResidentDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  const r = await prisma.resident.findUnique({
    where: { id },
    include: {
      user: true,
      bed: { include: { room: { include: { floor: { include: { building: true } } } } } },
      emergencyContacts: true,
      vehicles: true,
      invoices: { take: 6, orderBy: { createdAt: "desc" } },
    },
  });
  if (!r) notFound();
  const beds = await prisma.bed.findMany({
    where: { room: { floor: { building: { hostelId: r.hostelId } } } },
    include: { room: true },
  });
  return (
    <div>
      <PageHeader title={r.user.name} subtitle={`${r.residentCode} • ${r.bed ? `Room ${r.bed.room.number} • Bed ${r.bed.label}` : "Unassigned"}`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5 space-y-2 text-sm">
          <p>Phone {r.user.phone}</p>
          <p>Email {r.user.email}</p>
          <p>Joining {r.joiningDate.toDateString()}</p>
          <p>Food plan {r.foodPlan || "—"}</p>
          <p>Rent ₹{r.monthlyRent.toString()}</p>
          <p>Status <StatusBadge>{r.status}</StatusBadge></p>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold">Assign / transfer bed</h2>
          <JsonForm
            url={`/api/residents/${r.id}`}
            extra={{ action: "assign-bed" }}
            fields={[{ name: "bedId", label: "Bed", options: beds.map((b) => b.id) }]}
          />
          <p className="mt-2 text-xs text-soft">{beds.map((b) => `${b.room.number}-${b.label}=${b.id}`).join(" · ")}</p>
          <div className="mt-4">
            <JsonForm
              url={`/api/residents/${r.id}`}
              extra={{ action: "status" }}
              fields={[{ name: "status", label: "Status", options: ["ACTIVE", "CHECKED_IN", "CHECKED_OUT", "NOTICE_PERIOD", "SUSPENDED"] }]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
