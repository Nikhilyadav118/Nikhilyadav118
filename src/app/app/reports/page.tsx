import { requireSession } from "@/lib/auth";
import { reportsBundle } from "@/lib/domain";
import { PageHeader, MetricCard } from "@/components/ui";
import { money } from "@/lib/utils";

export default async function Page() {
  const s = await requireSession();
  const r = await reportsBundle(s.user);
  return (
    <div>
      <PageHeader title="Reports" actions={<a className="btn btn-ghost" href="/api/reports?format=csv">Export residents CSV</a>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard label="Active residents" value={r.activeResidents} />
        <MetricCard label="Occupancy" value={`${r.occupancyPct}%`} />
        <MetricCard label="Collected" value={money(r.collected)} />
        <MetricCard label="Outstanding" value={money(r.outstanding)} />
        <MetricCard label="Expenses" value={money(r.expenses)} />
        <MetricCard label="Open maintenance" value={r.openMaint} />
        <MetricCard label="Open complaints" value={r.openComplaints} />
        <MetricCard label="Visitors inside" value={r.visitorsInside} />
        <MetricCard label="Bikes inside" value={r.bikes} />
        <MetricCard label="Curfew violations today" value={r.violations} />
        <MetricCard label="Meals taking today" value={r.mealTaking} />
      </div>
    </div>
  );
}
