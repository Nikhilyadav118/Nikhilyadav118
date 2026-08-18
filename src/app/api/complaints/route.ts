import { z } from "zod";
import { ComplaintCategory, ComplaintStatus, RequestPriority } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { createComplaint, updateComplaint, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    if (ctx.user.role === "RESIDENT") {
      return prisma.complaint.findMany({
        where: { resident: { userId: ctx.user.id } },
        include: { comments: true },
        orderBy: { createdAt: "desc" },
      });
    }
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.complaint.findMany({
      where: { resident: { hostelId: hid } },
      include: { resident: { include: { user: true } }, comments: true },
      orderBy: { createdAt: "desc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      category: z.nativeEnum(ComplaintCategory),
      title: z.string().min(3),
      description: z.string().min(3),
      priority: z.nativeEnum(RequestPriority).optional(),
    }),
  );
  return handle((ctx) => createComplaint(ctx.user, body));
}

export async function PATCH(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      id: z.string(),
      status: z.nativeEnum(ComplaintStatus).optional(),
      assignedToId: z.string().optional(),
      priority: z.nativeEnum(RequestPriority).optional(),
      comment: z.string().optional(),
    }),
  );
  return handle((ctx) => updateComplaint(ctx.user, body.id, body));
}
