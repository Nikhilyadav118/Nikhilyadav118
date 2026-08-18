import { z } from "zod";
import { handle, parseJson } from "@/lib/api";
import { createResident, listResidents, hostelScope, guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/errors";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return handle((ctx) => listResidents(ctx.user, sp.get("hostelId") || undefined, sp.get("q") || undefined));
}

export async function POST(req: Request) {
  const schema = z.object({
    hostelId: z.string().optional(),
    name: z.string().min(2),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    password: z.string().optional(),
    monthlyRent: z.number().optional(),
    securityDeposit: z.number().optional(),
    foodPlan: z.string().optional(),
    joiningDate: z.string().optional(),
    bedId: z.string().optional(),
  });
  const body = await parseJson(req, schema);
  return handle((ctx) => createResident(ctx.user, body));
}

export async function PATCH(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      id: z.string(),
      foodPlan: z.string().optional(),
      monthlyRent: z.number().optional(),
    }),
  );
  return handle(async (ctx) => {
    guard(ctx.user, "residents:write");
    const r = await prisma.resident.findUnique({ where: { id: body.id } });
    if (!r) throw new NotFoundError("Resident not found.");
    await hostelScope(ctx.user, r.hostelId);
    return prisma.resident.update({
      where: { id: body.id },
      data: { foodPlan: body.foodPlan, monthlyRent: body.monthlyRent },
    });
  });
}
