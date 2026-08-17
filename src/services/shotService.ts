import { AssetType, JobType } from "@prisma/client";
import path from "node:path";
import { prisma } from "@/lib/database/prisma";
import { getImageProvider } from "@/lib/ai/image";
import { getVideoProvider } from "@/lib/ai/video/ffmpeg";
import { getStorage, storageRoot } from "@/lib/storage";
import { sizesFor, type OutputResolution } from "@/lib/media/resolution";

export async function generateShotMedia(shotId: string, type: JobType) {
  const shot = await prisma.shot.findUniqueOrThrow({ where: { id: shotId }, include: { scene: true, project: true } });
  const storage = getStorage();
  const { working, output } = sizesFor(shot.project.aspectRatio, (shot.project.outputResolution as OutputResolution) || "4K");
  if (type === JobType.IMAGE_GENERATION) {
    const image = getImageProvider();
    const img = await image.generateImage({ prompt: shot.prompt, width: Math.max(working.width, 1280), height: Math.max(working.height, 720) });
    const jpeg = img.buffer[0] === 0xff && img.buffer[1] === 0xd8;
    const stored = await storage.put({
      projectId: shot.projectId,
      category: "keyframes",
      filename: `${shot.id}.${jpeg ? "jpg" : "bin"}`,
      body: img.buffer,
      contentType: jpeg ? "image/jpeg" : "application/octet-stream",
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
      width: output.width,
      height: output.height,
      workingWidth: working.width,
      workingHeight: working.height,
      style: shot.project.visualStyle,
      title: shot.title,
      subtitle: shot.scene.heading,
      dialogue: shot.scene.dialogue.replace(/\n/g, ". "),
      musicMood: shot.scene.musicMood,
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
