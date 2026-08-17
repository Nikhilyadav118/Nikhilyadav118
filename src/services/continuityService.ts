import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";

export async function recordContinuity(projectId: string, kind: string, summary: string, sceneId?: string, payload?: Record<string, unknown>) {
  return prisma.continuityEvent.create({
    data: { projectId, kind, summary, sceneId, payload: (payload ?? {}) as Prisma.InputJsonValue },
  });
}

export async function continuityForProject(projectId: string) {
  return prisma.continuityEvent.findMany({ where: { projectId }, orderBy: { createdAt: "asc" } });
}
