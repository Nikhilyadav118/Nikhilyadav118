import { z } from "zod";
import { Role, StaffAttendanceStatus } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { markStaffAttendance, hostelScope, guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    guard(ctx.user, "staff:read");
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.user.findMany({
      where: {
        role: { not: Role.RESIDENT },
        deletedAt: null,
        OR: [{ hostelId: hid }, { propertyAccess: { some: { hostelId: hid } } }],
      },
      include: { staffProfile: { include: { attendance: { orderBy: { date: "desc" }, take: 14 } } } },
      orderBy: { name: "asc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["create", "attendance"]),
      name: z.string().optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      role: z.nativeEnum(Role).optional(),
      hostelId: z.string().optional(),
      salary: z.number().optional(),
      staffId: z.string().optional(),
      status: z.nativeEnum(StaffAttendanceStatus).optional(),
    }),
  );
  return handle(async (ctx) => {
    if (body.action === "attendance") {
      return markStaffAttendance(ctx.user, body.staffId!, body.status!);
    }
    guard(ctx.user, "staff:write");
    const hid = await hostelScope(ctx.user, body.hostelId);
    const u = await prisma.user.create({
      data: {
        organizationId: ctx.user.organizationId,
        hostelId: hid,
        name: body.name!,
        email: body.email?.toLowerCase(),
        phone: body.phone,
        role: body.role ?? Role.WARDEN,
        passwordHash: await hashPassword("Demo@1234"),
      },
    });
    await prisma.userPropertyAccess.create({ data: { userId: u.id, hostelId: hid } });
    await prisma.staffProfile.create({ data: { userId: u.id, salary: body.salary } });
    return u;
  });
}
