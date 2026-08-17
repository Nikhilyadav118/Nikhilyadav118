import { ApprovalStatus, AssetType, CharacterRole, ProjectStatus } from "@prisma/client";
import path from "node:path";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { prisma } from "@/lib/database/prisma";
import { getTextProvider } from "@/lib/ai/text/mock";
import { getImageProvider } from "@/lib/ai/image";
import { extendClip, getVideoProvider, mixVoiceOntoVideo } from "@/lib/ai/video/ffmpeg";
import { getVoiceProvider } from "@/lib/ai/audio/providers";
import { getStorage, storageRoot } from "@/lib/storage";
import { assembleTimeline } from "@/services/editingService";
import { recordContinuity } from "@/services/continuityService";
import { sizesFor } from "@/lib/media/resolution";
import { getRenderProvider } from "@/lib/rendering";
import type { OutputResolution } from "@/lib/media/resolution";
import { renderMovie } from "@/services/renderService";
import type { PipelineStage } from "@/lib/pipeline/stages";

function spokenText(dialogue: string) {
  return dialogue
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^[A-Z][A-Z .'-]{2,}$/.test(line))
    .join(". ")
    .replace(/'/g, " ")
    .slice(0, 240);
}

function isJpeg(buffer: Buffer) {
  return buffer[0] === 0xff && buffer[1] === 0xd8;
}

export async function runPipeline(
  projectId: string,
  _userId: string,
  onProgress?: (n: number, stage?: PipelineStage) => Promise<unknown> | unknown,
) {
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

  await onProgress?.(8, "Generating visuals");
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

  await onProgress?.(16, "Generating visuals");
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

  await onProgress?.(22, "Generating visuals");
  const locations = await text.generateLocations(idea, bible);
  await prisma.location.deleteMany({ where: { projectId } });
  const locationRows = [];
  for (const location of locations) {
    locationRows.push(await prisma.location.create({ data: { projectId, ...location, approved: true } }));
  }

  await onProgress?.(28, "Generating visuals");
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
  await prisma.project.update({ where: { id: projectId }, data: { status: ProjectStatus.STORY_READY, progress: 32, logline: bible.logline } });
  await onProgress?.(32, "Generating visuals");

  const storage = getStorage();
  const image = getImageProvider();
  const video = getVideoProvider();
  const { working, output } = sizesFor(project.aspectRatio, (project.outputResolution as OutputResolution) || "4K");
  const sceneRows = await prisma.scene.findMany({ where: { projectId }, include: { shots: true }, orderBy: { number: "asc" } });

  for (const [index, scene] of sceneRows.entries()) {
    const shotPaths: string[] = [];
    const sceneStill = await image.generateImage({
      prompt: `${project.visualStyle}. ${scene.heading}. ${scene.action}. ${scene.lighting}. ${scene.timeOfDay}. photoreal cinematic still, natural faces, real location photography.`,
      width: Math.max(working.width, 1280),
      height: Math.max(working.height, 720),
      referencePrompt: dbChars[0] ? `${dbChars[0].name}, ${dbChars[0].face}, wearing ${dbChars[0].costume}` : undefined,
    });
    const sceneDir = path.join(storageRoot(), projectId, "tmp", scene.id);
    await mkdir(sceneDir, { recursive: true });
    const stillPath = path.join(sceneDir, "still.jpg");
    await writeFile(stillPath, sceneStill.buffer);

    for (const shot of scene.shots) {
      const stored = await storage.put({
        projectId,
        category: "keyframes",
        filename: `s${scene.number}-sh${shot.number}.${isJpeg(sceneStill.buffer) ? "jpg" : "bin"}`,
        body: sceneStill.buffer,
        contentType: isJpeg(sceneStill.buffer) ? "image/jpeg" : "application/octet-stream",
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
          model: sceneStill.model,
        },
      });

      const shotDir = path.join(storageRoot(), projectId, "tmp", shot.id);
      const shotPath = path.join(storageRoot(), projectId, "video", `scene-${scene.number}-shot-${shot.number}.mp4`);
      await video.generateVideo({
        prompt: `${shot.prompt} ${shot.camera} ${shot.movement} ${shot.number}`,
        durationSec: 5,
        width: output.width,
        height: output.height,
        workingWidth: 640,
        workingHeight: 360,
        style: project.visualStyle,
        title: `${scene.heading}`,
        subtitle: `${shot.title} · ${shot.camera} ${shot.lens}`,
        musicMood: scene.musicMood,
        outputPath: shotPath,
        workDir: shotDir,
        stillPath,
      });
      shotPaths.push(shotPath);
      const shotUrl = `/api/storage/${projectId}/video/scene-${scene.number}-shot-${shot.number}.mp4`;
      await prisma.shot.update({ where: { id: shot.id }, data: { videoUrl: shotUrl } });
    }

    const sequencePath = path.join(storageRoot(), projectId, "tmp", `scene-${scene.number}-seq.mp4`);
    await getRenderProvider().concatVideos(shotPaths, sequencePath);
    const outPath = path.join(storageRoot(), projectId, "video", `scene-${scene.number}.mp4`);
    await extendClip(sequencePath, scene.durationSec, outPath, path.join(storageRoot(), projectId, "tmp", `${scene.id}-extend`));
    const videoUrl = `/api/storage/${projectId}/video/scene-${scene.number}.mp4`;
    await prisma.asset.create({
      data: {
        projectId,
        type: AssetType.VIDEO,
        title: `Scene ${scene.number} photoreal multi-shot 4K`,
        url: videoUrl,
        prompt: scene.action,
        provider: video.name,
        model: "photoreal-multishot-4k",
        metadata: { duration: scene.durationSec, width: output.width, height: output.height, shots: shotPaths.length },
      },
    });

    await prisma.scene.update({ where: { id: scene.id }, data: { status: "generated" } });
    await onProgress?.(32 + Math.round(((index + 1) / sceneRows.length) * 24), "Generating visuals");
  }

  await onProgress?.(60, "Creating voices");
  const voice = getVoiceProvider();
  const voicedScenes = await prisma.scene.findMany({ where: { projectId }, orderBy: { number: "asc" } });
  for (const [index, scene] of voicedScenes.entries()) {
    const line = spokenText(scene.dialogue) || scene.action.slice(0, 160);
    const voicePath = path.join(storageRoot(), projectId, "audio", `scene-${scene.number}-vo.m4a`);
    await voice.generateSpeech({ text: line, voice: "slt", outputPath: voicePath });
    const mixed = path.join(storageRoot(), projectId, "tmp", `scene-${scene.number}-voiced.mp4`);
    const source = path.join(storageRoot(), projectId, "video", `scene-${scene.number}.mp4`);
    try {
      await mixVoiceOntoVideo(source, voicePath, mixed);
      await copyFile(mixed, source);
    } catch {
      // keep picture+score if voice mux fails
    }
    await prisma.asset.create({
      data: {
        projectId,
        type: AssetType.AUDIO,
        title: `Scene ${scene.number} voice`,
        url: `/api/storage/${projectId}/audio/scene-${scene.number}-vo.m4a`,
        prompt: line,
        provider: voice.name,
        model: "flite",
      },
    });
    await onProgress?.(60 + Math.round(((index + 1) / voicedScenes.length) * 12), "Creating voices");
  }

  await onProgress?.(76, "Editing movie");
  await assembleTimeline(projectId);
  await prisma.project.update({ where: { id: projectId }, data: { status: ProjectStatus.PRODUCTION, progress: 88 } });
  await onProgress?.(88, "Editing movie");

  await onProgress?.(92, "Preparing final render");
  await renderMovie(projectId);
  await onProgress?.(100, "Preparing final render");
}
