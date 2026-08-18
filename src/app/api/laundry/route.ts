import { z } from "zod";
import { LaundryStatus } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { createLaundry, updateLaundry, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    if (ctx.user.role === "RESIDENT") {
      return prisma.laundryRequest.findMany({
        where: { resident: { userId: ctx.user.id } },
        orderBy: { createdAt: "desc" },
      });
    }
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.laundryRequest.findMany({
      where: { resident: { hostelId: hid } },
      include: { resident: { include: { user: true } } },
      orderBy: { createdAt: "desc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({ itemCount: z.number().int().min(1), slotAt: z.string().optional(), notes: z.string().optional() }),
  );
  return handle((ctx) => createLaundry(ctx.user, body));
}

export async function PATCH(req: Request) {
  const body = await parseJson(
    req,
    z.object({ id: z.string(), status: z.nativeEnum(LaundryStatus), charges: z.number().optional() }),
  );
  return handle((ctx) => updateLaundry(ctx.user, body.id, body.status, body.charges));
}
