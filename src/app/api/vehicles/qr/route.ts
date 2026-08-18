import QRCode from "qrcode";
import { handle } from "@/lib/api";
import { issueQrToken } from "@/lib/qr";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { guard } from "@/lib/domain";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("vehicleId");
  return handle(async (ctx) => {
    if (!id) throw new AppError("vehicleId required");
    const v = await prisma.vehicle.findUnique({
      where: { id },
      include: { resident: true },
    });
    if (!v) throw new AppError("Vehicle not found", 404);
    if (ctx.user.role === "RESIDENT" && v.resident.userId !== ctx.user.id) {
      throw new AppError("Not your vehicle", 403);
    }
    if (ctx.user.role !== "RESIDENT") guard(ctx.user, "parking:read");
    const { token, expiresIn } = await issueQrToken({
      kind: "vehicle",
      id: v.id,
      hostelId: v.resident.hostelId,
    });
    const dataUrl = await QRCode.toDataURL(token, { margin: 1, width: 280 });
    return { token, expiresIn, dataUrl, registrationNo: v.registrationNo };
  });
}
