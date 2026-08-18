import { JsonForm } from "@/components/forms";

export default function Page() {
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Complaint</h1>
      <div className="card mt-4 p-4">
        <JsonForm url="/api/complaints" fields={[
          { name: "category", label: "Category", options: ["ROOMMATE","FOOD","CLEANING","SECURITY","STAFF","MAINTENANCE","NOISE","OTHER"] },
          { name: "title", label: "Title" },
          { name: "description", label: "Description" },
        ]} />
      </div>
    </div>
  );
}
