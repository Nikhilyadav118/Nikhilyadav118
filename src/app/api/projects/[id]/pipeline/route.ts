import { JobType } from "@prisma/client";
import { requireUser } from "@/lib/auth/session";
import { enqueueJob, processJob } from "@/lib/queue";
import { prisma } from "@/lib/database/prisma";
import { errorPayload } from "@/lib/errors";
import { PIPELINE_STAGES } from "@/lib/pipeline/stages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await context.params;
  const project = await prisma.project.findFirst({ where: { id, userId: session!.user.id } });
  if (!project) return Response.json({ error: "Project not found" }, { status: 404 });

  const job = await enqueueJob({
    userId: session!.user.id,
    projectId: id,
    type: JobType.PIPELINE,
    cost: 0,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };
      send({ jobId: job.id, stage: PIPELINE_STAGES[0], progress: 4, estimatedCost: 0 });
      try {
        await processJob(job.id, (progress, stage) => {
          send({ jobId: job.id, progress, stage, estimatedCost: 0 });
        });
        const latest = await prisma.generationJob.findUnique({ where: { id: job.id } });
        send({
          jobId: job.id,
          done: true,
          progress: 100,
          stage: latest?.stage ?? PIPELINE_STAGES[3],
          estimatedCost: 0,
        });
      } catch (err) {
        send({ jobId: job.id, error: errorPayload(err).error ?? "Generation failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
