import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { todayDate } from "@/lib/utils";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const r = await prisma.resident.findUniqueOrThrow({ where: { userId: s.user.id } });
  const month = await prisma.attendance.findMany({ where: { residentId: r.id }, orderBy: { date: "desc" }, take: 31 });
  const present = month.filter(a => a.status === "PRESENT").length;
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Attendance</h1>
      <p className="mt-2 text-soft">{month.length ? Math.round((present / month.length) * 100) : 0}% this month</p>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
        {["Present " + month.filter(a=>a.status==="PRESENT").length, "Absent " + month.filter(a=>a.status==="ABSENT").length, "Leave " + month.filter(a=>a.status==="LEAVE").length, "Late " + month.filter(a=>a.status==="LATE").length].map(x => (
          <div key={x} className="card p-3">{x}</div>
        ))}
      </div>
      <div className="card mt-6 p-4">
        <p className="mb-2 font-medium">Mark today</p>
        <JsonForm url="/api/attendance" extra={{ residentId: r.id }} fields={[
          { name: "status", label: "Status", options: ["PRESENT", "LEAVE"] },
          { name: "method", label: "Method", options: ["SELF"] },
        ]} />
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {month.map(a => <li key={a.id} className="card p-3">{a.date.toDateString()} · {a.status}</li>)}
      </ul>
    </div>
  );
}
