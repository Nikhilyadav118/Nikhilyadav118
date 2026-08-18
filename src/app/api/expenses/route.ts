import { z } from "zod";
import { ExpenseCategory, PaymentMethod } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { addExpense, hostelScope, guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    guard(ctx.user, "finance:read");
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.expense.findMany({ where: { hostelId: hid }, orderBy: { date: "desc" } });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      hostelId: z.string().optional(),
      category: z.nativeEnum(ExpenseCategory),
      amount: z.number().positive(),
      date: z.string(),
      vendorName: z.string().optional(),
      paymentMethod: z.nativeEnum(PaymentMethod).optional(),
      notes: z.string().optional(),
    }),
  );
  return handle((ctx) => addExpense(ctx.user, body));
}
