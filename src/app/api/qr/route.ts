import { z } from "zod";
import QRCode from "qrcode";
import { handle, parseJson } from "@/lib/api";
import { issueQrToken, verifyQrToken } from "@/lib/qr";
import { markAttendance, scanExit, scanReturn, scanVehicle } from "@/lib/domain";
import { prisma } from "@/lib/prisma";
import { AttendanceMethod, AttendanceStatus, VehicleMovementType } from "@prisma/client";
import { AppError } from "@/lib/errors";

export async function GET() {
  return handle(async (ctx) => {
    if (ctx.user.role === "RESIDENT") {
      const r = await prisma.resident.findUnique({ where: { userId: ctx.user.id } });
      if (!r) throw new AppError("Resident profile missing", 404);
      const { token, expiresIn } = await issueQrToken({ kind: "resident", id: r.id, hostelId: r.hostelId });
      const dataUrl = await QRCode.toDataURL(token, { margin: 1, width: 280 });
      return { token, expiresIn, dataUrl, kind: "resident", label: r.residentCode };
    }
    throw new AppError("Only residents can view their QR here.", 403);
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      token: z.string().min(10),
      intent: z.enum(["attendance", "exit", "return", "vehicle-entry", "vehicle-exit", "preview"]),
    }),
  );
  return handle(async (ctx) => {
    const payload = await verifyQrToken(body.token, { consume: body.intent !== "preview" });
    if (ctx.user.hostelId && payload.hostelId !== ctx.user.hostelId && ctx.user.role !== "SUPER_ADMIN" && ctx.user.role !== "OWNER") {
      throw new AppError("QR belongs to a different property.", 403);
    }
    if (body.intent === "preview") {
      if (payload.kind === "resident") {
        const r = await prisma.resident.findUnique({
          where: { id: payload.id },
          include: { user: true, bed: { include: { room: true } } },
        });
        return { payload, resident: r };
      }
      if (payload.kind === "vehicle") {
        const v = await prisma.vehicle.findUnique({
          where: { id: payload.id },
          include: { resident: { include: { user: true } }, parkingSlot: true },
        });
        return { payload, vehicle: v };
      }
    }
    if (payload.kind === "resident") {
      if (body.intent === "attendance") {
        const row = await markAttendance({
          user: ctx.user,
          residentId: payload.id,
          status: AttendanceStatus.PRESENT,
          method: AttendanceMethod.QR,
        });
        const r = await prisma.resident.findUnique({
          where: { id: payload.id },
          include: { user: true, bed: { include: { room: true } } },
        });
        return { ok: true, attendance: row, resident: r };
      }
      if (body.intent === "exit") return scanExit(ctx.user, payload.id);
      if (body.intent === "return") return scanReturn(ctx.user, payload.id);
    }
    if (payload.kind === "vehicle") {
      const type = body.intent === "vehicle-exit" ? VehicleMovementType.EXIT : VehicleMovementType.ENTRY;
      return scanVehicle(ctx.user, payload.id, type);
    }
    throw new AppError("Unsupported QR intent.");
  });
}
