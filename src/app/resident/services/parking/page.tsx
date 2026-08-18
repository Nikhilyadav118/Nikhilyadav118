import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { JsonForm } from "@/components/forms";
import VehicleQr from "./qr";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({ where: { userId: s.user.id }, include: { vehicles: { include: { parkingSlot: true } } } });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Bike parking</h1>
      {r.vehicles.map(v => (
        <article key={v.id} className="card mt-4 p-4">
          <p className="font-medium">{v.registrationNo}</p>
          <p className="text-sm text-soft">{v.brand} {v.model} · Slot {v.parkingSlot?.number ?? "—"} · {v.inside ? "Inside" : "Outside"}</p>
          <VehicleQr id={v.id} />
        </article>
      ))}
      <div className="card mt-4 p-4">
        <h2 className="font-medium">Register vehicle</h2>
        <JsonForm url="/api/parking" extra={{ action: "register", residentId: r.id }} fields={[
          { name: "registrationNo", label: "Registration number" },
          { name: "brand", label: "Brand" },
          { name: "model", label: "Model" },
          { name: "color", label: "Color" },
        ]} />
      </div>
    </div>
  );
}
