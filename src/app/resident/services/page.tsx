import Link from "next/link";

const items = [
  ["attendance", "Attendance"],
  ["food", "Food"],
  ["outside", "Going Outside"],
  ["parking", "Bike Parking"],
  ["maintenance", "Maintenance"],
  ["complaint", "Complaint"],
  ["laundry", "Laundry"],
  ["visitors", "Visitors"],
  ["payments", "Payments"],
  ["announcements", "Announcements"],
];

export default function Page() {
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Services</h1>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {items.map(([slug, label]) => (
          <Link key={slug} href={slug === "payments" ? "/resident/payments" : `/resident/services/${slug}`} className="card p-4 font-medium">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
