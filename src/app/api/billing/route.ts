import { z } from "zod";
import { PaymentMethod } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import {
  createPaymentIntent,
  generateRent,
  recordPayment,
  hostelScope,
  guard,
} from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { createHmac } from "node:crypto";
import { verifyPaymentWebhook } from "@/lib/domain";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    if (ctx.user.role === "RESIDENT") {
      return prisma.invoice.findMany({
        where: { resident: { userId: ctx.user.id } },
        include: { payments: true },
        orderBy: { createdAt: "desc" },
      });
    }
    guard(ctx.user, "finance:read");
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.invoice.findMany({
      where: { resident: { hostelId: hid } },
      include: { resident: { include: { user: true } }, payments: true },
      orderBy: { createdAt: "desc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["generate", "pay", "intent"]),
      hostelId: z.string().optional(),
      invoiceId: z.string().optional(),
      residentId: z.string().optional(),
      amount: z.number().optional(),
      method: z.nativeEnum(PaymentMethod).optional(),
      reference: z.string().optional(),
    }),
  );
  return handle(async (ctx) => {
    if (body.action === "generate") return generateRent(ctx.user, body.hostelId);
    if (body.action === "intent") return createPaymentIntent(ctx.user, body.invoiceId!);
    return recordPayment(ctx.user, {
      invoiceId: body.invoiceId,
      residentId: body.residentId!,
      amount: body.amount!,
      method: body.method ?? PaymentMethod.CASH,
      reference: body.reference,
    });
  });
}

export { createHmac, verifyPaymentWebhook };
