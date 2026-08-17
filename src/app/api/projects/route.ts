import { NextResponse } from "next/server";
import { LanguageCode } from "@prisma/client";
import { requireUser } from "@/lib/auth/session";
import { createProject, listProjects } from "@/services/projectService";

export async function GET() {
  const { session, error } = await requireUser();
  if (error) return error;
  const projects = await listProjects(session!.user.id);
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const body = await request.json();
  const project = await createProject(session!.user.id, {
    title: String(body.title ?? ""),
    storyPrompt: String(body.storyPrompt ?? ""),
    genre: String(body.genre ?? "Thriller"),
    language: (body.language as LanguageCode) || "EN",
    durationSec: Number(body.durationSec ?? 3600),
    visualStyle: String(body.visualStyle ?? "Cinematic Realism"),
    aspectRatio: String(body.aspectRatio ?? "16:9"),
    outputResolution: String(body.outputResolution ?? "4K"),
  });
  return NextResponse.json(project, { status: 201 });
}
