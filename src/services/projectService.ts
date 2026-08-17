import { LanguageCode, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { AppError } from "@/lib/errors";

export const GENRES = ["Action", "Thriller", "Drama", "Romance", "Horror", "Mystery", "Epic", "Comedy"] as const;
export const STYLES = ["Cinematic Realism", "Neon Noir", "Epic Period", "Documentary Grit", "Dreamlike"] as const;
export const DURATIONS = [
  { label: "2 min preview", seconds: 120 },
  { label: "10 min", seconds: 600 },
  { label: "20 min", seconds: 1200 },
  { label: "30 min", seconds: 1800 },
  { label: "60 min", seconds: 3600 },
] as const;

export async function createProject(userId: string, input: {
  title: string;
  storyPrompt: string;
  genre: string;
  language: LanguageCode;
  durationSec: number;
  visualStyle: string;
  aspectRatio: string;
  outputResolution?: string;
}) {
  if (!input.title.trim() || !input.storyPrompt.trim()) {
    throw new AppError("Title and story are required", "VALIDATION");
  }
  const project = await prisma.project.create({
    data: {
      userId,
      title: input.title.trim(),
      genre: input.genre,
      language: input.language,
      durationSec: input.durationSec,
      visualStyle: input.visualStyle,
      aspectRatio: input.aspectRatio,
      outputResolution: input.outputResolution === "1080p" ? "1080p" : "4K",
      storyPrompt: input.storyPrompt.trim(),
      status: ProjectStatus.DRAFT,
      movie: { create: { title: input.title.trim(), runtimeSec: input.durationSec } },
    },
  });
  return project;
}

export async function listProjects(userId: string) {
  return prisma.project.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { scenes: true } }, movie: true },
  });
}

export async function getProject(id: string, userId: string) {
  const project = await prisma.project.findFirst({
    where: { id, userId },
    include: {
      movie: true,
      story: true,
      characters: { include: { versions: true, voiceProfile: true } },
      locations: true,
      acts: { orderBy: { number: "asc" } },
      sequences: { orderBy: { number: "asc" } },
      scenes: { orderBy: { number: "asc" }, include: { shots: { orderBy: { number: "asc" } } } },
      assets: { orderBy: { createdAt: "desc" }, take: 80 },
      jobs: { orderBy: { createdAt: "desc" }, take: 20 },
      timeline: { include: { tracks: { include: { clips: true }, orderBy: { sortOrder: "asc" } } } },
      continuityEvents: { orderBy: { createdAt: "asc" } },
      renderJobs: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
  if (!project) throw new AppError("Project not found", "NOT_FOUND");
  return project;
}
