import { prisma } from "@/lib/database/prisma";

export async function assembleTimeline(projectId: string) {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: { scenes: { orderBy: { number: "asc" }, include: { shots: true } }, assets: true },
  });
  await prisma.timeline.deleteMany({ where: { projectId } });
  const timeline = await prisma.timeline.create({ data: { projectId, duration: project.durationSec } });
  const kinds = [
    { name: "VIDEO A", kind: "VIDEO" },
    { name: "VIDEO B", kind: "VIDEO" },
    { name: "OVERLAYS", kind: "OVERLAY" },
    { name: "DIALOGUE", kind: "DIALOGUE" },
    { name: "MUSIC", kind: "MUSIC" },
    { name: "SFX", kind: "SFX" },
    { name: "AMBIENCE", kind: "AMBIENCE" },
    { name: "TEXT", kind: "TEXT" },
    { name: "SUBTITLES", kind: "SUBTITLES" },
  ];
  const tracks = [];
  for (const [i, kind] of kinds.entries()) {
    tracks.push(await prisma.timelineTrack.create({ data: { timelineId: timeline.id, name: kind.name, kind: kind.kind, sortOrder: i } }));
  }
  let cursor = 0;
  const videoTrack = tracks[0];
  const dialogueTrack = tracks[3];
  const musicTrack = tracks[4];
  const sfxTrack = tracks[5];
  for (const scene of project.scenes) {
    const start = cursor;
    const end = cursor + scene.durationSec;
    await prisma.timelineClip.create({
      data: { trackId: videoTrack.id, label: `Sc ${scene.number} ${scene.heading}`, startSec: start, endSec: end },
    });
    await prisma.timelineClip.create({
      data: { trackId: dialogueTrack.id, label: `Dialogue ${scene.number}`, startSec: start, endSec: Math.min(start + 8, end) },
    });
    await prisma.timelineClip.create({
      data: { trackId: musicTrack.id, label: scene.musicMood, startSec: start, endSec: end, volume: 0.4, fadeIn: 1, fadeOut: 1 },
    });
    await prisma.timelineClip.create({
      data: { trackId: sfxTrack.id, label: scene.sound, startSec: start + 1, endSec: start + 4, volume: 0.5 },
    });
    cursor = end;
  }
  await prisma.timeline.update({ where: { id: timeline.id }, data: { duration: cursor } });
  return prisma.timeline.findUnique({
    where: { id: timeline.id },
    include: { tracks: { include: { clips: true }, orderBy: { sortOrder: "asc" } } },
  });
}
