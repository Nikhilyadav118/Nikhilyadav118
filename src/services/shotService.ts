import { AssetType, JobType } from "@prisma/client";
import path from "node:path";
import { prisma } from "@/lib/database/prisma";
import { getImageProvider } from "@/lib/ai/image/mock";
import { getVideoProvider } from "@/lib/ai/video/ffmpeg";
import { getStorage, storageRoot } from "@/lib/storage";

export async function generateShotMedia(shotId: string, type: JobType) {
  const shot = await prisma.shot.findUniqueOrThrow({ where: { id: shotId }, include: { scene: true, project: true } });
  const storage = getStorage();
  const [w, h] = shot.project.aspectRatio === "9:16" ? [540, 960] : [960, 540];
  if (type === JobType.IMAGE_GENERATION) {
    const image = getImageProvider();
    const img = await image.generateImage({ prompt: shot.prompt, width: w, height: h });
    const stored = await storage.put({
      projectId: shot.projectId,
      category: "keyframes",
      filename: `${shot.id}.svg`,
      body: img.buffer,
      contentType: "image/svg+xml",
    });
    await prisma.shot.update({ where: { id: shotId }, data: { keyframeUrl: stored.url } });
    await prisma.asset.create({
      data: {
        projectId: shot.projectId,
        type: AssetType.KEYFRAME,
        title: shot.title,
        url: stored.url,
        prompt: shot.prompt,
        provider: image.name,
        model: img.model,
      },
    });
  }
  if (type === JobType.VIDEO_GENERATION) {
    const video = getVideoProvider();
    const workDir = path.join(storageRoot(), shot.projectId, "tmp", shot.id);
    const outputPath = path.join(storageRoot(), shot.projectId, "video", `${shot.id}.mp4`);
    await video.generateVideo({
      prompt: shot.prompt,
      durationSec: shot.durationSec,
      width: w,
      height: h,
      style: shot.project.visualStyle,
      title: shot.title,
      subtitle: shot.scene.heading,
      outputPath,
      workDir,
    });
    const url = `/api/storage/${shot.projectId}/video/${shot.id}.mp4`;
    await prisma.shot.update({ where: { id: shotId }, data: { videoUrl: url } });
  }
}

export async function approveShot(shotId: string, approved: boolean) {
  return prisma.shot.update({
    where: { id: shotId },
    data: { status: approved ? "APPROVED" : "REJECTED" },
  });
}
