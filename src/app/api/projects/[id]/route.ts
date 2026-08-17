import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { getProject } from "@/services/projectService";
import { errorPayload } from "@/lib/errors";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireUser();
  if (error) return error;
  try {
    const { id } = await context.params;
    const project = await getProject(id, session!.user.id);
    return NextResponse.json(project);
  } catch (err) {
    const payload = errorPayload(err);
    return NextResponse.json(payload, { status: payload.code === "NOT_FOUND" ? 404 : 400 });
  }
}
