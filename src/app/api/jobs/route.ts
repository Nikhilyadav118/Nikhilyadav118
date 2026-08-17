import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/database/prisma";

export async function GET() {
  const { session, error } = await requireUser();
  if (error) return error;
  const jobs = await prisma.generationJob.findMany({
    where: { userId: session!.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { project: { select: { title: true } } },
  });
  return NextResponse.json(jobs);
}
