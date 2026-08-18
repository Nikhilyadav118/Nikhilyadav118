import {
  ActivityType,
  NotificationChannel,
  Prisma,
  Role,
} from "@prisma/client";
import { prisma } from "./prisma";
import { bus, type ActivityInput } from "./events";
import { sendMail } from "./email";
import type { AuthUser } from "./auth";

export async function logActivity(input: ActivityInput) {
  const row = await prisma.activityLog.create({
    data: {
      hostelId: input.hostelId,
      type: input.type,
      message: input.message,
      actorId: input.actorId ?? undefined,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    },
  });
  bus.emitHostel({ hostelId: input.hostelId, type: input.type, payload: row });
  return row;
}

export async function audit(input: {
  user?: AuthUser | null;
  hostelId?: string | null;
  action: string;
  module: string;
  entity: string;
  entityId: string;
  previous?: unknown;
  next?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}) {
  return prisma.auditLog.create({
    data: {
      hostelId: input.hostelId ?? undefined,
      userId: input.user?.id,
      role: input.user?.role,
      action: input.action,
      module: input.module,
      entity: input.entity,
      entityId: input.entityId,
      previous: (input.previous ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      next: (input.next ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      ip: input.ip,
      userAgent: input.userAgent,
    },
  });
}

export async function notifyUsers(input: {
  userIds: string[];
  title: string;
  body: string;
  type: string;
  data?: Record<string, unknown>;
  email?: boolean;
}) {
  if (input.userIds.length === 0) return;
  await prisma.notification.createMany({
    data: input.userIds.map((userId) => ({
      userId,
      title: input.title,
      body: input.body,
      type: input.type,
      channel: NotificationChannel.IN_APP,
      data: (input.data ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    })),
  });
  if (input.email) {
    const users = await prisma.user.findMany({
      where: { id: { in: input.userIds } },
      select: { email: true },
    });
    await Promise.all(
      users
        .filter((u) => u.email)
        .map((u) =>
          sendMail({ to: u.email!, subject: input.title, text: input.body }),
        ),
    );
  }
}

export async function staffUserIds(hostelId: string, roles?: Role[]) {
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      role: roles ? { in: roles } : { not: Role.RESIDENT },
      OR: [{ hostelId }, { propertyAccess: { some: { hostelId } } }],
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

export { ActivityType };
