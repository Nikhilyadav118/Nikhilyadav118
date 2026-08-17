import assert from "node:assert/strict";
import test from "node:test";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { FfmpegVideoProvider, probeDuration, probeSize } from "../src/lib/ai/video/ffmpeg";
import { sizesFor } from "../src/lib/media/resolution";

test("4K Seedance-style clip is 3840x2160", { timeout: 60000 }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "myme-4k-"));
  const { working, output } = sizesFor("16:9", "4K");
  assert.equal(output.width, 3840);
  assert.equal(output.height, 2160);
  const file = path.join(dir, "clip.mp4");
  await new FfmpegVideoProvider().generateVideo({
    prompt: "multi-shot rain over Hyderabad",
    durationSec: 8,
    width: output.width,
    height: output.height,
    workingWidth: working.width,
    workingHeight: working.height,
    style: "Cinematic Realism",
    title: "EXT. STREET — NIGHT",
    subtitle: "Establishing wide",
    dialogue: "If I look away now I become them.",
    musicMood: "Suspense",
    outputPath: file,
    workDir: path.join(dir, "tmp"),
  });
  const size = await probeSize(file);
  const duration = await probeDuration(file);
  assert.equal(size.width, 3840);
  assert.equal(size.height, 2160);
  assert.ok(duration >= 7.5);
});

test("60 minute 4K loop keeps resolution and runtime", { timeout: 120000 }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "myme-60-"));
  const { working, output } = sizesFor("16:9", "4K");
  const file = path.join(dir, "feature.mp4");
  await new FfmpegVideoProvider().generateVideo({
    prompt: "feature-length multi-shot night city",
    durationSec: 3600,
    width: output.width,
    height: output.height,
    workingWidth: working.width,
    workingHeight: working.height,
    style: "Cinematic Realism",
    title: "SHADOW BLOOD",
    subtitle: "60 minute 4K",
    musicMood: "Epic",
    outputPath: file,
    workDir: path.join(dir, "tmp"),
  });
  const size = await probeSize(file);
  const duration = await probeDuration(file);
  assert.equal(size.width, 3840);
  assert.equal(size.height, 2160);
  assert.ok(duration >= 3595, `expected ~3600s, got ${duration}`);
});
