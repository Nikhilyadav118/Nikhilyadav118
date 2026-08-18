import { requireSession } from "@/lib/auth";
import { kitchenCounts } from "@/lib/domain";
import { PageHeader, MetricCard } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function FoodPage() {
  const session = await requireSession();
  const meals = await kitchenCounts(session.user);
  return (
    <div>
      <PageHeader title="Food" subtitle="Menus, participation and kitchen counts from real selections." />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {meals.filter((m) => m.type !== "SNACKS").map((m) => (
          <MetricCard key={m.id} label={m.type} value={m.taking} hint={`${m.notTaking} not taking · ${m.noResponse} no response`} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {meals.map((m) => (
          <section key={m.id} className="card p-5">
            <h2 className="font-semibold">{m.type}</h2>
            <p className="text-sm text-soft">{m.menu?.items || "Menu not set"}</p>
            <div className="mt-4">
              <JsonForm
                url="/api/food"
                extra={{ action: "menu", mealId: m.id }}
                fields={[{ name: "items", label: "Menu items" }]}
                submitLabel="Update menu"
              />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
