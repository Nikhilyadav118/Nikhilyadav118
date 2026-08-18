import { z } from "zod";
import { MaintenanceCategory, MaintenanceStatus, RequestPriority } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { createMaintenance, updateMaintenance, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    if (ctx.user.role === "RESIDENT") {
      return prisma.maintenanceRequest.findMany({
        where: { resident: { userId: ctx.user.id } },
        include: { comments: true },
        orderBy: { createdAt: "desc" },
      });
    }
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.maintenanceRequest.findMany({
      where: { hostelId: hid },
      include: { resident: { include: { user: true } }, comments: true },
      orderBy: { createdAt: "desc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      category: z.nativeEnum(MaintenanceCategory),
      title: z.string().min(3),
      description: z.string().min(3),
      priority: z.nativeEnum(RequestPriority).optional(),
      photoKey: z.string().optional(),
      hostelId: z.string().optional(),
    }),
  );
  return handle((ctx) => createMaintenance(ctx.user, body));
}

export async function PATCH(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      id: z.string(),
      status: z.nativeEnum(MaintenanceStatus).optional(),
      assignedToId: z.string().optional(),
      comment: z.string().optional(),
    }),
  );
  return handle((ctx) => updateMaintenance(ctx.user, body.id, body));
}
