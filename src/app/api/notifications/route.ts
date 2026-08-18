import { handle } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  return handle(async (ctx) => {
    const rows = await prisma.notification.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return rows;
  });
}

export async function PATCH() {
  return handle(async (ctx) => {
    await prisma.notification.updateMany({
      where: { userId: ctx.user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  });
}
