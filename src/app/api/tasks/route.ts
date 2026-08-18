import { z } from "zod";
import { RequestPriority, TaskStatus } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { completeTask, createTask, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, hostelId);
    const now = new Date();
    await prisma.task.updateMany({
      where: { hostelId: hid, status: TaskStatus.TODO, deadline: { lt: now } },
      data: { status: TaskStatus.OVERDUE },
    });
    return prisma.task.findMany({
      where: { hostelId: hid },
      include: { assignedTo: true },
      orderBy: { createdAt: "desc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      title: z.string().min(3),
      description: z.string().optional(),
      priority: z.nativeEnum(RequestPriority).optional(),
      assignedToId: z.string().optional(),
      deadline: z.string().optional(),
      hostelId: z.string().optional(),
    }),
  );
  return handle((ctx) => createTask(ctx.user, body));
}

export async function PATCH(req: Request) {
  const body = await parseJson(req, z.object({ id: z.string(), complete: z.boolean().optional() }));
  return handle((ctx) => completeTask(ctx.user, body.id));
}
