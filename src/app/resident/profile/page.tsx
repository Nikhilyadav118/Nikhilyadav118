import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import MyQr from "./qr";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({
    where: { userId: s.user.id },
    include: {
      bed: { include: { room: { include: { floor: { include: { building: true } } } } } },
      emergencyContacts: true,
      vehicles: true,
      hostel: true,
    },
  });
  return (
    <div className="space-y-4 pb-8">
      <h1 className="font-display text-2xl font-semibold">Profile</h1>
      <div className="card p-4 text-sm space-y-1">
        <p className="font-medium">{s.user.name}</p>
        <p>Resident ID {r.residentCode}</p>
        <p>{r.userId && s.user.phone}</p>
        <p>{s.user.email}</p>
        <p>{r.hostel.name}</p>
        <p>{r.bed?.room.floor.building.name} · Floor {r.bed?.room.floor.number} · Room {r.bed?.room.number} · Bed {r.bed?.label}</p>
        <p>Joined {r.joiningDate.toDateString()}</p>
        <p>Food plan {r.foodPlan || "—"}</p>
        <p>Vehicle {r.vehicles[0]?.registrationNo || "—"}</p>
        <p>Emergency {r.emergencyContacts[0]?.name} {r.emergencyContacts[0]?.phone}</p>
      </div>
      <MyQr />
      <a className="btn btn-ghost w-full" href="/resident/payments">My payments</a>
      <a className="btn btn-ghost w-full" href="/resident/services/attendance">My attendance</a>
      <article className="card p-4">
        <h2 className="font-medium">Hostel rules</h2>
        <pre className="mt-2 whitespace-pre-wrap text-sm text-soft">{r.hostel.rules}</pre>
      </article>
    </div>
  );
}
