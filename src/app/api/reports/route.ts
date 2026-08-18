import { handle } from "@/lib/api";
import { reportsBundle, toCsv, hostelScope, guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { toErrorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const sp = new URL(req.url).searchParams;
    const hid = sp.get("hostelId") || undefined;
    if (sp.get("format") === "csv") {
      guard(session.user, "reports:read");
      const scoped = await hostelScope(session.user, hid);
      const residents = await prisma.resident.findMany({
        where: { hostelId: scoped, deletedAt: null },
        include: { user: true, bed: { include: { room: true } } },
      });
      return new Response(
        toCsv(
          residents.map((r) => ({
            code: r.residentCode,
            name: r.user.name,
            status: r.status,
            room: r.bed?.room.number,
            rent: r.monthlyRent.toString(),
          })),
        ),
        { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=residents.csv" } },
      );
    }
    return handle((ctx) => reportsBundle(ctx.user, hid));
  } catch (e) {
    return toErrorResponse(e);
  }
}
