import { requireSession } from "@/lib/auth";
import { occupancyMap } from "@/lib/domain";
import { PageHeader } from "@/components/ui";
import { cn } from "@/lib/utils";

export default async function RoomsPage() {
  const session = await requireSession();
  const buildings = await occupancyMap(session.user);
  return (
    <div>
      <PageHeader title="Rooms & Beds" subtitle="Click through building → floor → room occupancy." />
      <p className="mb-4 text-sm text-soft">● Occupied &nbsp; ◐ Partial &nbsp; ○ Available</p>
      {buildings.map((b) => (
        <section key={b.id} className="card mb-4 p-5">
          <h2 className="font-display text-lg font-semibold">{b.name}</h2>
          <div className="mt-4 space-y-4">
            {b.floors.map((f) => (
              <div key={f.id}>
                <p className="mb-2 text-sm font-medium">Floor {f.number}</p>
                <div className="flex flex-wrap gap-2">
                  {f.rooms.map((r) => (
                    <div
                      key={r.id}
                      title={`Room ${r.number}`}
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-lg text-xs font-semibold",
                        r.fill === "full" && "bg-brand text-white",
                        r.fill === "partial" && "bg-brand/40",
                        r.fill === "empty" && "border border-line",
                      )}
                    >
                      {r.number}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
