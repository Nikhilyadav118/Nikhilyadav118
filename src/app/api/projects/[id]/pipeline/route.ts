import { JobType } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { enqueueJob, processJob } from "@/lib/queue";
import { CREDIT_COSTS } from "@/lib/credits";
import { prisma } from "@/lib/database/prisma";
import { errorPayload } from "@/lib/errors";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await context.params;
  const project = await prisma.project.findFirst({ where: { id, userId: session!.user.id } });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const cost = CREDIT_COSTS.PIPELINE;
  try {
    const job = await enqueueJob({
      userId: session!.user.id,
      projectId: id,
      type: JobType.PIPELINE,
      cost,
    });
    await processJob(job.id);
    return NextResponse.json({ jobId: job.id, estimatedCost: cost });
  } catch (err) {
    return NextResponse.json(errorPayload(err), { status: 400 });
  }
}
