import { handle } from "@/lib/api";
import { hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.activityLog.findMany({
      where: { hostelId: hid },
      orderBy: { createdAt: "desc" },
      take: 80,
    });
  });
}
