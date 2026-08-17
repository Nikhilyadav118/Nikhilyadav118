import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { LipSyncProvider, MusicProvider, VoiceProvider } from "@/lib/ai/types";

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (c) => {
      stderr += c.toString();
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} failed (${code}): ${stderr.trim()}`));
    });
  });
}

export class FliteVoiceProvider implements VoiceProvider {
  name = "flite";

  async generateSpeech(input: { text: string; voice: string; outputPath: string }) {
    await mkdir(path.dirname(input.outputPath), { recursive: true });
    const safe = input.text.replace(/'/g, " ").slice(0, 280);
    try {
      await run("ffmpeg", [
        "-y",
        "-f",
        "lavfi",
        "-i",
        `flite=text='${safe}':voice=slt`,
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        input.outputPath,
      ]);
    } catch {
      await run("ffmpeg", [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=180:duration=2",
        "-c:a",
        "aac",
        input.outputPath,
      ]);
    }
    return { path: input.outputPath };
  }
}

export class FfmpegMusicProvider implements MusicProvider {
  name = "ffmpeg";

  async generateMusic(input: { mood: string; durationSec: number; outputPath: string }) {
    await mkdir(path.dirname(input.outputPath), { recursive: true });
    const freq = input.mood.toLowerCase().includes("action") ? 90 : input.mood.toLowerCase().includes("romance") ? 196 : 120;
    await run("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `sine=frequency=${freq}:duration=${input.durationSec}`,
      "-f",
      "lavfi",
      "-i",
      `sine=frequency=${freq * 1.5}:duration=${input.durationSec}`,
      "-filter_complex",
      "[0][1]amix=inputs=2,volume=0.08,afade=t=in:d=1,afade=t=out:st=" + Math.max(input.durationSec - 2, 0) + ":d=2",
      "-c:a",
      "aac",
      input.outputPath,
    ]);
    return { path: input.outputPath };
  }
}

export class MockLipSyncProvider implements LipSyncProvider {
  name = "mock";

  async sync(input: { videoPath: string; audioPath: string; outputPath: string }) {
    await mkdir(path.dirname(input.outputPath), { recursive: true });
    await run("ffmpeg", [
      "-y",
      "-i",
      input.videoPath,
      "-i",
      input.audioPath,
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-shortest",
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-movflags",
      "+faststart",
      input.outputPath,
    ]);
    return { path: input.outputPath };
  }
}

export function getVoiceProvider(): VoiceProvider {
  return new FliteVoiceProvider();
}

export function getMusicProvider(): MusicProvider {
  return new FfmpegMusicProvider();
}

export function getLipSyncProvider(): LipSyncProvider {
  return new MockLipSyncProvider();
}
