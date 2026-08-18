import { requireSession } from "@/lib/auth";
import { livePresence } from "@/lib/domain";
import { PageHeader, MetricCard, StatusBadge } from "@/components/ui";
import { format } from "date-fns";

export default async function MovementPage() {
  const session = await requireSession();
  const data = await livePresence(session.user);
  return (
    <div>
      <PageHeader title="Hostel status" subtitle="Who's inside, outside, late or on leave." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard label="Inside" value={data.inside} />
        <MetricCard label="Outside" value={data.outside} />
        <MetricCard label="Late" value={data.late} />
        <MetricCard label="On Leave" value={data.onLeave} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.residents.map((r) => (
          <article key={r.id} className="card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{r.user.name}</p>
                <p className="text-sm text-soft">Room {r.bed?.room.number ?? "—"}</p>
              </div>
              <StatusBadge tone={r.presence === "OUTSIDE" ? "warn" : "ok"}>{r.presence}</StatusBadge>
            </div>
            {r.presence === "OUTSIDE" && r.movements[0] ? (
              <p className="mt-2 text-xs text-soft">
                Left {format(r.movements[0].occurredAt, "h:mm a")}
                {r.movements[0].expectedReturn ? ` · Expected ${format(r.movements[0].expectedReturn, "h:mm a")}` : ""}
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
