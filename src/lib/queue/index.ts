import { Prisma, JobStatus, JobType } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { chargeCredits } from "@/lib/credits";
import { AppError } from "@/lib/errors";
import { runPipeline } from "@/services/pipelineService";
import { applyDirectorCommand } from "@/services/directorService";
import { generateShotMedia } from "@/services/shotService";
import { assembleTimeline } from "@/services/editingService";
import { renderMovie } from "@/services/renderService";

export async function enqueueJob(input: {
  userId: string;
  projectId: string;
  type: JobType;
  payload?: Record<string, unknown>;
  sceneId?: string;
  shotId?: string;
  cost?: number;
}) {
  const cost = input.cost ?? 0;
  const job = await prisma.generationJob.create({
    data: {
      userId: input.userId,
      projectId: input.projectId,
      type: input.type,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
      sceneId: input.sceneId,
      shotId: input.shotId,
      cost,
      status: JobStatus.QUEUED,
    },
  });
  return job;
}

export async function processJob(jobId: string, live?: (progress: number, stage?: string) => void) {
  const job = await prisma.generationJob.findUnique({ where: { id: jobId } });
  if (!job || job.status === JobStatus.CANCELLED) return;
  await prisma.generationJob.update({
    where: { id: jobId },
    data: { status: JobStatus.PROCESSING, progress: 5, attempts: { increment: 1 } },
  });
  try {
    await chargeCredits(job.userId, job.cost, `${job.type}`, job.id);
    if (job.type === JobType.PIPELINE) {
      await runPipeline(job.projectId, job.userId, async (progress, stage) => {
        await prisma.generationJob.update({ where: { id: job.id }, data: { progress, stage: stage ?? undefined } });
        live?.(progress, stage);
      });
    } else if (job.type === JobType.TIMELINE_ASSEMBLY) {
      await assembleTimeline(job.projectId);
    } else if (job.type === JobType.RENDER) {
      await renderMovie(job.projectId);
    } else if (job.shotId && (job.type === JobType.IMAGE_GENERATION || job.type === JobType.VIDEO_GENERATION)) {
      await generateShotMedia(job.shotId, job.type);
    } else if (job.type === JobType.STORY_GENERATION) {
      await runPipeline(job.projectId, job.userId, async (progress, stage) => {
        await prisma.generationJob.update({ where: { id: job.id }, data: { progress, stage: stage ?? undefined } });
      });
    }
    await prisma.generationJob.update({
      where: { id: jobId },
      data: { status: JobStatus.COMPLETED, progress: 100 },
    });
  } catch (error) {
    const message = error instanceof AppError || error instanceof Error ? error.message : "Job failed";
    await prisma.generationJob.update({
      where: { id: jobId },
      data: { status: JobStatus.FAILED, error: message, progress: 0 },
    });
    throw error;
  }
}

export async function processQueue(limit = 3) {
  const jobs = await prisma.generationJob.findMany({
    where: { status: JobStatus.QUEUED, type: { not: JobType.PIPELINE } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  for (const job of jobs) {
    try {
      await processJob(job.id);
    } catch {
      // recorded on the job
    }
  }
  return jobs.length;
}

let timer: NodeJS.Timeout | null = null;

export function startQueueWorker() {
  if (timer) return;
  timer = setInterval(() => {
    processQueue().catch(() => undefined);
  }, 1500);
}

export { applyDirectorCommand };
