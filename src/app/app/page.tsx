import { requireSession } from "@/lib/auth";
import { dashboardMetrics, hostelScope } from "@/lib/domain";
import { greetingFor, firstName, money } from "@/lib/utils";
import { MetricCard } from "@/components/ui";
import { format } from "date-fns";
import { prisma } from "@/lib/prisma";

export default async function OverviewPage() {
  const session = await requireSession();
  const data = await dashboardMetrics(session.user);
  const hid = await hostelScope(session.user).catch(() => null);
  const hostel = hid ? await prisma.hostel.findUnique({ where: { id: hid } }) : null;
  return (
    <div>
      <p className="text-sm text-soft">{format(new Date(), "EEEE, d MMMM")}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold">
        {greetingFor()}, {firstName(session.user.name)} 👋
      </h1>
      <p className="mt-1 text-soft">Here&apos;s what needs your attention today.</p>
      {hostel ? (
        <p className="mt-3 text-sm text-soft">
          Property <span className="font-semibold text-ink">{hostel.name}</span> · student join code{" "}
          <span className="rounded-lg bg-mute px-2 py-0.5 font-semibold text-ink">{hostel.code}</span>
        </p>
      ) : null}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <MetricCard label="Total Residents" value={data.totalResidents} />
        <MetricCard label="Occupancy" value={`${data.occupancy}%`} />
        <MetricCard label="Present Today" value={data.presentToday} />
        <MetricCard label="Outside Now" value={data.outsideNow} />
        <MetricCard label="Late Returns" value={data.lateReturns} />
        <MetricCard label="Available Beds" value={data.availableBeds} />
        <MetricCard label="Pending Rent" value={data.pendingRent} />
        <MetricCard label="Today's Collection" value={money(data.todayCollection)} />
        <MetricCard label="Open Complaints" value={data.openComplaints} />
        <MetricCard label="Pending Maintenance" value={data.pendingMaintenance} />
        <MetricCard label="Today's Visitors" value={data.todaysVisitors} />
        <MetricCard label="Bikes Parked" value={data.bikesParked} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Attention needed</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.attention.length ? data.attention.map((a) => <li key={a}>• {a}</li>) : <li className="text-soft">All clear for now.</li>}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Live activity</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {data.activity.map((a) => (
              <li key={a.id} className="flex gap-3">
                <span className="w-12 shrink-0 text-soft">{format(a.createdAt, "HH:mm")}</span>
                <span>{a.message}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
