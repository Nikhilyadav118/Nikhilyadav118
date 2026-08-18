import { z } from "zod";
import { EmergencyType } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { sendEmergency, resolveEmergency, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.emergencyAlert.findMany({ where: { hostelId: hid }, orderBy: { createdAt: "desc" } });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      hostelId: z.string().optional(),
      type: z.nativeEnum(EmergencyType),
      title: z.string().min(3),
      message: z.string().min(3),
    }),
  );
  return handle((ctx) => sendEmergency(ctx.user, body));
}

export async function PATCH(req: Request) {
  const body = await parseJson(req, z.object({ id: z.string(), resolution: z.string().min(3) }));
  return handle((ctx) => resolveEmergency(ctx.user, body.id, body.resolution));
}
