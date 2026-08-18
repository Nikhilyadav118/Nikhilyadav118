import { z } from "zod";
import { handle, parseJson } from "@/lib/api";
import { updateHostelSettings, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.hostel.findUnique({ where: { id: hid } });
  });
}

export async function PATCH(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      hostelId: z.string(),
      curfewTime: z.string().optional(),
      graceMinutes: z.number().optional(),
      autoApproveExit: z.boolean().optional(),
      rules: z.string().optional(),
    }),
  );
  return handle((ctx) => updateHostelSettings(ctx.user, body.hostelId, body));
}
