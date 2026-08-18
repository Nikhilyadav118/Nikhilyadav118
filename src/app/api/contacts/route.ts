import { z } from "zod";
import { handle, parseJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({ residentId: z.string().optional(), name: z.string(), phone: z.string(), relation: z.string() }),
  );
  return handle(async (ctx) => {
    const resident =
      ctx.user.role === "RESIDENT"
        ? await prisma.resident.findUnique({ where: { userId: ctx.user.id } })
        : await prisma.resident.findUnique({ where: { id: body.residentId! } });
    if (!resident) throw new AppError("Resident not found", 404);
    return prisma.emergencyContact.create({
      data: { residentId: resident.id, name: body.name, phone: body.phone, relation: body.relation },
    });
  });
}
