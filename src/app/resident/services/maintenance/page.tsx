import { JsonForm } from "@/components/forms";

export default function Page() {
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Maintenance</h1>
      <div className="card mt-4 p-4">
        <JsonForm url="/api/maintenance" fields={[
          { name: "category", label: "Problem", options: ["ELECTRICAL","PLUMBING","AC","FAN","WATER","FURNITURE","INTERNET","CLEANING","OTHER"] },
          { name: "title", label: "Title" },
          { name: "description", label: "Description" },
          { name: "priority", label: "Priority", options: ["LOW","MEDIUM","HIGH","URGENT"] },
        ]} />
      </div>
    </div>
  );
}
