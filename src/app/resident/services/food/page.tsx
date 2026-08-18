import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hostelScope, upsertMealsForDate } from "@/lib/domain";
import { JsonForm } from "@/components/forms";
import { todayDate } from "@/lib/utils";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const date = new Date(Date.now() + 86400000);
  await upsertMealsForDate(hid, todayDate());
  await upsertMealsForDate(hid, date);
  const meals = await prisma.meal.findMany({
    where: { hostelId: hid, date: todayDate(date) },
    include: { menu: true, selections: { where: { resident: { userId: s.user.id } } } },
    orderBy: { type: "asc" },
  });
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Tomorrow&apos;s food</h1>
      {meals.map(m => (
        <section key={m.id} className="card mt-4 p-4">
          <p className="font-medium">{m.type}</p>
          <p className="text-sm text-soft">{m.menu?.items || "Menu coming soon"}</p>
          <p className="mt-1 text-xs">Cutoff {m.cutoffAt.toLocaleTimeString()}</p>
          <div className="mt-3">
            <JsonForm url="/api/food" extra={{ action: "select", mealId: m.id }} fields={[
              { name: "choice", label: "Taking?", options: ["TAKING", "NOT_TAKING"] },
            ]} />
          </div>
        </section>
      ))}
    </div>
  );
}
