import { z } from "zod";
import { MovementReason } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { livePresence, requestExit, scanExit, scanReturn } from "@/lib/domain";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle((ctx) => livePresence(ctx.user, hostelId));
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["request-exit", "scan-exit", "scan-return"]),
      residentId: z.string().optional(),
      reason: z.nativeEnum(MovementReason).optional(),
      expectedReturn: z.string().optional(),
      notes: z.string().optional(),
    }),
  );
  return handle(async (ctx) => {
    if (body.action === "request-exit") {
      return requestExit(ctx.user, {
        reason: body.reason ?? MovementReason.PERSONAL,
        expectedReturn: body.expectedReturn!,
        notes: body.notes,
        residentId: body.residentId,
      });
    }
    if (body.action === "scan-exit") return scanExit(ctx.user, body.residentId!);
    return scanReturn(ctx.user, body.residentId!);
  });
}
