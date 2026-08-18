import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { recordVerifiedGatewayPayment, verifyPaymentWebhook } from "@/lib/domain";
import { toErrorResponse } from "@/lib/errors";
import { requireSession } from "@/lib/auth";

export async function GET() {
  const s = await requireSession();
  const payments = await prisma.payment.findMany({
    where:
      s.user.role === "RESIDENT"
        ? { resident: { userId: s.user.id } }
        : { resident: { hostelId: s.user.hostelId ?? undefined } },
    include: { resident: { include: { user: true } }, invoice: true, transaction: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return Response.json({ data: payments });
}

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const sig = req.headers.get("x-rentify-signature") || "";
    if (sig) {
      return Response.json({ data: await verifyPaymentWebhook(raw, sig) });
    }
    const session = await requireSession();
    const body = JSON.parse(raw) as { paymentId: string; simulate?: "success" | "fail" };
    if (process.env.PAYMENT_PROVIDER === "demo" && body.simulate === "success") {
      const p = await prisma.payment.findUniqueOrThrow({ where: { id: body.paymentId }, include: { transaction: true } });
      if (p.residentId) {
        const secret = process.env.PAYMENT_WEBHOOK_SECRET || "dev";
        const payload = JSON.stringify({ paymentId: body.paymentId, status: "PAID" });
        const signature = createHmac("sha256", secret).update(payload).digest("hex");
        return Response.json({ data: await verifyPaymentWebhook(payload, signature) });
      }
    }
    void session;
    return Response.json({ data: await recordVerifiedGatewayPayment(body.paymentId) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
