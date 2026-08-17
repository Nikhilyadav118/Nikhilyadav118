import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import { LanguageCode } from "@prisma/client";
import { prisma } from "../src/lib/database/prisma";
import { createProject } from "../src/services/projectService";
import { runPipeline } from "../src/services/pipelineService";
import { renderMovie } from "../src/services/renderService";
import { probeDuration } from "../src/lib/ai/video/ffmpeg";
import path from "node:path";
import { storageRoot } from "../src/lib/storage";

test("pipeline builds a preview movie with scenes, shots, timeline and render", { timeout: 600000 }, async () => {
  const email = `test-${Date.now()}@myme.studio`;
  const user = await prisma.user.create({
    data: {
      email,
      name: "Pipeline Tester",
      passwordHash: await bcrypt.hash("password12", 10),
      credits: 20000,
    },
  });
  const project = await createProject(user.id, {
    title: "Shadow Blood",
    storyPrompt: "A young police officer discovers a secret criminal network operating inside Hyderabad.",
    genre: "Thriller",
    language: LanguageCode.TE,
    durationSec: 120,
    visualStyle: "Cinematic Realism",
    aspectRatio: "16:9",
    outputResolution: "4K",
  });
  await runPipeline(project.id, user.id);
  const loaded = await prisma.project.findUniqueOrThrow({
    where: { id: project.id },
    include: { story: true, characters: true, scenes: { include: { shots: true } }, timeline: { include: { tracks: true } } },
  });
  assert.ok(loaded.story);
  assert.equal(loaded.characters.length, 4);
  assert.equal(loaded.scenes.length, 4);
  assert.ok(loaded.scenes[0].shots.length >= 3);
  assert.match(loaded.scenes[0].shots[0].keyframeUrl ?? "", /\.jpg/i);
  assert.ok((loaded.timeline?.tracks.length ?? 0) >= 6);
  await renderMovie(project.id);
  const movie = await prisma.movie.findUniqueOrThrow({ where: { projectId: project.id } });
  assert.ok(movie.finalUrl);
  const file = path.join(storageRoot(), project.id, "exports", "final.mp4");
  const duration = await probeDuration(file);
  assert.ok(duration >= 100, `expected ~120s, got ${duration}`);
  const { probeSize } = require("../src/lib/ai/video/ffmpeg");
  const size = await probeSize(file);
  assert.equal(size.width, 3840);
  assert.equal(size.height, 2160);
});
