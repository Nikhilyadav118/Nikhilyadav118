import { Role } from "@prisma/client";
import { ForbiddenError } from "./errors";

export type Permission =
  | "dashboard:manage"
  | "dashboard:ops"
  | "dashboard:security"
  | "dashboard:kitchen"
  | "dashboard:maintenance"
  | "dashboard:resident"
  | "residents:read"
  | "residents:write"
  | "rooms:read"
  | "rooms:write"
  | "attendance:read"
  | "attendance:write"
  | "movement:read"
  | "movement:write"
  | "food:read"
  | "food:write"
  | "visitors:read"
  | "visitors:write"
  | "parking:read"
  | "parking:write"
  | "laundry:read"
  | "laundry:write"
  | "maintenance:read"
  | "maintenance:write"
  | "complaints:read"
  | "complaints:write"
  | "finance:read"
  | "finance:write"
  | "staff:read"
  | "staff:write"
  | "tasks:read"
  | "tasks:write"
  | "inventory:read"
  | "inventory:write"
  | "announcements:write"
  | "reports:read"
  | "audit:read"
  | "settings:write"
  | "emergency:write"
  | "scan:qr";

const ALL_STAFF: Role[] = [
  Role.SUPER_ADMIN,
  Role.OWNER,
  Role.ADMIN,
  Role.WARDEN,
  Role.ACCOUNTANT,
  Role.SECURITY,
  Role.KITCHEN_STAFF,
  Role.CLEANING_STAFF,
  Role.MAINTENANCE_STAFF,
];

const MANAGERS: Role[] = [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN, Role.WARDEN];
const FINANCE: Role[] = [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN, Role.ACCOUNTANT];
const OPS: Role[] = [...MANAGERS, Role.SECURITY];

const map: Record<Permission, Role[]> = {
  "dashboard:manage": [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN, Role.WARDEN, Role.ACCOUNTANT],
  "dashboard:ops": MANAGERS,
  "dashboard:security": [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN, Role.WARDEN, Role.SECURITY],
  "dashboard:kitchen": [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN, Role.WARDEN, Role.KITCHEN_STAFF],
  "dashboard:maintenance": [
    Role.SUPER_ADMIN,
    Role.OWNER,
    Role.ADMIN,
    Role.WARDEN,
    Role.MAINTENANCE_STAFF,
    Role.CLEANING_STAFF,
  ],
  "dashboard:resident": [Role.RESIDENT],
  "residents:read": [...MANAGERS, Role.SECURITY, Role.ACCOUNTANT],
  "residents:write": MANAGERS,
  "rooms:read": [...MANAGERS, Role.SECURITY],
  "rooms:write": MANAGERS,
  "attendance:read": [...MANAGERS, Role.SECURITY],
  "attendance:write": [...MANAGERS, Role.SECURITY],
  "movement:read": [...MANAGERS, Role.SECURITY],
  "movement:write": [...MANAGERS, Role.SECURITY, Role.RESIDENT],
  "food:read": [...MANAGERS, Role.KITCHEN_STAFF, Role.RESIDENT],
  "food:write": [...MANAGERS, Role.KITCHEN_STAFF],
  "visitors:read": [...MANAGERS, Role.SECURITY, Role.RESIDENT],
  "visitors:write": [...MANAGERS, Role.SECURITY, Role.RESIDENT],
  "parking:read": [...MANAGERS, Role.SECURITY, Role.RESIDENT],
  "parking:write": [...MANAGERS, Role.SECURITY],
  "laundry:read": [...MANAGERS, Role.CLEANING_STAFF, Role.RESIDENT],
  "laundry:write": [...MANAGERS, Role.CLEANING_STAFF, Role.RESIDENT],
  "maintenance:read": [...MANAGERS, Role.MAINTENANCE_STAFF, Role.RESIDENT],
  "maintenance:write": [...MANAGERS, Role.MAINTENANCE_STAFF, Role.RESIDENT],
  "complaints:read": [...MANAGERS, Role.RESIDENT],
  "complaints:write": [...MANAGERS, Role.RESIDENT],
  "finance:read": FINANCE,
  "finance:write": FINANCE,
  "staff:read": MANAGERS,
  "staff:write": [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN],
  "tasks:read": ALL_STAFF,
  "tasks:write": [...MANAGERS, Role.MAINTENANCE_STAFF, Role.CLEANING_STAFF],
  "inventory:read": [...MANAGERS, Role.KITCHEN_STAFF, Role.CLEANING_STAFF],
  "inventory:write": [...MANAGERS, Role.KITCHEN_STAFF],
  "announcements:write": MANAGERS,
  "reports:read": [...MANAGERS, Role.ACCOUNTANT],
  "audit:read": [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN],
  "settings:write": [Role.SUPER_ADMIN, Role.OWNER, Role.ADMIN],
  "emergency:write": [...MANAGERS, Role.SECURITY],
  "scan:qr": [...MANAGERS, Role.SECURITY],
};

export function can(role: Role, permission: Permission) {
  return map[permission].includes(role);
}

export function assertCan(role: Role, permission: Permission) {
  if (!can(role, permission)) {
    throw new ForbiddenError("You do not have access to this module.");
  }
}

export function homeForRole(role: Role) {
  switch (role) {
    case Role.SECURITY:
      return "/security";
    case Role.KITCHEN_STAFF:
      return "/kitchen";
    case Role.MAINTENANCE_STAFF:
    case Role.CLEANING_STAFF:
      return "/maintenance";
    case Role.RESIDENT:
      return "/resident";
    case Role.ACCOUNTANT:
      return "/app/billing";
    default:
      return "/app";
  }
}

export const NAV = {
  overview: { href: "/app", label: "Overview", permission: "dashboard:manage" as Permission },
  operations: [
    { href: "/app/residents", label: "Residents", permission: "residents:read" as Permission },
    { href: "/app/rooms", label: "Rooms & Beds", permission: "rooms:read" as Permission },
    { href: "/app/attendance", label: "Attendance", permission: "attendance:read" as Permission },
    { href: "/app/movement", label: "Movement", permission: "movement:read" as Permission },
    { href: "/app/food", label: "Food", permission: "food:read" as Permission },
    { href: "/app/visitors", label: "Visitors", permission: "visitors:read" as Permission },
    { href: "/app/parking", label: "Parking", permission: "parking:read" as Permission },
    { href: "/app/laundry", label: "Laundry", permission: "laundry:read" as Permission },
    { href: "/app/maintenance", label: "Maintenance", permission: "maintenance:read" as Permission },
    { href: "/app/complaints", label: "Complaints", permission: "complaints:read" as Permission },
  ],
  finance: [
    { href: "/app/billing", label: "Rent & Billing", permission: "finance:read" as Permission },
    { href: "/app/payments", label: "Payments", permission: "finance:read" as Permission },
    { href: "/app/expenses", label: "Expenses", permission: "finance:read" as Permission },
  ],
  management: [
    { href: "/app/staff", label: "Staff", permission: "staff:read" as Permission },
    { href: "/app/tasks", label: "Tasks", permission: "tasks:read" as Permission },
    { href: "/app/inventory", label: "Inventory", permission: "inventory:read" as Permission },
    { href: "/app/announcements", label: "Announcements", permission: "announcements:write" as Permission },
  ],
  insights: [
    { href: "/app/reports", label: "Reports", permission: "reports:read" as Permission },
    { href: "/app/analytics", label: "Analytics", permission: "reports:read" as Permission },
    { href: "/app/activity", label: "Activity Logs", permission: "dashboard:manage" as Permission },
  ],
  system: [
    { href: "/app/notifications", label: "Notifications", permission: "dashboard:manage" as Permission },
    { href: "/app/settings", label: "Settings", permission: "settings:write" as Permission },
    { href: "/app/audit", label: "Audit logs", permission: "audit:read" as Permission },
  ],
};
