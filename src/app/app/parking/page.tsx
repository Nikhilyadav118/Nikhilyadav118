import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, MetricCard, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";
import { cn } from "@/lib/utils";

export default async function ParkingPage() {
  const session = await requireSession();
  const hid = await hostelScope(session.user);
  const slots = await prisma.parkingSlot.findMany({
    where: { hostelId: hid },
    include: { vehicle: { include: { resident: { include: { user: true } } } } },
    orderBy: { number: "asc" },
  });
  const inside = await prisma.vehicle.count({ where: { inside: true, resident: { hostelId: hid } } });
  const outside = await prisma.vehicle.count({ where: { inside: false, resident: { hostelId: hid } } });
  const residents = await prisma.resident.findMany({ where: { hostelId: hid, deletedAt: null }, include: { user: true } });
  return (
    <div>
      <PageHeader title="Parking" />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <MetricCard label="Bikes inside" value={inside} />
        <MetricCard label="Bikes outside" value={outside} />
        <MetricCard label="Available slots" value={slots.filter((s) => s.status === "AVAILABLE").length} />
      </div>
      <div className="card mb-6 p-5">
        <h2 className="mb-3 font-semibold">Register vehicle</h2>
        <JsonForm
          url="/api/parking"
          extra={{ action: "register" }}
          fields={[
            { name: "residentId", label: "Resident", options: residents.map((r) => r.id) },
            { name: "registrationNo", label: "Registration" },
            { name: "parkingSlotId", label: "Slot", options: ["", ...slots.filter((s) => s.status === "AVAILABLE").map((s) => s.id)] },
          ]}
        />
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
        {slots.map((s) => (
          <div
            key={s.id}
            title={s.vehicle ? `${s.vehicle.registrationNo} · ${s.vehicle.resident.user.name}` : "Available"}
            className={cn(
              "rounded-xl p-3 text-center text-xs font-semibold",
              s.status === "AVAILABLE" && "bg-emerald-500/20",
              s.status === "OCCUPIED" && "bg-rose-500/20",
              s.status === "RESERVED" && "bg-amber-500/20",
              s.status === "MAINTENANCE" && "bg-mute",
            )}
          >
            {s.number}
            <div className="mt-1 text-[10px] font-normal"><StatusBadge>{s.status}</StatusBadge></div>
          </div>
        ))}
      </div>
    </div>
  );
}
