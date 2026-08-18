import { z } from "zod";
import { handle, parseJson } from "@/lib/api";
import { checkInVisitor, checkOutVisitor, hostelScope, guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, hostelId);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const visitors = await prisma.visitor.findMany({
      where: { hostelId: hid, entryTime: { gte: start } },
      include: { resident: { include: { user: true } } },
      orderBy: { entryTime: "desc" },
    });
    return {
      today: visitors.length,
      inside: visitors.filter((v) => !v.exitTime).length,
      overdue: visitors.filter((v) => !v.exitTime && Date.now() - v.entryTime.getTime() > 4 * 3600 * 1000).length,
      visitors,
    };
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["in", "out"]),
      visitorId: z.string().optional(),
      residentId: z.string().optional(),
      name: z.string().optional(),
      phone: z.string().optional(),
      purpose: z.string().optional(),
      idType: z.string().optional(),
      idNumber: z.string().optional(),
    }),
  );
  return handle(async (ctx) => {
    if (body.action === "out") return checkOutVisitor(ctx.user, body.visitorId!);
    return checkInVisitor(ctx.user, {
      residentId: body.residentId!,
      name: body.name!,
      phone: body.phone,
      purpose: body.purpose,
      idType: body.idType,
      idNumber: body.idNumber,
    });
  });
}
