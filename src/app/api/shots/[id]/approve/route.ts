import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { approveShot } from "@/services/shotService";
import { prisma } from "@/lib/database/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await context.params;
  const shot = await prisma.shot.findFirst({ where: { id }, include: { project: true } });
  if (!shot || shot.project.userId !== session!.user.id) {
    return NextResponse.json({ error: "Shot not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => ({ approved: true }));
  const updated = await approveShot(id, body.approved !== false);
  return NextResponse.json(updated);
}
