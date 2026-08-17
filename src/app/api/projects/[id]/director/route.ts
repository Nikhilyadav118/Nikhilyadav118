import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { applyDirectorCommand } from "@/services/directorService";
import { prisma } from "@/lib/database/prisma";
import { errorPayload } from "@/lib/errors";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await context.params;
  const project = await prisma.project.findFirst({ where: { id, userId: session!.user.id } });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const body = await request.json();
  try {
    const result = await applyDirectorCommand(id, String(body.command ?? ""), body.sceneId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(errorPayload(err), { status: 400 });
  }
}
