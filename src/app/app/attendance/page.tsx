import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hostelScope, guard } from "@/lib/domain";
import { PageHeader, MetricCard, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";
import { todayDate } from "@/lib/utils";

export default async function AttendancePage() {
  const session = await requireSession();
  guard(session.user, "attendance:read");
  const hid = await hostelScope(session.user);
  const date = todayDate();
  const grouped = await prisma.attendance.groupBy({
    by: ["status"],
    where: { date, resident: { hostelId: hid } },
    _count: true,
  });
  const present = grouped.find((g) => g.status === "PRESENT")?._count ?? 0;
  const absent = grouped.find((g) => g.status === "ABSENT")?._count ?? 0;
  const leave = grouped.find((g) => g.status === "LEAVE")?._count ?? 0;
  const late = grouped.find((g) => g.status === "LATE")?._count ?? 0;
  const total = present + absent + leave + late;
  const rows = await prisma.attendance.findMany({
    where: { date, resident: { hostelId: hid } },
    include: { resident: { include: { user: true, bed: { include: { room: true } } } } },
    orderBy: { time: "desc" },
  });
  const residents = await prisma.resident.findMany({
    where: { hostelId: hid, deletedAt: null },
    include: { user: true },
  });
  return (
    <div>
      <PageHeader title="Attendance today" subtitle={`Attendance rate ${total ? Math.round((present / total) * 1000) / 10 : 0}%`} actions={<a className="btn btn-ghost" href="/api/attendance?format=csv">Export CSV</a>} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard label="Present" value={present} />
        <MetricCard label="Absent" value={absent} />
        <MetricCard label="Leave" value={leave} />
        <MetricCard label="Late" value={late} />
      </div>
      <div className="card mb-6 p-5">
        <h2 className="mb-3 font-semibold">Manual / bulk attendance</h2>
        <JsonForm
          url="/api/attendance"
          fields={[
            { name: "residentId", label: "Resident", options: residents.map((r) => r.id) },
            { name: "status", label: "Status", options: ["PRESENT", "ABSENT", "LEAVE", "LATE"] },
            { name: "method", label: "Method", options: ["MANUAL", "BULK", "STAFF"] },
          ]}
        />
        <p className="mt-2 text-xs text-soft">{residents.map((r) => `${r.user.name}=${r.id}`).join(" · ")}</p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-soft"><th className="p-3">Resident</th><th>Room</th><th>Status</th><th>Method</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3">{r.resident.user.name}</td>
                <td>{r.resident.bed?.room.number}</td>
                <td><StatusBadge>{r.status}</StatusBadge></td>
                <td>{r.method}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
