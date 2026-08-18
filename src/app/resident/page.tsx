import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { firstName } from "@/lib/utils";
import { StatusBadge } from "@/components/ui";
import Link from "next/link";
import { format } from "date-fns";
import { todayDate } from "@/lib/utils";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({
    where: { userId: s.user.id },
    include: {
      bed: { include: { room: true } },
      attendance: { where: { date: todayDate() } },
      mealSelections: { where: { meal: { date: todayDate() } }, include: { meal: { include: { menu: true } } } },
    },
  });
  const att = r.attendance[0];
  const meals = r.mealSelections;
  const activity = await prisma.activityLog.findMany({
    where: { hostelId: r.hostelId, OR: [{ actorId: s.user.id }, { entityId: r.id }] },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return (
    <div>
      <h1 className="font-display text-3xl font-semibold">Hey {firstName(s.user.name)} 👋</h1>
      <p className="text-soft">Room {r.bed?.room.number ?? "—"} • Bed {r.bed?.label ?? "—"}</p>
      <p className="mt-3"><StatusBadge tone={r.presence === "INSIDE" ? "ok" : "warn"}>{r.presence === "INSIDE" ? "You're checked in" : "You're outside"}</StatusBadge></p>
      <section className="card mt-6 p-4">
        <p className="text-sm font-semibold">Today&apos;s attendance</p>
        <p className="mt-1">{att ? `✓ ${att.status}` : "Not marked yet"}</p>
      </section>
      <section className="mt-6">
        <p className="text-sm font-semibold">Quick actions</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            ["/resident/services/attendance", "Attendance"],
            ["/resident/services/food", "Food"],
            ["/resident/services/outside", "Going Outside"],
            ["/resident/services/parking", "Bike Parking"],
            ["/resident/services/maintenance", "Maintenance"],
            ["/resident/services/complaint", "Complaint"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="btn btn-ghost">{label}</Link>
          ))}
        </div>
      </section>
      <section className="card mt-6 p-4">
        <p className="text-sm font-semibold">Today&apos;s food</p>
        <ul className="mt-2 space-y-1 text-sm">
          {["BREAKFAST","LUNCH","DINNER"].map(t => {
            const m = meals.find(x => x.meal.type === t);
            return <li key={t}>{t[0]+t.slice(1).toLowerCase()} {m ? (m.choice === "TAKING" ? "✓" : "–") : "?"}</li>;
          })}
        </ul>
      </section>
      <section className="mt-6">
        <p className="text-sm font-semibold">Recent activity</p>
        <ul className="mt-2 space-y-2 text-sm">
          {activity.map(a => <li key={a.id}>{a.message} — {format(a.createdAt, "h:mm a")}</li>)}
        </ul>
      </section>
    </div>
  );
}
