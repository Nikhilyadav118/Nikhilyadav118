import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { JsonForm } from "@/components/forms";
import { format } from "date-fns";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const rows = await prisma.announcement.findMany({ where: { hostelId: hid }, orderBy: { createdAt: "desc" } });
  return (
    <div>
      <PageHeader title="Announcements" />
      <div className="card mb-6 p-5">
        <JsonForm url="/api/announcements" fields={[
          { name: "title", label: "Title" },
          { name: "body", label: "Message" },
          { name: "type", label: "Type", options: ["NOTICE","EVENT","MAINTENANCE_ALERT","FOOD_UPDATE","PAYMENT_REMINDER","EMERGENCY"] },
          { name: "audience", label: "Audience", options: ["ALL_RESIDENTS","STAFF"] },
        ]} />
      </div>
      {rows.map(a => (
        <article key={a.id} className="card mb-3 p-4">
          <p className="font-medium">{a.title}</p>
          <p className="text-sm text-soft">{format(a.createdAt, "d MMM, h:mm a")}</p>
          <p className="mt-2 text-sm">{a.body}</p>
        </article>
      ))}
      <div className="card mt-6 p-5">
        <h2 className="mb-3 font-semibold">Emergency alert</h2>
        <JsonForm url="/api/emergency" fields={[
          { name: "type", label: "Type", options: ["FIRE","MEDICAL","SECURITY","POWER","WATER","OTHER"] },
          { name: "title", label: "Title" },
          { name: "message", label: "Message" },
        ]} />
      </div>
    </div>
  );
}
