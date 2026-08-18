import { handle } from "@/lib/api";
import { guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET() {
  return handle(async (ctx) => {
    guard(ctx.user, "audit:read");
    return prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  });
}
