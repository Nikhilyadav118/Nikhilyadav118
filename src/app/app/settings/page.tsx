import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: hid } });
  return (
    <div>
      <PageHeader title="Settings" subtitle={hostel.name} />
      <div className="card p-5">
        <JsonForm url="/api/settings" method="PATCH" extra={{ hostelId: hid }} fields={[
          { name: "curfewTime", label: "Curfew time (HH:MM)" },
          { name: "graceMinutes", label: "Grace minutes", type: "number" },
          { name: "rules", label: "Hostel rules" },
        ]} />
        <p className="mt-3 text-sm">
          Student join code: <span className="font-semibold">{hostel.code}</span>
        </p>
        <p className="mt-3 text-sm text-soft">Current curfew {hostel.curfewTime}, grace {hostel.graceMinutes} min, auto-approve exit {String(hostel.autoApproveExit)}</p>
      </div>
    </div>
  );
}
