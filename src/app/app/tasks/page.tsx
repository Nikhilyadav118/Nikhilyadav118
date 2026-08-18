import { requireSession } from "@/lib/auth";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { PageHeader, StatusBadge } from "@/components/ui";
import { JsonForm } from "@/components/forms";

export default async function Page() {
  const s = await requireSession();
  const hid = await hostelScope(s.user);
  const tasks = await prisma.task.findMany({ where: { hostelId: hid }, include: { assignedTo: true }, orderBy: { createdAt: "desc" } });
  const staff = await prisma.user.findMany({ where: { role: { not: "RESIDENT" }, hostelId: hid } });
  return (
    <div>
      <PageHeader title="Tasks" />
      <div className="card mb-6 p-5">
        <JsonForm url="/api/tasks" fields={[
          { name: "title", label: "Title" },
          { name: "description", label: "Description" },
          { name: "priority", label: "Priority", options: ["LOW","MEDIUM","HIGH","URGENT"] },
          { name: "assignedToId", label: "Assign to", options: ["", ...staff.map(u => u.id)] },
          { name: "deadline", label: "Deadline", type: "datetime-local" },
        ]} />
      </div>
      {tasks.map(t => (
        <form key={t.id} className="card mb-2 flex items-center justify-between p-4" action={async () => {
          "use server";
          const { completeTask } = await import("@/lib/domain");
          const { requireSession } = await import("@/lib/auth");
          await completeTask((await requireSession()).user, t.id);
        }}>
          <div>
            <p className="font-medium">{t.title}</p>
            <p className="text-sm text-soft">{t.assignedTo?.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge>{t.status}</StatusBadge>
            {t.status !== "COMPLETED" ? <button className="btn btn-ghost" type="submit">Complete</button> : null}
          </div>
        </form>
      ))}
    </div>
  );
}
