import { z } from "zod";
import { ResidentStatus } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { assignBed, updateResidentStatus } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { ForbiddenError } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return handle(async (session) => {
    const r = await prisma.resident.findUnique({
      where: { id },
      include: {
        user: true,
        bed: { include: { room: { include: { floor: { include: { building: true } } } } } },
        emergencyContacts: true,
        documents: true,
        vehicles: { include: { parkingSlot: true } },
        attendance: { orderBy: { date: "desc" }, take: 40 },
        invoices: { orderBy: { createdAt: "desc" }, take: 12 },
      },
    });
    if (!r) return null;
    if (session.user.role === "RESIDENT" && r.userId !== session.user.id) {
      throw new ForbiddenError();
    }
    return r;
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["assign-bed", "status"]),
      bedId: z.string().optional(),
      status: z.nativeEnum(ResidentStatus).optional(),
      reason: z.string().optional(),
    }),
  );
  return handle(async (session) => {
    if (body.action === "assign-bed") return assignBed(session.user, id, body.bedId!, body.reason);
    return updateResidentStatus(session.user, id, body.status!);
  });
}
