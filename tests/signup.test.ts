import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { signupOwner, signupStudent } from "../src/lib/auth";
import { homeForRole } from "../src/lib/rbac";
import { AppError } from "../src/lib/errors";
import { Role } from "@prisma/client";

describe("signup", () => {
  it("creates an owner with a new organisation and hostel", async () => {
    const stamp = Date.now();
    const result = await signupOwner({
      name: "New Owner",
      email: `owner-${stamp}@rentify.test`,
      phone: `91${8000001000 + (stamp % 8999)}`,
      password: "OwnerPass1",
      organizationName: "Nova Hostels",
      hostelName: "Nova PG",
      city: "Pune",
    }, { session: false });
    expect(result.user.role).toBe(Role.OWNER);
    expect(result.hostelCode.length).toBeGreaterThan(2);
    expect(homeForRole(result.user.role)).toBe("/app");
    const hostel = await prisma.hostel.findFirst({ where: { code: result.hostelCode } });
    expect(hostel?.name).toBe("Nova PG");
  });

  it("lets a student join an existing property by code", async () => {
    const hostel = await prisma.hostel.findFirstOrThrow({ where: { code: "RD" } });
    const stamp = Date.now();
    const result = await signupStudent({
      name: "New Student",
      email: `student-${stamp}@rentify.test`,
      password: "StudentPass1",
      propertyCode: hostel.code,
    }, { session: false });
    expect(result.user.role).toBe(Role.RESIDENT);
    expect(homeForRole(result.user.role)).toBe("/resident");
    const resident = await prisma.resident.findUnique({ where: { userId: result.user.id } });
    expect(resident?.hostelId).toBe(hostel.id);
  });

  it("rejects an unknown property code", async () => {
    await expect(
      signupStudent({
        name: "Lost Student",
        email: `lost-${Date.now()}@rentify.test`,
        password: "StudentPass1",
        propertyCode: "NO-SUCH-PG",
      }, { session: false }),
    ).rejects.toBeInstanceOf(AppError);
  });
});
