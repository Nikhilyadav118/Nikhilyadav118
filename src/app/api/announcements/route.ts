import { z } from "zod";
import { handle, parseJson } from "@/lib/api";
import { publishAnnouncement, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = ctx.user.hostelId || (await hostelScope(ctx.user, hostelId));
    return prisma.announcement.findMany({ where: { hostelId: hid }, orderBy: { createdAt: "desc" } });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      hostelId: z.string().optional(),
      title: z.string().min(3),
      body: z.string().min(3),
      type: z.enum(["NOTICE", "EVENT", "MAINTENANCE_ALERT", "FOOD_UPDATE", "PAYMENT_REMINDER", "EMERGENCY"]).optional(),
      audience: z.enum(["ALL_RESIDENTS", "BUILDING", "FLOOR", "ROOM", "SPECIFIC_RESIDENTS", "STAFF"]).optional(),
      residentIds: z.array(z.string()).optional(),
    }),
  );
  return handle((ctx) => publishAnnouncement(ctx.user, body));
}
