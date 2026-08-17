import { ApprovalStatus, AssetType, CharacterRole, ProjectStatus } from "@prisma/client";
import path from "node:path";
import { prisma } from "@/lib/database/prisma";
import { getTextProvider } from "@/lib/ai/text/mock";
import { getImageProvider } from "@/lib/ai/image/mock";
import { getVideoProvider } from "@/lib/ai/video/ffmpeg";
import { getMusicProvider, getVoiceProvider, getLipSyncProvider } from "@/lib/ai/audio/providers";
import { getStorage, storageRoot } from "@/lib/storage";
import { assembleTimeline } from "@/services/editingService";
import { recordContinuity } from "@/services/continuityService";

export async function runPipeline(projectId: string, _userId: string, onProgress?: (n: number) => Promise<unknown> | unknown) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
  const text = getTextProvider();
  const idea = {
    title: project.title,
    storyPrompt: project.storyPrompt,
    genre: project.genre,
    language: project.language,
    durationSec: project.durationSec,
    visualStyle: project.visualStyle,
    aspectRatio: project.aspectRatio,
  };

  await onProgress?.(8);
  const bible = await text.generateStory(idea);
  const { acts, ...storyFields } = bible;
  await prisma.story.upsert({
    where: { projectId },
    create: { projectId, ...storyFields },
    update: storyFields,
  });
  await prisma.act.deleteMany({ where: { projectId } });
  for (const act of acts) {
    await prisma.act.create({ data: { projectId, number: act.number, title: act.title, summary: act.summary } });
  }

  await onProgress?.(18);
  const characters = await text.generateCharacters(idea, bible);
  await prisma.character.deleteMany({ where: { projectId } });
  for (const character of characters) {
    const created = await prisma.character.create({
      data: {
        projectId,
        ...character,
        role: character.role as CharacterRole,
        approved: true,
        identityKey: `${character.name}:${character.face}:${character.costume}`,
      },
    });
    await prisma.characterVersion.create({
      data: {
        characterId: created.id,
        version: 1,
        status: ApprovalStatus.APPROVED,
        appearance: character.appearance,
        costume: character.costume,
        promptLock: `${character.name}, ${character.age}, ${character.face}, ${character.hair}, ${character.body}, wearing ${character.costume}. Never redesign.`,
      },
    });
    await prisma.voiceProfile.create({
      data: {
        projectId,
        characterId: created.id,
        voice: character.voice,
        gender: character.gender,
        age: character.age,
        emotion: "measured",
        accent: character.accent,
      },
    });
  }

  await onProgress?.(28);
  const locations = await text.generateLocations(idea, bible);
  await prisma.location.deleteMany({ where: { projectId } });
  const locationRows = [];
  for (const location of locations) {
    locationRows.push(await prisma.location.create({ data: { projectId, ...location, approved: true } }));
  }

  await onProgress?.(40);
  const dbChars = await prisma.character.findMany({ where: { projectId } });
  const mappedChars = characters;
  const scenes = await text.generateScreenplay(idea, bible, mappedChars, locations);
  await prisma.shot.deleteMany({ where: { projectId } });
  await prisma.scene.deleteMany({ where: { projectId } });
  await prisma.sequence.deleteMany({ where: { projectId } });
  const actRows = await prisma.act.findMany({ where: { projectId } });

  const sequences = new Map<string, string>();
  for (const scene of scenes) {
    const key = `${scene.act}-${scene.sequence}`;
    if (!sequences.has(key)) {
      const act = actRows.find((a) => a.number === scene.act) ?? actRows[0];
      const seq = await prisma.sequence.create({
        data: {
          projectId,
          actId: act.id,
          number: scene.sequence,
          title: `Sequence ${scene.act}.${scene.sequence}`,
          summary: scene.action.slice(0, 180),
        },
      });
      sequences.set(key, seq.id);
    }
  }

  for (const scene of scenes) {
    const act = actRows.find((a) => a.number === scene.act) ?? actRows[0];
    const location = locationRows.find((l) => l.name === scene.locationName);
    const createdScene = await prisma.scene.create({
      data: {
        projectId,
        actId: act.id,
        sequenceId: sequences.get(`${scene.act}-${scene.sequence}`),
        locationId: location?.id,
        number: scene.number,
        heading: scene.heading,
        locationName: scene.locationName,
        timeOfDay: scene.timeOfDay,
        interior: scene.interior,
        characters: scene.characters,
        action: scene.action,
        dialogue: scene.dialogue,
        emotion: scene.emotion,
        camera: scene.camera,
        lighting: scene.lighting,
        sound: scene.sound,
        musicMood: scene.musicMood,
        transition: scene.transition,
        durationSec: scene.durationSec,
        status: "ready",
      },
    });
    const shots = await text.generateShots(scene, mappedChars, project.visualStyle);
    const lock = dbChars[0]
      ? (await prisma.characterVersion.findFirst({ where: { characterId: dbChars[0].id, status: ApprovalStatus.APPROVED } }))
          ?.promptLock
      : "";
    for (const shot of shots) {
      await prisma.shot.create({
        data: {
          projectId,
          sceneId: createdScene.id,
          number: shot.number,
          title: shot.title,
          camera: shot.camera,
          lens: shot.lens,
          framing: shot.framing,
          movement: shot.movement,
          lighting: shot.lighting,
          subject: shot.subject,
          action: shot.action,
          environment: shot.environment,
          durationSec: shot.durationSec,
          prompt: `${shot.prompt}. ${lock ?? ""}`,
          status: ApprovalStatus.PENDING,
        },
      });
    }
  }

  await recordContinuity(projectId, "story", "Hero begins investigation; phone, badge, and costume are intact.");
  await prisma.project.update({ where: { id: projectId }, data: { status: ProjectStatus.STORY_READY, progress: 45, logline: bible.logline } });
  await onProgress?.(55);

  const storage = getStorage();
  const image = getImageProvider();
  const video = getVideoProvider();
  const voice = getVoiceProvider();
  const music = getMusicProvider();
  const lip = getLipSyncProvider();
  const [w, h] = project.aspectRatio === "9:16" ? [540, 960] : project.aspectRatio === "1:1" ? [640, 640] : [960, 540];
  const sceneRows = await prisma.scene.findMany({ where: { projectId }, include: { shots: true }, orderBy: { number: "asc" } });

  for (const [index, scene] of sceneRows.entries()) {
    for (const shot of scene.shots) {
      const img = await image.generateImage({
        prompt: shot.prompt,
        width: w,
        height: h,
        referencePrompt: dbChars[0]?.costume,
      });
      const stored = await storage.put({
        projectId,
        category: "keyframes",
        filename: `s${scene.number}-sh${shot.number}.svg`,
        body: img.buffer,
        contentType: "image/svg+xml",
      });
      await prisma.shot.update({
        where: { id: shot.id },
        data: { keyframeUrl: stored.url, status: ApprovalStatus.APPROVED },
      });
      await prisma.asset.create({
        data: {
          projectId,
          type: AssetType.KEYFRAME,
          title: `Scene ${scene.number} / ${shot.title}`,
          url: stored.url,
          prompt: shot.prompt,
          provider: image.name,
          model: img.model,
        },
      });
    }

    const first = scene.shots[0];
    const workDir = path.join(storageRoot(), projectId, "tmp", scene.id);
    const outPath = path.join(storageRoot(), projectId, "video", `scene-${scene.number}.mp4`);
    const clip = await video.generateVideo({
      prompt: first?.prompt ?? scene.action,
      durationSec: scene.durationSec,
      width: w,
      height: h,
      style: project.visualStyle,
      title: scene.heading,
      subtitle: scene.dialogue.split("\n").slice(-1)[0] ?? scene.emotion,
      outputPath: outPath,
      workDir,
    });
    const videoUrl = `/api/storage/${projectId}/video/scene-${scene.number}.mp4`;
    await prisma.shot.updateMany({ where: { sceneId: scene.id }, data: { videoUrl } });
    await prisma.asset.create({
      data: {
        projectId,
        type: AssetType.VIDEO,
        title: `Scene ${scene.number}`,
        url: videoUrl,
        prompt: scene.action,
        provider: video.name,
        model: "ffmpeg-scene",
        metadata: { duration: clip.duration },
      },
    });

    const voicePath = path.join(storageRoot(), projectId, "audio", `dialogue-${scene.number}.m4a`);
    await voice.generateSpeech({
      text: scene.dialogue.replace(/\n/g, ". "),
      voice: "slt",
      outputPath: voicePath,
    });
    const voiceUrl = `/api/storage/${projectId}/audio/dialogue-${scene.number}.m4a`;
    await prisma.asset.create({
      data: {
        projectId,
        type: AssetType.AUDIO,
        title: `Dialogue ${scene.number}`,
        url: voiceUrl,
        provider: voice.name,
        model: "flite",
      },
    });

    const musicPath = path.join(storageRoot(), projectId, "audio", `music-${scene.number}.m4a`);
    await music.generateMusic({ mood: scene.musicMood, durationSec: Math.min(scene.durationSec, 20), outputPath: musicPath });
    await prisma.asset.create({
      data: {
        projectId,
        type: AssetType.MUSIC,
        title: `${scene.musicMood} ${scene.number}`,
        url: `/api/storage/${projectId}/audio/music-${scene.number}.m4a`,
        provider: music.name,
        model: "ffmpeg-score",
      },
    });

    const sfxPath = path.join(storageRoot(), projectId, "audio", `sfx-${scene.number}.m4a`);
    await music.generateMusic({ mood: "Mystery", durationSec: 3, outputPath: sfxPath });
    await prisma.asset.create({
      data: {
        projectId,
        type: AssetType.SFX,
        title: scene.sound,
        url: `/api/storage/${projectId}/audio/sfx-${scene.number}.m4a`,
        provider: music.name,
        model: "ffmpeg-sfx",
      },
    });

    try {
      const synced = path.join(storageRoot(), projectId, "video", `scene-${scene.number}-sync.mp4`);
      await lip.sync({ videoPath: outPath, audioPath: voicePath, outputPath: synced });
    } catch {
      // lip-sync is best-effort in local mock mode
    }

    await prisma.scene.update({ where: { id: scene.id }, data: { status: "generated" } });
    await onProgress?.(55 + Math.round(((index + 1) / sceneRows.length) * 30));
  }

  await assembleTimeline(projectId);
  await prisma.project.update({ where: { id: projectId }, data: { status: ProjectStatus.PRODUCTION, progress: 92 } });
  await onProgress?.(100);
}
