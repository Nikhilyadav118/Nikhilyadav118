import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { hostelScope } from "@/lib/domain";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const staff = await prisma.user.findMany({
    where: { role: { not: Role.RESIDENT }, OR: [{ hostelId: hid }, { propertyAccess: { some: { hostelId: hid } } }] },
    include: { staffProfile: { include: { attendance: { orderBy: { date: "desc" }, take: 5 } } } },
  });
  return (
    <div>
      <PageHeader title="Staff" />
      <div className="card mb-6 p-5">
        <JsonForm url="/api/staff" extra={{ action: "create" }} fields={[
          { name: "name", label: "Name" },
          { name: "email", label: "Email" },
          { name: "phone", label: "Phone" },
          { name: "role", label: "Role", options: ["WARDEN","SECURITY","KITCHEN_STAFF","CLEANING_STAFF","MAINTENANCE_STAFF","ACCOUNTANT"] },
        ]} />
      </div>
      {staff.map(u => (
        <article key={u.id} className="card mb-3 p-4">
          <div className="flex justify-between"><p className="font-medium">{u.name}</p><StatusBadge>{u.role}</StatusBadge></div>
          <p className="text-sm text-soft">{u.email} · joined {u.staffProfile?.joiningDate.toDateString()}</p>
          {u.staffProfile ? (
            <div className="mt-3">
              <JsonForm url="/api/staff" extra={{ action: "attendance", staffId: u.staffProfile.id }} fields={[
                { name: "status", label: "Today", options: ["PRESENT","ABSENT","LEAVE","LATE","HALF_DAY"] },
              ]} />
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}
