import { JobStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/database/prisma";
import { processJob } from "@/lib/queue";
import { errorPayload } from "@/lib/errors";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await context.params;
  const job = await prisma.generationJob.findFirst({ where: { id, userId: session!.user.id } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  await prisma.generationJob.update({ where: { id }, data: { status: JobStatus.QUEUED, error: null } });
  try {
    await processJob(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(errorPayload(err), { status: 400 });
  }
}
