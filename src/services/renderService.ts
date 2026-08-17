import path from "node:path";
import { JobStatus, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { getRenderProvider } from "@/lib/rendering";
import { storageRoot } from "@/lib/storage";

export async function renderMovie(projectId: string) {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: { scenes: { orderBy: { number: "asc" } } },
  });
  const render = await prisma.renderJob.create({ data: { projectId, status: JobStatus.PROCESSING, progress: 10 } });
  try {
    const clips = project.scenes.map((scene) => path.join(storageRoot(), projectId, "video", `scene-${scene.number}.mp4`));
    const output = path.join(storageRoot(), projectId, "exports", "final.mp4");
    await getRenderProvider().concatVideos(clips, output);
    const url = `/api/storage/${projectId}/exports/final.mp4`;
    await prisma.movie.update({ where: { projectId }, data: { finalUrl: url, trailerUrl: url, teaserUrl: url } });
    await prisma.renderJob.update({ where: { id: render.id }, data: { status: JobStatus.COMPLETED, progress: 100, outputUrl: url } });
    await prisma.project.update({ where: { id: projectId }, data: { status: ProjectStatus.COMPLETED, progress: 100 } });
    return { url };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Render failed";
    await prisma.renderJob.update({ where: { id: render.id }, data: { status: JobStatus.FAILED, error: message } });
    throw error;
  }
}
