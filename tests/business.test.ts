import { describe, expect, it, beforeAll } from "vitest";
import { Role } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { can } from "../src/lib/rbac";
import {
  assignBed,
  markAttendance,
  requestExit,
  scanExit,
  scanReturn,
  selectMeal,
  upsertMealsForDate,
  recordPayment,
  inventoryTxn,
  createResident,
} from "../src/lib/domain";
import { AttendanceMethod, AttendanceStatus, InventoryTxnType, MealChoice, MovementReason, PaymentMethod } from "@prisma/client";
import { AppError } from "../src/lib/errors";
import { hashPassword } from "../src/lib/auth";
import { issueQrToken, verifyQrToken } from "../src/lib/qr";

function adminUser(hostelId: string, organizationId: string) {
  return {
    id: "test-admin",
    name: "Test Admin",
    email: "admin@test",
    phone: null,
    role: Role.ADMIN,
    organizationId,
    hostelId,
    image: null,
    hostelIds: [hostelId],
  };
}

describe("Rentify PG business rules", () => {
  beforeAll(async () => {
    const hostel = await prisma.hostel.findFirst();
    if (!hostel) throw new Error("Seed the database before tests (npm run db:seed)");
  });

  it("enforces role permissions", () => {
    expect(can(Role.RESIDENT, "finance:write")).toBe(false);
    expect(can(Role.SECURITY, "scan:qr")).toBe(true);
    expect(can(Role.KITCHEN_STAFF, "food:write")).toBe(true);
    expect(can(Role.ACCOUNTANT, "finance:read")).toBe(true);
  });

  it("prevents double bed occupancy", async () => {
    const hostel = await prisma.hostel.findFirstOrThrow();
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "admin@rentify.test" } });
    const ctx = adminUser(hostel.id, hostel.organizationId);
    ctx.id = admin.id;
    const free = await prisma.bed.findFirstOrThrow({ where: { status: "AVAILABLE" } });
    const created = await createResident(ctx, {
      name: "Temp Occupant",
      email: `temp-${Date.now()}@rentify.test`,
      bedId: free.id,
      monthlyRent: 1000,
    });
    await expect(assignBed(ctx, created.id, free.id)).rejects.toBeInstanceOf(AppError);
  });

  it("prevents duplicate attendance", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "admin@rentify.test" } });
    const resident = await prisma.resident.findFirstOrThrow({ include: { user: true } });
    const ctx = adminUser(resident.hostelId, (await prisma.hostel.findUniqueOrThrow({ where: { id: resident.hostelId } })).organizationId);
    ctx.id = admin.id;
    const date = new Date("2099-01-01");
    await prisma.attendance.deleteMany({ where: { residentId: resident.id, date } });
    await markAttendance({
      user: ctx,
      residentId: resident.id,
      status: AttendanceStatus.PRESENT,
      method: AttendanceMethod.MANUAL,
      date,
    });
    await expect(
      markAttendance({
        user: ctx,
        residentId: resident.id,
        status: AttendanceStatus.PRESENT,
        method: AttendanceMethod.MANUAL,
        date,
      }),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("blocks return when resident is not outside", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "security@rentify.test" } });
    const resident = await prisma.resident.findFirstOrThrow({ where: { presence: "INSIDE" } });
    const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: resident.hostelId } });
    const ctx = {
      ...adminUser(hostel.id, hostel.organizationId),
      id: admin.id,
      role: Role.SECURITY,
    };
    await expect(scanReturn(ctx, resident.id)).rejects.toBeInstanceOf(AppError);
  });

  it("records exit and return", async () => {
    const security = await prisma.user.findFirstOrThrow({ where: { email: "security@rentify.test" } });
    const resident = await prisma.resident.findFirstOrThrow({
      where: { presence: "INSIDE", user: { email: "resident3@rentify.test" } },
    });
    const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: resident.hostelId } });
    const ctx = { ...adminUser(hostel.id, hostel.organizationId), id: security.id, role: Role.SECURITY };
    await requestExit(ctx, {
      reason: MovementReason.COLLEGE,
      expectedReturn: new Date(Date.now() + 3600000).toISOString(),
      residentId: resident.id,
    });
    await scanExit(ctx, resident.id);
    const outside = await prisma.resident.findUniqueOrThrow({ where: { id: resident.id } });
    expect(outside.presence).toBe("OUTSIDE");
    await scanReturn(ctx, resident.id);
    const inside = await prisma.resident.findUniqueOrThrow({ where: { id: resident.id } });
    expect(inside.presence).toBe("INSIDE");
  });

  it("closes meal selection after cutoff", async () => {
    const hostel = await prisma.hostel.findFirstOrThrow();
    const past = new Date(Date.now() - 86400000);
    await upsertMealsForDate(hostel.id, past);
    const meal = await prisma.meal.findFirstOrThrow({
      where: { hostelId: hostel.id, date: new Date(Date.UTC(past.getFullYear(), past.getMonth(), past.getDate())) },
    });
    await prisma.meal.update({ where: { id: meal.id }, data: { cutoffAt: new Date(Date.now() - 1000) } });
    const residentUser = await prisma.user.findFirstOrThrow({ where: { email: "resident1@rentify.test" } });
    await expect(
      selectMeal(
        {
          id: residentUser.id,
          name: residentUser.name,
          email: residentUser.email,
          phone: residentUser.phone,
          role: Role.RESIDENT,
          organizationId: residentUser.organizationId,
          hostelId: residentUser.hostelId,
          image: null,
          hostelIds: [hostel.id],
        },
        meal.id,
        MealChoice.TAKING,
      ),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("records inventory as transactions not overwrites", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "admin@rentify.test" } });
    const item = await prisma.inventoryItem.findFirstOrThrow();
    const before = Number(item.quantity);
    const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: item.hostelId } });
    const ctx = { ...adminUser(hostel.id, hostel.organizationId), id: admin.id };
    await inventoryTxn(ctx, { itemId: item.id, type: InventoryTxnType.IN, quantity: 2, notes: "test in" });
    const after = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(Number(after.quantity)).toBe(before + 2);
    const txns = await prisma.inventoryTransaction.count({ where: { itemId: item.id } });
    expect(txns).toBeGreaterThan(0);
  });

  it("records verified payments", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "accounts@rentify.test" } });
    const invoice = await prisma.invoice.findFirstOrThrow({ where: { status: "ISSUED" }, include: { resident: true } });
    const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: invoice.resident.hostelId } });
    const ctx = { ...adminUser(hostel.id, hostel.organizationId), id: admin.id, role: Role.ACCOUNTANT };
    const p = await recordPayment(ctx, {
      invoiceId: invoice.id,
      residentId: invoice.residentId,
      amount: 100,
      method: PaymentMethod.CASH,
      reference: "TEST",
    });
    expect(p.status).toBe("PAID");
  });

  it("issues expiring QR tokens without PII", async () => {
    const resident = await prisma.resident.findFirstOrThrow();
    const { token } = await issueQrToken({ kind: "resident", id: resident.id, hostelId: resident.hostelId });
    expect(token.includes(resident.residentCode)).toBe(false);
    const payload = await verifyQrToken(token, { consume: false });
    expect(payload.id).toBe(resident.id);
  });

  it("hashes passwords", async () => {
    const hash = await hashPassword("Demo@1234");
    expect(hash).not.toBe("Demo@1234");
    expect(hash.startsWith("$2")).toBe(true);
  });
});
