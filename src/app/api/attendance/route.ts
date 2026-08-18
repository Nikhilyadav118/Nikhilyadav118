import { z } from "zod";
import { AttendanceMethod, AttendanceStatus } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { markAttendance, hostelScope, guard, toCsv } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { todayDate } from "@/lib/utils";
import { toErrorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    guard(session.user, "attendance:read");
    const sp = new URL(req.url).searchParams;
    const hid = await hostelScope(session.user, sp.get("hostelId"));
    const date = sp.get("date") ? todayDate(new Date(sp.get("date")!)) : todayDate();
    const rows = await prisma.attendance.findMany({
      where: {
        date,
        resident: { hostelId: hid },
        ...(sp.get("status") ? { status: sp.get("status") as AttendanceStatus } : {}),
      },
      include: { resident: { include: { user: true, bed: { include: { room: true } } } } },
      orderBy: { time: "desc" },
    });
    const grouped = await prisma.attendance.groupBy({
      by: ["status"],
      where: { date, resident: { hostelId: hid } },
      _count: true,
    });
    const present = grouped.find((g) => g.status === "PRESENT")?._count ?? 0;
    const absent = grouped.find((g) => g.status === "ABSENT")?._count ?? 0;
    const leave = grouped.find((g) => g.status === "LEAVE")?._count ?? 0;
    const late = grouped.find((g) => g.status === "LATE")?._count ?? 0;
    const total = present + absent + leave + late;
    if (sp.get("format") === "csv") {
      return new Response(
        toCsv(
          rows.map((r) => ({
            resident: r.resident.user.name,
            room: r.resident.bed?.room.number,
            status: r.status,
            time: r.time.toISOString(),
            method: r.method,
          })),
        ),
        {
          headers: {
            "Content-Type": "text/csv",
            "Content-Disposition": "attachment; filename=attendance.csv",
          },
        },
      );
    }
    return Response.json({
      data: { present, absent, leave, late, rate: total ? Math.round((present / total) * 1000) / 10 : 0, rows },
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      residentId: z.string(),
      status: z.nativeEnum(AttendanceStatus),
      method: z.nativeEnum(AttendanceMethod).optional(),
      location: z.string().optional(),
    }),
  );
  return handle((ctx) =>
    markAttendance({
      user: ctx.user,
      residentId: body.residentId,
      status: body.status,
      method: body.method ?? AttendanceMethod.MANUAL,
      location: body.location,
    }),
  );
}
