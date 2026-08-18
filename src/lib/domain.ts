import {
  AttendanceMethod,
  AttendanceStatus,
  BedStatus,
  ComplaintCategory,
  ComplaintStatus,
  EmergencyStatus,
  EmergencyType,
  ExpenseCategory,
  InventoryTxnType,
  InvoiceStatus,
  LaundryStatus,
  MaintenanceCategory,
  MaintenanceStatus,
  MealChoice,
  MealType,
  MovementReason,
  MovementType,
  PaymentMethod,
  PaymentStatus,
  PresenceStatus,
  Prisma,
  RequestPriority,
  ResidentStatus,
  Role,
  StaffAttendanceStatus,
  TaskStatus,
  UserStatus,
  VehicleMovementType,
  VehicleType,
  Visitor,
} from "@prisma/client";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "./prisma";
import { AppError, ConflictError, NotFoundError } from "./errors";
import type { AuthUser } from "./auth";
import { hashPassword } from "./auth";
import { assertCan, type Permission } from "./rbac";
import { logActivity, audit, notifyUsers, staffUserIds } from "./observability";
import { parseHHMM, todayDate } from "./utils";
import { ActivityType } from "@prisma/client";

export function guard(user: AuthUser, permission: Permission) {
  assertCan(user.role, permission);
}

export async function hostelScope(user: AuthUser, hostelId?: string | null) {
  let id = hostelId || user.hostelId;
  if (!id && user.role === Role.OWNER && user.organizationId) {
    const first = await prisma.hostel.findFirst({
      where: { organizationId: user.organizationId, deletedAt: null },
      orderBy: { createdAt: "asc" },
    });
    id = first?.id ?? null;
  }
  if (!id && user.hostelIds[0]) id = user.hostelIds[0];
  if (!id) throw new AppError("Select a property first.");
  if (user.role === Role.SUPER_ADMIN) return id;
  if (user.role === Role.OWNER) {
    const h = await prisma.hostel.findUnique({ where: { id } });
    if (!h || h.organizationId !== user.organizationId) {
      throw new AppError("You cannot access this property.", 403);
    }
    return id;
  }
  if (user.hostelId !== id && !user.hostelIds.includes(id)) {
    throw new AppError("You cannot access this property.", 403);
  }
  return id;
}

async function getResidentForUser(user: AuthUser) {
  const r = await prisma.resident.findUnique({ where: { userId: user.id } });
  if (!r) throw new AppError("Resident profile not found.", 404);
  return r;
}

export async function dashboardMetrics(user: AuthUser, hostelId?: string) {
  guard(user, "dashboard:manage");
  const hid = await hostelScope(user, hostelId);
  const today = todayDate();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const [
    residents,
    beds,
    present,
    late,
    leave,
    overdueInvoices,
    paidToday,
    complaints,
    maintenance,
    visitors,
    bikesInside,
    slots,
    outside,
  ] = await Promise.all([
    prisma.resident.count({
      where: { hostelId: hid, deletedAt: null, status: { not: ResidentStatus.CHECKED_OUT } },
    }),
    prisma.bed.findMany({
      where: { room: { floor: { building: { hostelId: hid } } } },
      select: { status: true },
    }),
    prisma.attendance.count({
      where: { date: today, status: AttendanceStatus.PRESENT, resident: { hostelId: hid } },
    }),
    prisma.attendance.count({
      where: { date: today, status: AttendanceStatus.LATE, resident: { hostelId: hid } },
    }),
    prisma.attendance.count({
      where: { date: today, status: AttendanceStatus.LEAVE, resident: { hostelId: hid } },
    }),
    prisma.invoice.count({
      where: {
        status: { in: [InvoiceStatus.OVERDUE, InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID] },
        resident: { hostelId: hid },
        dueDate: { lt: new Date() },
      },
    }),
    prisma.payment.aggregate({
      where: {
        status: PaymentStatus.PAID,
        paidAt: { gte: start, lte: end },
        resident: { hostelId: hid },
      },
      _sum: { amount: true },
    }),
    prisma.complaint.count({
      where: {
        status: { in: [ComplaintStatus.OPEN, ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS] },
        resident: { hostelId: hid },
      },
    }),
    prisma.maintenanceRequest.count({
      where: {
        hostelId: hid,
        status: { in: [MaintenanceStatus.OPEN, MaintenanceStatus.ASSIGNED, MaintenanceStatus.IN_PROGRESS, MaintenanceStatus.WAITING] },
      },
    }),
    prisma.visitor.count({ where: { hostelId: hid, entryTime: { gte: start, lte: end } } }),
    prisma.vehicle.count({ where: { inside: true, resident: { hostelId: hid } } }),
    prisma.parkingSlot.findMany({ where: { hostelId: hid }, select: { status: true } }),
    prisma.resident.count({
      where: { hostelId: hid, presence: PresenceStatus.OUTSIDE, deletedAt: null },
    }),
  ]);

  const occupiedBeds = beds.filter((b) => b.status === BedStatus.OCCUPIED).length;
  const availableBeds = beds.filter((b) => b.status === BedStatus.AVAILABLE).length;
  const occupancy = beds.length ? Math.round((occupiedBeds / beds.length) * 1000) / 10 : 0;
  const lateReturns = await prisma.movement.count({
    where: {
      type: MovementType.EXIT,
      resident: { hostelId: hid, presence: PresenceStatus.OUTSIDE },
      expectedReturn: { lt: new Date() },
    },
  });
  const lowStock = await prisma.inventoryItem.count({
    where: { hostelId: hid, quantity: { lte: prisma.inventoryItem.fields.reorderLevel } },
  }).catch(async () => {
    const items = await prisma.inventoryItem.findMany({ where: { hostelId: hid } });
    return items.filter((i) => Number(i.quantity) <= Number(i.reorderLevel)).length;
  });

  const attention: string[] = [];
  if (outside) attention.push(`${outside} resident${outside === 1 ? " is" : "s are"} currently outside`);
  if (lateReturns) attention.push(`${lateReturns} resident${lateReturns === 1 ? " has" : "s have"} not returned`);
  if (overdueInvoices) attention.push(`${overdueInvoices} rent payment${overdueInvoices === 1 ? " is" : "s are"} overdue`);
  if (maintenance) attention.push(`${maintenance} maintenance request${maintenance === 1 ? "" : "s"} need action`);
  if (complaints) attention.push(`${complaints} complaint${complaints === 1 ? " is" : "s are"} unresolved`);
  if (lowStock) attention.push(`Kitchen/inventory stock is low on ${lowStock} item${lowStock === 1 ? "" : "s"}`);

  const activity = await prisma.activityLog.findMany({
    where: { hostelId: hid },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return {
    hostelId: hid,
    totalResidents: residents,
    occupancy,
    presentToday: present,
    outsideNow: outside,
    lateReturns,
    availableBeds,
    pendingRent: overdueInvoices,
    todayCollection: Number(paidToday._sum.amount || 0),
    openComplaints: complaints,
    pendingMaintenance: maintenance,
    todaysVisitors: visitors,
    bikesParked: bikesInside,
    availableSlots: slots.filter((s) => s.status === "AVAILABLE").length,
    lateAttendance: late,
    onLeave: leave,
    attention,
    activity,
  };
}

export async function occupancyMap(user: AuthUser, hostelId?: string) {
  guard(user, "rooms:read");
  const hid = await hostelScope(user, hostelId);
  const buildings = await prisma.building.findMany({
    where: { hostelId: hid },
    orderBy: { name: "asc" },
    include: {
      floors: {
        orderBy: { number: "desc" },
        include: {
          rooms: {
            orderBy: { number: "asc" },
            include: { beds: { orderBy: { label: "asc" }, include: { residents: { include: { user: true } } } } },
          },
        },
      },
    },
  });
  return buildings.map((b) => ({
    ...b,
    floors: b.floors.map((f) => ({
      ...f,
      rooms: f.rooms.map((r) => {
        const occ = r.beds.filter((bed) => bed.status === BedStatus.OCCUPIED).length;
        const fill = occ === 0 ? "empty" : occ >= r.beds.length ? "full" : "partial";
        return { ...r, occupancy: occ, fill };
      }),
    })),
  }));
}

export async function listResidents(user: AuthUser, hostelId?: string, q?: string) {
  guard(user, "residents:read");
  const hid = await hostelScope(user, hostelId);
  return prisma.resident.findMany({
    where: {
      hostelId: hid,
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { residentCode: { contains: q, mode: "insensitive" } },
              { user: { name: { contains: q, mode: "insensitive" } } },
              { user: { email: { contains: q, mode: "insensitive" } } },
              { user: { phone: { contains: q } } },
            ],
          }
        : {}),
    },
    include: {
      user: true,
      bed: { include: { room: { include: { floor: { include: { building: true } } } } } },
      emergencyContacts: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createResident(
  user: AuthUser,
  input: {
    hostelId?: string;
    name: string;
    email?: string;
    phone?: string;
    password?: string;
    monthlyRent?: number;
    securityDeposit?: number;
    foodPlan?: string;
    joiningDate?: string;
    bedId?: string;
  },
) {
  guard(user, "residents:write");
  const hid = await hostelScope(user, input.hostelId);
  const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: hid } });
  const count = await prisma.resident.count({ where: { hostelId: hid } });
  const code = `${hostel.code}-${String(count + 1).padStart(4, "0")}`;
  const passwordHash = await hashPassword(input.password || "Demo@1234");

  const created = await prisma.$transaction(async (tx) => {
    if (input.bedId) {
      const bed = await tx.bed.findUnique({ where: { id: input.bedId } });
      if (!bed) throw new NotFoundError("Bed not found.");
      if (bed.status !== BedStatus.AVAILABLE && bed.status !== BedStatus.RESERVED) {
        throw new ConflictError("This bed is not available.");
      }
    }
    const u = await tx.user.create({
      data: {
        organizationId: hostel.organizationId,
        hostelId: hid,
        name: input.name,
        email: input.email?.toLowerCase() || null,
        phone: input.phone || null,
        passwordHash,
        role: Role.RESIDENT,
        status: UserStatus.ACTIVE,
      },
    });
    const r = await tx.resident.create({
      data: {
        userId: u.id,
        hostelId: hid,
        residentCode: code,
        status: ResidentStatus.CHECKED_IN,
        presence: PresenceStatus.INSIDE,
        joiningDate: input.joiningDate ? new Date(input.joiningDate) : new Date(),
        foodPlan: input.foodPlan,
        monthlyRent: input.monthlyRent ?? 0,
        securityDeposit: input.securityDeposit ?? 0,
        bedId: input.bedId,
      },
    });
    if (input.bedId) {
      await tx.bed.update({ where: { id: input.bedId }, data: { status: BedStatus.OCCUPIED } });
      await tx.residentAssignment.create({ data: { residentId: r.id, bedId: input.bedId } });
    }
    return tx.resident.findUniqueOrThrow({ where: { id: r.id }, include: { user: true, bed: true } });
  });

  await logActivity({
    hostelId: hid,
    type: ActivityType.RESIDENT_REGISTERED,
    message: `${created.user.name} registered as ${code}`,
    actorId: user.id,
    entityType: "Resident",
    entityId: created.id,
  });
  if (input.bedId) {
    await logActivity({
      hostelId: hid,
      type: ActivityType.BED_ASSIGNED,
      message: `${created.user.name} assigned to a bed`,
      actorId: user.id,
      entityType: "Bed",
      entityId: input.bedId,
    });
  }
  await audit({
    user,
    hostelId: hid,
    action: "CREATE",
    module: "residents",
    entity: "Resident",
    entityId: created.id,
    next: { code, name: input.name },
  });
  return created;
}

export async function assignBed(user: AuthUser, residentId: string, bedId: string, reason?: string) {
  guard(user, "residents:write");
  return prisma.$transaction(async (tx) => {
    const resident = await tx.resident.findUnique({ where: { id: residentId }, include: { user: true } });
    if (!resident) throw new NotFoundError("Resident not found.");
    await hostelScope(user, resident.hostelId);
    const bed = await tx.bed.findUnique({
      where: { id: bedId },
      include: { room: { include: { floor: { include: { building: true } } } } },
    });
    if (!bed) throw new NotFoundError("Bed not found.");
    if (bed.room.floor.building.hostelId !== resident.hostelId) {
      throw new AppError("Bed belongs to a different property.", 400);
    }
    if (bed.status === BedStatus.OCCUPIED) throw new ConflictError("One bed can have only one active resident.");
    if (bed.status === BedStatus.BLOCKED || bed.status === BedStatus.MAINTENANCE) {
      throw new ConflictError("This bed cannot be assigned right now.");
    }
    if (resident.bedId) {
      await tx.residentAssignment.updateMany({
        where: { residentId, endedAt: null },
        data: { endedAt: new Date() },
      });
      await tx.bed.update({ where: { id: resident.bedId }, data: { status: BedStatus.AVAILABLE } });
      await tx.roomTransfer.create({
        data: { residentId, fromBedId: resident.bedId, toBedId: bedId, reason, transferredById: user.id },
      });
    }
    await tx.bed.update({ where: { id: bedId }, data: { status: BedStatus.OCCUPIED } });
    await tx.resident.update({ where: { id: residentId }, data: { bedId } });
    await tx.residentAssignment.create({ data: { residentId, bedId } });
    return { ok: true, residentId, bedId };
  }).then(async (res) => {
    const r = await prisma.resident.findUniqueOrThrow({ where: { id: residentId }, include: { user: true } });
    await logActivity({
      hostelId: r.hostelId,
      type: ActivityType.ROOM_ASSIGNED,
      message: `${r.user.name} room/bed assignment updated`,
      actorId: user.id,
      entityId: residentId,
      entityType: "Resident",
    });
    return res;
  });
}

export async function updateResidentStatus(
  user: AuthUser,
  residentId: string,
  status: ResidentStatus,
) {
  guard(user, "residents:write");
  const resident = await prisma.resident.findUnique({ where: { id: residentId }, include: { user: true } });
  if (!resident) throw new NotFoundError("Resident not found.");
  await hostelScope(user, resident.hostelId);
  const data: Prisma.ResidentUpdateInput = { status };
  if (status === ResidentStatus.CHECKED_OUT) {
    data.presence = PresenceStatus.OUTSIDE;
    data.checkoutDate = new Date();
    data.bed = { disconnect: true };
    if (resident.bedId) {
      await prisma.$transaction([
        prisma.bed.update({ where: { id: resident.bedId }, data: { status: BedStatus.AVAILABLE } }),
        prisma.residentAssignment.updateMany({
          where: { residentId, endedAt: null },
          data: { endedAt: new Date() },
        }),
      ]);
    }
  }
  if (status === ResidentStatus.NOTICE_PERIOD) {
    data.noticeEndDate = new Date(Date.now() + 30 * 86400 * 1000);
  }
  if (status === ResidentStatus.SUSPENDED) {
    await prisma.user.update({ where: { id: resident.userId }, data: { status: UserStatus.SUSPENDED } });
  }
  const next = await prisma.resident.update({ where: { id: residentId }, data });
  await audit({
    user,
    hostelId: resident.hostelId,
    action: "STATUS",
    module: "residents",
    entity: "Resident",
    entityId: residentId,
    previous: { status: resident.status },
    next: { status },
  });
  return next;
}

export async function markAttendance(input: {
  user: AuthUser;
  residentId: string;
  status: AttendanceStatus;
  method: AttendanceMethod;
  location?: string;
  device?: string;
  date?: Date;
}) {
  if (input.user.role !== Role.RESIDENT) guard(input.user, "attendance:write");
  const resident = await prisma.resident.findUnique({ where: { id: input.residentId }, include: { user: true } });
  if (!resident) throw new NotFoundError("Resident not found.");
  if (input.user.role === Role.RESIDENT && resident.userId !== input.user.id) {
    throw new AppError("You can only mark your own attendance.", 403);
  }
  if (input.user.role !== Role.RESIDENT) await hostelScope(input.user, resident.hostelId);
  const date = todayDate(input.date);
  try {
    const row = await prisma.attendance.create({
      data: {
        residentId: resident.id,
        date,
        status: input.status,
        method: input.method,
        recordedById: input.user.id,
        location: input.location,
        device: input.device,
        time: new Date(),
      },
    });
    await logActivity({
      hostelId: resident.hostelId,
      type: ActivityType.ATTENDANCE_MARKED,
      message: `${resident.user.name} marked ${input.status.toLowerCase()}`,
      actorId: input.user.id,
      entityType: "Attendance",
      entityId: row.id,
    });
    return row;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ConflictError("Attendance for this resident is already recorded today.");
    }
    throw e;
  }
}

export async function requestExit(
  user: AuthUser,
  input: { reason: MovementReason; expectedReturn: string; notes?: string; residentId?: string },
) {
  const resident =
    user.role === Role.RESIDENT
      ? await getResidentForUser(user)
      : await prisma.resident.findUnique({ where: { id: input.residentId! } });
  if (!resident) throw new NotFoundError("Resident not found.");
  if (user.role !== Role.RESIDENT) {
    guard(user, "movement:write");
    await hostelScope(user, resident.hostelId);
  }
  if (resident.presence === PresenceStatus.OUTSIDE) {
    throw new ConflictError("This resident is already outside.");
  }
  const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: resident.hostelId } });
  const approved = hostel.autoApproveExit || user.role !== Role.RESIDENT;
  const movement = await prisma.movement.create({
    data: {
      residentId: resident.id,
      type: MovementType.EXIT,
      reason: input.reason,
      notes: input.notes,
      expectedReturn: new Date(input.expectedReturn),
      approved,
      approvedAt: approved ? new Date() : null,
      recordedById: user.id,
    },
  });
  return { movement, needsApproval: !approved };
}

export async function scanExit(user: AuthUser, residentId: string) {
  guard(user, "scan:qr");
  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: { user: true, bed: { include: { room: true } } },
  });
  if (!resident) throw new NotFoundError("Resident not found.");
  await hostelScope(user, resident.hostelId);
  if (resident.presence === PresenceStatus.OUTSIDE) {
    throw new ConflictError("Resident is already outside.");
  }
  const pending = await prisma.movement.findFirst({
    where: { residentId, type: MovementType.EXIT, approved: false },
    orderBy: { createdAt: "desc" },
  });
  const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: resident.hostelId } });
  const lastApproved = await prisma.movement.findFirst({
    where: { residentId, type: MovementType.EXIT, approved: true },
    orderBy: { createdAt: "desc" },
  });
  if (!hostel.autoApproveExit && !pending && !lastApproved) {
    throw new AppError("Exit is not approved yet. Resident must request going outside first.");
  }
  if (pending && !pending.approved && !hostel.autoApproveExit) {
    throw new AppError("Exit is waiting for warden approval.");
  }
  const movement = await prisma.movement.create({
    data: {
      residentId,
      type: MovementType.EXIT,
      reason: lastApproved?.reason ?? pending?.reason ?? MovementReason.PERSONAL,
      expectedReturn: lastApproved?.expectedReturn ?? pending?.expectedReturn,
      approved: true,
      approvedAt: new Date(),
      recordedById: user.id,
    },
  });
  await prisma.resident.update({
    where: { id: residentId },
    data: { presence: PresenceStatus.OUTSIDE },
  });
  await logActivity({
    hostelId: resident.hostelId,
    type: ActivityType.HOSTEL_EXIT,
    message: `${resident.user.name} checked out at the gate`,
    actorId: user.id,
    entityType: "Movement",
    entityId: movement.id,
  });
  return { resident, movement };
}

export async function scanReturn(user: AuthUser, residentId: string) {
  guard(user, "scan:qr");
  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: { user: true, bed: { include: { room: true } } },
  });
  if (!resident) throw new NotFoundError("Resident not found.");
  await hostelScope(user, resident.hostelId);
  if (resident.presence !== PresenceStatus.OUTSIDE) {
    throw new ConflictError("Resident cannot be marked returned unless they are currently outside.");
  }
  const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: resident.hostelId } });
  const now = new Date();
  const curfew = parseHHMM(hostel.curfewTime, now);
  curfew.setMinutes(curfew.getMinutes() + hostel.graceMinutes);
  const late = now > curfew;
  const exit = await prisma.movement.findFirst({
    where: { residentId, type: MovementType.EXIT },
    orderBy: { occurredAt: "desc" },
  });
  const movement = await prisma.movement.create({
    data: {
      residentId,
      type: MovementType.RETURN,
      recordedById: user.id,
      pairedMovementId: exit?.id,
      approved: true,
    },
  });
  await prisma.resident.update({
    where: { id: residentId },
    data: { presence: PresenceStatus.INSIDE },
  });
  await logActivity({
    hostelId: resident.hostelId,
    type: ActivityType.HOSTEL_RETURN,
    message: `${resident.user.name} returned`,
    actorId: user.id,
    entityType: "Movement",
    entityId: movement.id,
  });
  if (late) {
    const minutesLate = Math.round((now.getTime() - curfew.getTime()) / 60000);
    await prisma.curfewViolation.create({
      data: { residentId, returnedAt: now, curfewAt: curfew, minutesLate, notified: true },
    });
    await logActivity({
      hostelId: resident.hostelId,
      type: ActivityType.CURFEW_VIOLATION,
      message: `${resident.user.name} returned ${minutesLate} min after curfew`,
      actorId: user.id,
      entityType: "Resident",
      entityId: residentId,
    });
    await notifyUsers({
      userIds: await staffUserIds(resident.hostelId, [Role.OWNER, Role.ADMIN, Role.WARDEN, Role.SECURITY]),
      title: "Curfew violation",
      body: `${resident.user.name} returned ${minutesLate} minutes after curfew.`,
      type: "CURFEW",
    });
  }
  return { resident, movement, curfewViolation: late };
}

export async function livePresence(user: AuthUser, hostelId?: string) {
  guard(user, "movement:read");
  const hid = await hostelScope(user, hostelId);
  const residents = await prisma.resident.findMany({
    where: {
      hostelId: hid,
      deletedAt: null,
      status: { not: ResidentStatus.CHECKED_OUT },
    },
    include: {
      user: true,
      bed: { include: { room: true } },
      movements: { orderBy: { occurredAt: "desc" }, take: 1 },
    },
  });
  const inside = residents.filter((r) => r.presence === PresenceStatus.INSIDE).length;
  const outside = residents.filter((r) => r.presence === PresenceStatus.OUTSIDE).length;
  const onLeave = residents.filter((r) => r.presence === PresenceStatus.LEAVE).length;
  const late = residents.filter((r) => {
    if (r.presence !== PresenceStatus.OUTSIDE) return false;
    const exp = r.movements[0]?.expectedReturn;
    return exp ? exp < new Date() : false;
  }).length;
  return { inside, outside, onLeave, late, residents };
}

export async function upsertMealsForDate(hostelId: string, date: Date) {
  const hostel = await prisma.hostel.findUniqueOrThrow({ where: { id: hostelId } });
  const cutoffs = hostel.mealCutoffHours as Record<string, string>;
  const types: MealType[] = [MealType.BREAKFAST, MealType.LUNCH, MealType.SNACKS, MealType.DINNER];
  for (const type of types) {
    const cutoff = parseHHMM(cutoffs[type] || "12:00", date);
    await prisma.meal.upsert({
      where: { hostelId_date_type: { hostelId, date: todayDate(date), type } },
      update: {},
      create: { hostelId, date: todayDate(date), type, cutoffAt: cutoff },
    });
  }
}

export async function setMenu(user: AuthUser, mealId: string, items: string, description?: string) {
  guard(user, "food:write");
  const meal = await prisma.meal.findUnique({ where: { id: mealId } });
  if (!meal) throw new NotFoundError("Meal not found.");
  await hostelScope(user, meal.hostelId);
  return prisma.foodMenu.upsert({
    where: { mealId },
    update: { items, description },
    create: { hostelId: meal.hostelId, mealId, items, description },
  });
}

export async function selectMeal(user: AuthUser, mealId: string, choice: MealChoice, preference?: string) {
  const meal = await prisma.meal.findUnique({ where: { id: mealId } });
  if (!meal) throw new NotFoundError("Meal not found.");
  if (meal.cutoffAt < new Date()) {
    throw new AppError("Meal selections are closed for this meal.");
  }
  const resident = await getResidentForUser(user);
  if (resident.hostelId !== meal.hostelId) throw new AppError("This meal is for a different property.", 403);
  const row = await prisma.mealSelection.upsert({
    where: { mealId_residentId: { mealId, residentId: resident.id } },
    update: { choice, preference },
    create: { mealId, residentId: resident.id, choice, preference },
  });
  await logActivity({
    hostelId: meal.hostelId,
    type: ActivityType.FOOD_SELECTED,
    message: `${user.name} selected ${choice === "TAKING" ? "taking" : "not taking"} ${meal.type.toLowerCase()}`,
    actorId: user.id,
    entityType: "Meal",
    entityId: mealId,
  });
  return row;
}

export async function kitchenCounts(user: AuthUser, hostelId?: string, date?: Date) {
  guard(user, "food:read");
  const hid = await hostelScope(user, hostelId);
  const d = todayDate(date);
  await upsertMealsForDate(hid, d);
  const meals = await prisma.meal.findMany({
    where: { hostelId: hid, date: d },
    include: { menu: true, selections: true },
    orderBy: { type: "asc" },
  });
  const residentCount = await prisma.resident.count({
    where: { hostelId: hid, deletedAt: null, status: { not: ResidentStatus.CHECKED_OUT } },
  });
  return meals.map((m) => {
    const taking = m.selections.filter((s) => s.choice === MealChoice.TAKING).length;
    const notTaking = m.selections.filter((s) => s.choice === MealChoice.NOT_TAKING).length;
    return {
      ...m,
      taking,
      notTaking,
      noResponse: Math.max(residentCount - taking - notTaking, 0),
    };
  });
}

export async function registerVehicle(
  user: AuthUser,
  input: {
    residentId?: string;
    type: VehicleType;
    registrationNo: string;
    brand?: string;
    model?: string;
    color?: string;
    parkingSlotId?: string;
  },
) {
  const resident =
    user.role === Role.RESIDENT
      ? await getResidentForUser(user)
      : await prisma.resident.findUnique({ where: { id: input.residentId! } });
  if (!resident) throw new NotFoundError("Resident not found.");
  if (user.role !== Role.RESIDENT) {
    guard(user, "parking:write");
    await hostelScope(user, resident.hostelId);
  }
  return prisma.$transaction(async (tx) => {
    if (input.parkingSlotId) {
      const slot = await tx.parkingSlot.findUnique({ where: { id: input.parkingSlotId }, include: { vehicle: true } });
      if (!slot) throw new NotFoundError("Parking slot not found.");
      if (slot.vehicle) throw new ConflictError("This parking slot already has an active vehicle.");
      await tx.parkingSlot.update({ where: { id: slot.id }, data: { status: "OCCUPIED" } });
    }
    const v = await tx.vehicle.create({
      data: {
        residentId: resident.id,
        type: input.type,
        registrationNo: input.registrationNo.toUpperCase(),
        brand: input.brand,
        model: input.model,
        color: input.color,
        parkingSlotId: input.parkingSlotId,
      },
    });
    return v;
  }).then(async (v) => {
    await logActivity({
      hostelId: resident.hostelId,
      type: ActivityType.PARKING_ASSIGNED,
      message: `Vehicle ${v.registrationNo} registered`,
      actorId: user.id,
      entityType: "Vehicle",
      entityId: v.id,
    });
    return v;
  });
}

export async function scanVehicle(user: AuthUser, vehicleId: string, type: VehicleMovementType) {
  guard(user, "scan:qr");
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    include: { resident: { include: { user: true } }, parkingSlot: true },
  });
  if (!vehicle) throw new NotFoundError("Vehicle not found.");
  await hostelScope(user, vehicle.resident.hostelId);
  const inside = type === VehicleMovementType.ENTRY;
  await prisma.$transaction([
    prisma.vehicle.update({ where: { id: vehicleId }, data: { inside } }),
    prisma.vehicleMovement.create({
      data: {
        vehicleId,
        type,
        recordedById: user.id,
        slotId: vehicle.parkingSlotId,
      },
    }),
    ...(vehicle.parkingSlotId
      ? [
          prisma.parkingSlot.update({
            where: { id: vehicle.parkingSlotId },
            data: { status: inside ? "OCCUPIED" : "AVAILABLE" },
          }),
        ]
      : []),
  ]);
  await logActivity({
    hostelId: vehicle.resident.hostelId,
    type: type === VehicleMovementType.ENTRY ? ActivityType.VEHICLE_ENTRY : ActivityType.VEHICLE_EXIT,
    message: `Bike ${type === "ENTRY" ? "entered" : "exited"} — ${vehicle.registrationNo}`,
    actorId: user.id,
    entityType: "Vehicle",
    entityId: vehicle.id,
  });
  return vehicle;
}

export async function checkInVisitor(
  user: AuthUser,
  input: { residentId: string; name: string; phone?: string; purpose?: string; idType?: string; idNumber?: string },
) {
  if (user.role !== Role.RESIDENT) guard(user, "visitors:write");
  const resident = await prisma.resident.findUnique({ where: { id: input.residentId }, include: { user: true } });
  if (!resident) throw new NotFoundError("Resident not found.");
  if (user.role === Role.RESIDENT && resident.userId !== user.id) {
    throw new AppError("You can only add visitors for yourself.", 403);
  }
  if (user.role !== Role.RESIDENT) await hostelScope(user, resident.hostelId);
  const visitor = await prisma.visitor.create({
    data: {
      hostelId: resident.hostelId,
      residentId: resident.id,
      name: input.name,
      phone: input.phone,
      purpose: input.purpose,
      idType: input.idType,
      idNumber: input.idNumber,
      recordedById: user.id,
    },
  });
  await logActivity({
    hostelId: resident.hostelId,
    type: ActivityType.VISITOR_ENTRY,
    message: `Visitor ${visitor.name} checked in for ${resident.user.name}`,
    actorId: user.id,
    entityType: "Visitor",
    entityId: visitor.id,
  });
  await notifyUsers({
    userIds: [resident.userId],
    title: "Visitor arrived",
    body: `${visitor.name} has been checked in.`,
    type: "VISITOR",
  });
  return visitor;
}

export async function checkOutVisitor(user: AuthUser, visitorId: string) {
  guard(user, "visitors:write");
  const visitor = await prisma.visitor.findUnique({ where: { id: visitorId } });
  if (!visitor) throw new NotFoundError("Visitor not found.");
  if (visitor.exitTime) throw new ConflictError("Visitor already checked out.");
  await hostelScope(user, visitor.hostelId);
  const next = await prisma.visitor.update({
    where: { id: visitorId },
    data: { exitTime: new Date() },
  });
  await logActivity({
    hostelId: visitor.hostelId,
    type: ActivityType.VISITOR_EXIT,
    message: `Visitor ${visitor.name} checked out`,
    actorId: user.id,
    entityType: "Visitor",
    entityId: visitor.id,
  });
  return next;
}

export async function createMaintenance(
  user: AuthUser,
  input: {
    category: MaintenanceCategory;
    title: string;
    description: string;
    priority?: RequestPriority;
    photoKey?: string;
    hostelId?: string;
  },
) {
  const resident = user.role === Role.RESIDENT ? await getResidentForUser(user) : null;
  const hid = resident?.hostelId || (await hostelScope(user, input.hostelId));
  const row = await prisma.maintenanceRequest.create({
    data: {
      hostelId: hid,
      residentId: resident?.id,
      category: input.category,
      title: input.title,
      description: input.description,
      priority: input.priority ?? RequestPriority.MEDIUM,
      photoKey: input.photoKey,
    },
  });
  await logActivity({
    hostelId: hid,
    type: ActivityType.MAINTENANCE_CREATED,
    message: `Maintenance request created — ${input.title}`,
    actorId: user.id,
    entityType: "MaintenanceRequest",
    entityId: row.id,
  });
  await notifyUsers({
    userIds: await staffUserIds(hid, [Role.WARDEN, Role.ADMIN, Role.MAINTENANCE_STAFF]),
    title: "New maintenance request",
    body: input.title,
    type: "MAINTENANCE",
  });
  return row;
}

export async function updateMaintenance(
  user: AuthUser,
  id: string,
  data: { status?: MaintenanceStatus; assignedToId?: string; comment?: string },
) {
  guard(user, "maintenance:write");
  const row = await prisma.maintenanceRequest.findUnique({ where: { id } });
  if (!row) throw new NotFoundError("Request not found.");
  await hostelScope(user, row.hostelId);
  const next = await prisma.maintenanceRequest.update({
    where: { id },
    data: {
      status: data.status,
      assignedToId: data.assignedToId,
      completedAt: data.status === MaintenanceStatus.COMPLETED ? new Date() : undefined,
    },
  });
  if (data.comment) {
    await prisma.requestComment.create({
      data: { authorId: user.id, body: data.comment, maintenanceRequestId: id },
    });
  }
  if (data.status === MaintenanceStatus.COMPLETED) {
    await logActivity({
      hostelId: row.hostelId,
      type: ActivityType.MAINTENANCE_COMPLETED,
      message: `Maintenance completed — ${row.title}`,
      actorId: user.id,
      entityId: id,
      entityType: "MaintenanceRequest",
    });
  }
  return next;
}

export async function createComplaint(
  user: AuthUser,
  input: { category: ComplaintCategory; title: string; description: string; priority?: RequestPriority },
) {
  const resident = await getResidentForUser(user);
  const row = await prisma.complaint.create({
    data: {
      residentId: resident.id,
      category: input.category,
      title: input.title,
      description: input.description,
      priority: input.priority ?? RequestPriority.MEDIUM,
    },
  });
  await logActivity({
    hostelId: resident.hostelId,
    type: ActivityType.COMPLAINT_CREATED,
    message: `Complaint created — ${input.title}`,
    actorId: user.id,
    entityType: "Complaint",
    entityId: row.id,
  });
  return row;
}

export async function updateComplaint(
  user: AuthUser,
  id: string,
  data: { status?: ComplaintStatus; assignedToId?: string; priority?: RequestPriority; comment?: string },
) {
  guard(user, "complaints:write");
  const row = await prisma.complaint.findUnique({ where: { id }, include: { resident: true } });
  if (!row) throw new NotFoundError("Complaint not found.");
  await hostelScope(user, row.resident.hostelId);
  const next = await prisma.complaint.update({
    where: { id },
    data: {
      status: data.status,
      assignedToId: data.assignedToId,
      priority: data.priority,
      resolvedAt: data.status === ComplaintStatus.RESOLVED || data.status === ComplaintStatus.CLOSED ? new Date() : undefined,
    },
  });
  if (data.comment) {
    await prisma.requestComment.create({ data: { authorId: user.id, body: data.comment, complaintId: id } });
  }
  if (data.status === ComplaintStatus.RESOLVED) {
    await logActivity({
      hostelId: row.resident.hostelId,
      type: ActivityType.COMPLAINT_RESOLVED,
      message: `Complaint resolved — ${row.title}`,
      actorId: user.id,
      entityId: id,
      entityType: "Complaint",
    });
    await notifyUsers({
      userIds: [row.resident.userId],
      title: "Complaint updated",
      body: `${row.title} is now ${data.status}.`,
      type: "COMPLAINT",
    });
  }
  return next;
}

export async function createLaundry(user: AuthUser, input: { itemCount: number; slotAt?: string; notes?: string }) {
  const resident = await getResidentForUser(user);
  return prisma.laundryRequest.create({
    data: {
      residentId: resident.id,
      itemCount: input.itemCount,
      slotAt: input.slotAt ? new Date(input.slotAt) : null,
      notes: input.notes,
    },
  });
}

export async function updateLaundry(user: AuthUser, id: string, status: LaundryStatus, charges?: number) {
  const row = await prisma.laundryRequest.findUnique({ where: { id }, include: { resident: true } });
  if (!row) throw new NotFoundError("Laundry request not found.");
  if (user.role !== Role.RESIDENT) {
    guard(user, "laundry:write");
    await hostelScope(user, row.resident.hostelId);
  } else if (row.resident.userId !== user.id) {
    throw new AppError("Not your laundry request.", 403);
  }
  const next = await prisma.laundryRequest.update({
    where: { id },
    data: { status, charges: charges ?? undefined },
  });
  await logActivity({
    hostelId: row.resident.hostelId,
    type: ActivityType.LAUNDRY_UPDATED,
    message: `Laundry ${status.toLowerCase()}`,
    actorId: user.id,
    entityId: id,
    entityType: "LaundryRequest",
  });
  return next;
}

export async function generateRent(user: AuthUser, hostelId?: string, periodStart?: Date) {
  guard(user, "finance:write");
  const hid = await hostelScope(user, hostelId);
  const start = periodStart ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  const due = new Date(start.getFullYear(), start.getMonth(), 7);
  const residents = await prisma.resident.findMany({
    where: { hostelId: hid, deletedAt: null, status: { not: ResidentStatus.CHECKED_OUT } },
  });
  const created = [];
  for (const r of residents) {
    const number = `INV-${hid.slice(-4)}-${r.residentCode}-${start.getFullYear()}${String(start.getMonth() + 1).padStart(2, "0")}`;
    const food = r.foodPlan ? 2500 : 0;
    const total = Number(r.monthlyRent) + food;
    const invoice = await prisma.invoice.upsert({
      where: { number },
      update: {},
      create: {
        residentId: r.id,
        periodStart: start,
        periodEnd: end,
        dueDate: due,
        rent: r.monthlyRent,
        food,
        total,
        number,
        status: InvoiceStatus.ISSUED,
      },
    });
    created.push(invoice);
  }
  await logActivity({
    hostelId: hid,
    type: ActivityType.RENT_GENERATED,
    message: `Rent invoices generated for ${created.length} residents`,
    actorId: user.id,
    entityType: "Invoice",
    entityId: hid,
  });
  const ids = await prisma.resident.findMany({
    where: { hostelId: hid, deletedAt: null, status: { not: ResidentStatus.CHECKED_OUT } },
    select: { userId: true },
  });
  await notifyUsers({
    userIds: ids.map((x) => x.userId),
    title: "Rent invoice generated",
    body: "Your monthly rent invoice is ready in Payments.",
    type: "RENT",
    email: true,
  });
  return created;
}

export async function recordPayment(
  user: AuthUser,
  input: { invoiceId?: string; residentId: string; amount: number; method: PaymentMethod; reference?: string },
) {
  if (user.role !== Role.RESIDENT) guard(user, "finance:write");
  const resident = await prisma.resident.findUnique({ where: { id: input.residentId } });
  if (!resident) throw new NotFoundError("Resident not found.");
  if (user.role === Role.RESIDENT && resident.userId !== user.id) {
    throw new AppError("You can only pay your own invoices.", 403);
  }
  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: {
        residentId: input.residentId,
        invoiceId: input.invoiceId,
        amount: input.amount,
        method: input.method,
        status: PaymentStatus.PAID,
        paidAt: new Date(),
        reference: input.reference,
      },
    });
    await tx.paymentTransaction.create({
      data: {
        paymentId: p.id,
        provider: input.method === PaymentMethod.GATEWAY ? process.env.PAYMENT_PROVIDER || "demo" : "manual",
        providerRef: input.reference,
        verified: true,
      },
    });
    if (input.invoiceId) {
      const inv = await tx.invoice.findUniqueOrThrow({ where: { id: input.invoiceId } });
      const paid = Number(inv.paidAmount) + input.amount;
      const status =
        paid >= Number(inv.total) ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID;
      await tx.invoice.update({
        where: { id: inv.id },
        data: { paidAmount: paid, status },
      });
    }
    return p;
  });
  await logActivity({
    hostelId: resident.hostelId,
    type: ActivityType.PAYMENT_RECEIVED,
    message: `Rent payment received`,
    actorId: user.id,
    entityType: "Payment",
    entityId: payment.id,
  });
  return payment;
}

export async function createPaymentIntent(user: AuthUser, invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { resident: true },
  });
  if (!invoice) throw new NotFoundError("Invoice not found.");
  if (user.role === Role.RESIDENT && invoice.resident.userId !== user.id) {
    throw new AppError("Not your invoice.", 403);
  }
  const due = Number(invoice.total) - Number(invoice.paidAmount);
  const payment = await prisma.payment.create({
    data: {
      residentId: invoice.residentId,
      invoiceId,
      amount: due,
      method: PaymentMethod.GATEWAY,
      status: PaymentStatus.PENDING,
    },
  });
  const payload = `${payment.id}.${due}.${invoiceId}`;
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || "dev";
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  await prisma.paymentTransaction.create({
    data: {
      paymentId: payment.id,
      provider: process.env.PAYMENT_PROVIDER || "demo",
      providerRef: signature,
      verified: false,
    },
  });
  return { paymentId: payment.id, amount: due, signature, payload };
}

export async function verifyPaymentWebhook(rawBody: string, signatureHeader: string) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || "dev";
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader || "");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new AppError("Invalid payment webhook signature.", 401);
  }
  const body = JSON.parse(rawBody) as { paymentId: string; status: "PAID" | "FAILED" };
  const payment = await prisma.payment.findUnique({
    where: { id: body.paymentId },
    include: { transaction: true, resident: true, invoice: true },
  });
  if (!payment) throw new NotFoundError("Payment not found.");
  if (body.status === "PAID") {
    await recordVerifiedGatewayPayment(payment.id);
  } else {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED } });
  }
  return { ok: true };
}

export async function recordVerifiedGatewayPayment(paymentId: string) {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { invoice: true, resident: true, transaction: true },
  });
  if (payment.status === PaymentStatus.PAID) return payment;
  await prisma.$transaction([
    prisma.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.PAID, paidAt: new Date() },
    }),
    prisma.paymentTransaction.update({
      where: { paymentId },
      data: { verified: true, webhookReceived: true },
    }),
    ...(payment.invoiceId
      ? [
          prisma.invoice.update({
            where: { id: payment.invoiceId },
            data: {
              paidAmount: { increment: payment.amount },
              status: InvoiceStatus.PAID,
            },
          }),
        ]
      : []),
  ]);
  await logActivity({
    hostelId: payment.resident.hostelId,
    type: ActivityType.PAYMENT_RECEIVED,
    message: "Online payment verified",
    entityType: "Payment",
    entityId: payment.id,
  });
  return payment;
}

export async function addExpense(
  user: AuthUser,
  input: {
    hostelId?: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    vendorName?: string;
    paymentMethod?: PaymentMethod;
    notes?: string;
    receiptKey?: string;
  },
) {
  guard(user, "finance:write");
  const hid = await hostelScope(user, input.hostelId);
  return prisma.expense.create({
    data: {
      hostelId: hid,
      category: input.category,
      amount: input.amount,
      date: todayDate(new Date(input.date)),
      vendorName: input.vendorName,
      paymentMethod: input.paymentMethod ?? PaymentMethod.CASH,
      notes: input.notes,
      receiptKey: input.receiptKey,
    },
  });
}

export async function inventoryTxn(
  user: AuthUser,
  input: { itemId: string; type: InventoryTxnType; quantity: number; notes?: string },
) {
  guard(user, "inventory:write");
  return prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.findUnique({ where: { id: input.itemId } });
    if (!item) throw new NotFoundError("Item not found.");
    await hostelScope(user, item.hostelId);
    const delta =
      input.type === InventoryTxnType.OUT ? -Math.abs(input.quantity) : Math.abs(input.quantity);
    const qty = Number(item.quantity) + (input.type === InventoryTxnType.ADJUSTMENT ? input.quantity : delta);
    if (qty < 0) throw new AppError("Quantity cannot go below zero.");
    await tx.inventoryItem.update({ where: { id: item.id }, data: { quantity: qty } });
    const row = await tx.inventoryTransaction.create({
      data: {
        itemId: item.id,
        type: input.type,
        quantity: input.quantity,
        notes: input.notes,
        createdById: user.id,
      },
    });
    await logActivity({
      hostelId: item.hostelId,
      type: ActivityType.INVENTORY_UPDATED,
      message: `Inventory ${input.type.toLowerCase()} — ${item.name}`,
      actorId: user.id,
      entityType: "InventoryItem",
      entityId: item.id,
    });
    if (qty <= Number(item.reorderLevel)) {
      await notifyUsers({
        userIds: await staffUserIds(item.hostelId, [Role.ADMIN, Role.WARDEN, Role.KITCHEN_STAFF]),
        title: "Low stock",
        body: `${item.name} is at ${qty} ${item.unit}.`,
        type: "INVENTORY",
      });
    }
    return row;
  });
}

export async function createTask(
  user: AuthUser,
  input: {
    hostelId?: string;
    title: string;
    description?: string;
    priority?: RequestPriority;
    assignedToId?: string;
    deadline?: string;
  },
) {
  guard(user, "tasks:write");
  const hid = await hostelScope(user, input.hostelId);
  const task = await prisma.task.create({
    data: {
      hostelId: hid,
      title: input.title,
      description: input.description,
      priority: input.priority ?? RequestPriority.MEDIUM,
      assignedToId: input.assignedToId,
      createdById: user.id,
      deadline: input.deadline ? new Date(input.deadline) : null,
    },
  });
  if (input.assignedToId) {
    await logActivity({
      hostelId: hid,
      type: ActivityType.TASK_ASSIGNED,
      message: `Task assigned — ${task.title}`,
      actorId: user.id,
      entityType: "Task",
      entityId: task.id,
    });
    await notifyUsers({
      userIds: [input.assignedToId],
      title: "New task",
      body: task.title,
      type: "TASK",
    });
  }
  return task;
}

export async function completeTask(user: AuthUser, id: string) {
  guard(user, "tasks:write");
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw new NotFoundError("Task not found.");
  await hostelScope(user, task.hostelId);
  const next = await prisma.task.update({
    where: { id },
    data: { status: TaskStatus.COMPLETED, completedAt: new Date() },
  });
  await logActivity({
    hostelId: task.hostelId,
    type: ActivityType.TASK_COMPLETED,
    message: `Task completed — ${task.title}`,
    actorId: user.id,
    entityType: "Task",
    entityId: id,
  });
  return next;
}

export async function markStaffAttendance(
  user: AuthUser,
  staffId: string,
  status: StaffAttendanceStatus,
  date?: Date,
) {
  guard(user, "staff:write");
  const staff = await prisma.staffProfile.findUnique({ where: { id: staffId }, include: { user: true } });
  if (!staff) throw new NotFoundError("Staff not found.");
  if (staff.user.hostelId) await hostelScope(user, staff.user.hostelId);
  return prisma.staffAttendance.upsert({
    where: { staffId_date: { staffId, date: todayDate(date) } },
    update: { status, recordedById: user.id },
    create: { staffId, date: todayDate(date), status, recordedById: user.id },
  });
}

export async function publishAnnouncement(
  user: AuthUser,
  input: {
    hostelId?: string;
    title: string;
    body: string;
    type?: "NOTICE" | "EVENT" | "MAINTENANCE_ALERT" | "FOOD_UPDATE" | "PAYMENT_REMINDER" | "EMERGENCY";
    audience?: "ALL_RESIDENTS" | "BUILDING" | "FLOOR" | "ROOM" | "SPECIFIC_RESIDENTS" | "STAFF";
    residentIds?: string[];
  },
) {
  guard(user, "announcements:write");
  const hid = await hostelScope(user, input.hostelId);
  const row = await prisma.announcement.create({
    data: {
      hostelId: hid,
      title: input.title,
      body: input.body,
      type: input.type as never,
      audience: input.audience as never,
      residentIds: input.residentIds ?? [],
      createdById: user.id,
    },
  });
  const targets =
    input.audience === "STAFF"
      ? await staffUserIds(hid)
      : (
          await prisma.resident.findMany({
            where: {
              hostelId: hid,
              deletedAt: null,
              ...(input.residentIds?.length ? { id: { in: input.residentIds } } : {}),
            },
            select: { userId: true },
          })
        ).map((r) => r.userId);
  await notifyUsers({
    userIds: targets,
    title: input.title,
    body: input.body,
    type: "ANNOUNCEMENT",
    email: true,
  });
  await logActivity({
    hostelId: hid,
    type: ActivityType.ANNOUNCEMENT_SENT,
    message: `Announcement: ${input.title}`,
    actorId: user.id,
    entityType: "Announcement",
    entityId: row.id,
  });
  return row;
}

export async function sendEmergency(
  user: AuthUser,
  input: { hostelId?: string; type: EmergencyType; title: string; message: string },
) {
  guard(user, "emergency:write");
  const hid = await hostelScope(user, input.hostelId);
  const row = await prisma.emergencyAlert.create({
    data: {
      hostelId: hid,
      type: input.type,
      title: input.title,
      message: input.message,
      createdById: user.id,
    },
  });
  const residents = await prisma.resident.findMany({
    where: { hostelId: hid, deletedAt: null },
    select: { userId: true },
  });
  const staff = await staffUserIds(hid);
  await notifyUsers({
    userIds: [...new Set([...residents.map((r) => r.userId), ...staff])],
    title: `EMERGENCY: ${input.title}`,
    body: input.message,
    type: "EMERGENCY",
    email: true,
  });
  await logActivity({
    hostelId: hid,
    type: ActivityType.EMERGENCY_ALERT,
    message: `Emergency alert — ${input.type}: ${input.title}`,
    actorId: user.id,
    entityType: "EmergencyAlert",
    entityId: row.id,
  });
  return row;
}

export async function resolveEmergency(user: AuthUser, id: string, resolution: string) {
  guard(user, "emergency:write");
  const row = await prisma.emergencyAlert.findUnique({ where: { id } });
  if (!row) throw new NotFoundError("Alert not found.");
  await hostelScope(user, row.hostelId);
  return prisma.emergencyAlert.update({
    where: { id },
    data: { status: EmergencyStatus.RESOLVED, resolvedAt: new Date(), resolution },
  });
}

export async function updateHostelSettings(
  user: AuthUser,
  hostelId: string,
  data: { curfewTime?: string; graceMinutes?: number; autoApproveExit?: boolean; rules?: string },
) {
  guard(user, "settings:write");
  const hid = await hostelScope(user, hostelId);
  const prev = await prisma.hostel.findUniqueOrThrow({ where: { id: hid } });
  const next = await prisma.hostel.update({ where: { id: hid }, data });
  await audit({
    user,
    hostelId: hid,
    action: "UPDATE",
    module: "settings",
    entity: "Hostel",
    entityId: hid,
    previous: { curfewTime: prev.curfewTime, graceMinutes: prev.graceMinutes, autoApproveExit: prev.autoApproveExit },
    next: data,
  });
  return next;
}

export async function globalSearch(user: AuthUser, q: string, hostelId?: string) {
  const hid = await hostelScope(user, hostelId);
  const query = q.trim();
  if (query.length < 2) return { residents: [], rooms: [], payments: [], complaints: [], maintenance: [], visitors: [], vehicles: [], tasks: [], staff: [] };
  const [residents, rooms, payments, complaints, maintenance, visitors, vehicles, tasks, staff] =
    await Promise.all([
      prisma.resident.findMany({
        where: {
          hostelId: hid,
          OR: [
            { residentCode: { contains: query, mode: "insensitive" } },
            { user: { name: { contains: query, mode: "insensitive" } } },
          ],
        },
        include: { user: true },
        take: 8,
      }),
      prisma.room.findMany({
        where: { number: { contains: query, mode: "insensitive" }, floor: { building: { hostelId: hid } } },
        take: 8,
      }),
      prisma.payment.findMany({
        where: {
          resident: { hostelId: hid },
          OR: [{ reference: { contains: query, mode: "insensitive" } }, { resident: { user: { name: { contains: query, mode: "insensitive" } } } }],
        },
        include: { resident: { include: { user: true } } },
        take: 8,
      }),
      prisma.complaint.findMany({
        where: { title: { contains: query, mode: "insensitive" }, resident: { hostelId: hid } },
        take: 8,
      }),
      prisma.maintenanceRequest.findMany({
        where: { hostelId: hid, title: { contains: query, mode: "insensitive" } },
        take: 8,
      }),
      prisma.visitor.findMany({
        where: { hostelId: hid, name: { contains: query, mode: "insensitive" } },
        take: 8,
      }),
      prisma.vehicle.findMany({
        where: { registrationNo: { contains: query, mode: "insensitive" }, resident: { hostelId: hid } },
        take: 8,
      }),
      prisma.task.findMany({
        where: { hostelId: hid, title: { contains: query, mode: "insensitive" } },
        take: 8,
      }),
      prisma.user.findMany({
        where: {
          role: { not: Role.RESIDENT },
          name: { contains: query, mode: "insensitive" },
          OR: [{ hostelId: hid }, { propertyAccess: { some: { hostelId: hid } } }],
        },
        take: 8,
      }),
    ]);
  return { residents, rooms, payments, complaints, maintenance, visitors, vehicles, tasks, staff };
}

export async function reportsBundle(user: AuthUser, hostelId?: string) {
  guard(user, "reports:read");
  const hid = await hostelScope(user, hostelId);
  const today = todayDate();
  const [
    activeResidents,
    occupancyBeds,
    attendanceToday,
    violations,
    mealTaking,
    collected,
    outstanding,
    expenses,
    openMaint,
    openComplaints,
    visitorsInside,
    bikes,
  ] = await Promise.all([
    prisma.resident.count({ where: { hostelId: hid, deletedAt: null, status: { not: ResidentStatus.CHECKED_OUT } } }),
    prisma.bed.findMany({ where: { room: { floor: { building: { hostelId: hid } } } }, select: { status: true } }),
    prisma.attendance.groupBy({
      by: ["status"],
      where: { date: today, resident: { hostelId: hid } },
      _count: true,
    }),
    prisma.curfewViolation.count({ where: { resident: { hostelId: hid }, createdAt: { gte: today } } }),
    prisma.mealSelection.count({
      where: { choice: MealChoice.TAKING, meal: { hostelId: hid, date: today } },
    }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID, resident: { hostelId: hid } },
      _sum: { amount: true },
    }),
    prisma.invoice.aggregate({
      where: { status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }, resident: { hostelId: hid } },
      _sum: { total: true, paidAmount: true },
    }),
    prisma.expense.aggregate({ where: { hostelId: hid }, _sum: { amount: true } }),
    prisma.maintenanceRequest.count({ where: { hostelId: hid, status: { notIn: [MaintenanceStatus.COMPLETED, MaintenanceStatus.CANCELLED] } } }),
    prisma.complaint.count({ where: { resident: { hostelId: hid }, status: { notIn: [ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED] } } }),
    prisma.visitor.count({ where: { hostelId: hid, exitTime: null } }),
    prisma.vehicle.count({ where: { inside: true, resident: { hostelId: hid } } }),
  ]);
  const occupied = occupancyBeds.filter((b) => b.status === BedStatus.OCCUPIED).length;
  return {
    activeResidents,
    occupancyPct: occupancyBeds.length ? Math.round((occupied / occupancyBeds.length) * 1000) / 10 : 0,
    attendanceToday,
    violations,
    mealTaking,
    collected: Number(collected._sum.amount || 0),
    outstanding: Number(outstanding._sum.total || 0) - Number(outstanding._sum.paidAmount || 0),
    expenses: Number(expenses._sum.amount || 0),
    openMaint,
    openComplaints,
    visitorsInside,
    bikes,
  };
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
}

export type { Visitor };
