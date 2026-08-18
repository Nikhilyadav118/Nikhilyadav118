import { requireSession } from "@/lib/auth";
import { listResidents } from "@/lib/domain";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";
import { prisma } from "@/lib/prisma";

export default async function ResidentsPage() {
  const session = await requireSession();
  const rows = await listResidents(session.user);
  const beds = await prisma.bed.findMany({
    where: { status: "AVAILABLE", room: { floor: { building: { hostelId: session.user.hostelId ?? undefined } } } },
    include: { room: true },
    take: 40,
  });
  return (
    <div>
      <PageHeader title="Residents" subtitle="Register, assign beds, and manage stay status." />
      <div className="card mb-6 p-5">
        <h2 className="mb-3 font-semibold">Add resident</h2>
        <JsonForm
          url="/api/residents"
          fields={[
            { name: "name", label: "Name" },
            { name: "email", label: "Email" },
            { name: "phone", label: "Phone" },
            { name: "monthlyRent", label: "Monthly rent", type: "number" },
            { name: "foodPlan", label: "Food plan" },
            { name: "bedId", label: "Bed", options: ["", ...beds.map((b) => b.id)] },
          ]}
        />
        <p className="mt-2 text-xs text-soft">Available beds: {beds.map((b) => `${b.room.number}-${b.label} (${b.id})`).join(" · ") || "none"}</p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-soft">
            <tr>
              <th className="p-3">Resident</th>
              <th className="p-3">ID</th>
              <th className="p-3">Room</th>
              <th className="p-3">Status</th>
              <th className="p-3">Presence</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3">
                  <a className="font-medium" href={`/app/residents/${r.id}`}>{r.user.name}</a>
                  <div className="text-xs text-soft">{r.user.phone}</div>
                </td>
                <td className="p-3">{r.residentCode}</td>
                <td className="p-3">{r.bed ? `${r.bed.room.number} • ${r.bed.label}` : "—"}</td>
                <td className="p-3"><StatusBadge>{r.status}</StatusBadge></td>
                <td className="p-3"><StatusBadge tone={r.presence === "OUTSIDE" ? "warn" : "ok"}>{r.presence}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
