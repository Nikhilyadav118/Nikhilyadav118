import { JsonForm } from "@/components/forms";

export default function Page() {
  const later = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 16);
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Going outside</h1>
      <div className="card mt-4 p-4">
        <JsonForm url="/api/movement" extra={{ action: "request-exit", expectedReturn: new Date(Date.now() + 3*3600000).toISOString() }} fields={[
          { name: "reason", label: "Where are you going?", options: ["COLLEGE","OFFICE","HOME","PERSONAL","EMERGENCY","OTHER"] },
          { name: "expectedReturn", label: "Expected return", type: "datetime-local" },
          { name: "notes", label: "Notes" },
        ]} />
        <p className="mt-2 text-xs text-soft">Suggested time {later}</p>
      </div>
    </div>
  );
}
