import { describe, expect, it } from "vitest";
import { homeForRole } from "../src/lib/rbac";
import { Role } from "@prisma/client";
import { greetingFor, money } from "../src/lib/utils";

describe("auth routing and formatting", () => {
  it("routes roles to the correct home", () => {
    expect(homeForRole(Role.OWNER)).toBe("/app");
    expect(homeForRole(Role.SECURITY)).toBe("/security");
    expect(homeForRole(Role.KITCHEN_STAFF)).toBe("/kitchen");
    expect(homeForRole(Role.MAINTENANCE_STAFF)).toBe("/maintenance");
    expect(homeForRole(Role.RESIDENT)).toBe("/resident");
    expect(homeForRole(Role.ACCOUNTANT)).toBe("/app/billing");
  });

  it("formats currency", () => {
    expect(money(11000)).toContain("11,000");
  });

  it("greets by time of day", () => {
    expect(greetingFor(new Date("2026-01-01T08:00:00"))).toBe("Good morning");
  });
});
