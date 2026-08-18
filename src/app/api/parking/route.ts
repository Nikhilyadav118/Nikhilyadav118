import { z } from "zod";
import { VehicleMovementType, VehicleType } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { registerVehicle, scanVehicle, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, hostelId);
    const slots = await prisma.parkingSlot.findMany({
      where: { hostelId: hid },
      include: { vehicle: { include: { resident: { include: { user: true } }, movements: { orderBy: { occurredAt: "desc" }, take: 1 } } } },
      orderBy: [{ zone: "asc" }, { number: "asc" }],
    });
    const bikesInside = await prisma.vehicle.count({ where: { inside: true, resident: { hostelId: hid } } });
    const bikesOutside = await prisma.vehicle.count({ where: { inside: false, resident: { hostelId: hid } } });
    return {
      bikesInside,
      bikesOutside,
      availableSlots: slots.filter((s) => s.status === "AVAILABLE").length,
      slots,
    };
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["register", "scan"]).default("register"),
      residentId: z.string().optional(),
      type: z.nativeEnum(VehicleType).optional(),
      registrationNo: z.string().optional(),
      brand: z.string().optional(),
      model: z.string().optional(),
      color: z.string().optional(),
      parkingSlotId: z.string().optional(),
      vehicleId: z.string().optional(),
      movement: z.nativeEnum(VehicleMovementType).optional(),
    }),
  );
  return handle(async (ctx) => {
    if (body.action === "scan") return scanVehicle(ctx.user, body.vehicleId!, body.movement!);
    return registerVehicle(ctx.user, {
      residentId: body.residentId,
      type: body.type ?? VehicleType.BIKE,
      registrationNo: body.registrationNo!,
      brand: body.brand,
      model: body.model,
      color: body.color,
      parkingSlotId: body.parkingSlotId,
    });
  });
}
