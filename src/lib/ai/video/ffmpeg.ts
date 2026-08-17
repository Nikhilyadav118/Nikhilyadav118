import { spawn } from "node:child_process";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import type { VideoProvider, VideoGenerationInput } from "@/lib/ai/types";
import { getImageProvider } from "@/lib/ai/image";

function run(command: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (c) => {
      stdout += c.toString();
    });
    child.stderr.on("data", (c) => {
      stderr += c.toString();
      if (stderr.length > 8000) stderr = stderr.slice(-8000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(`${command} failed (${code}): ${stderr.trim()}`));
    });
  });
}

export async function probeDuration(filePath: string) {
  const out = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", filePath]);
  return Number.parseFloat(out);
}

export async function probeSize(filePath: string) {
  const out = await run("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height",
    "-of",
    "csv=p=0",
    filePath,
  ]);
  const [width, height] = out.split(",").map((n) => Number.parseInt(n, 10));
  return { width, height };
}

function stillDims(input: VideoGenerationInput) {
  const ar = input.width / Math.max(input.height, 1);
  if (ar < 0.8) return { width: 768, height: 1280 };
  if (Math.abs(ar - 1) < 0.15) return { width: 1024, height: 1024 };
  return { width: 1280, height: 720 };
}

async function ensureStill(input: VideoGenerationInput) {
  if (input.stillPath) return input.stillPath;
  const dest = path.join(input.workDir, "still.jpg");
  const size = stillDims(input);
  const image = await getImageProvider().generateImage({
    prompt: input.prompt,
    width: size.width,
    height: size.height,
    referencePrompt: `${input.style}. ${input.title}. ${input.subtitle}`,
  });
  await writeFile(dest, image.buffer);
  return dest;
}

/**
 * Photoreal still + Ken Burns camera + simultaneous score/dialogue,
 * then lanczos 4K and lossless loop to duration.
 */
export class FfmpegVideoProvider implements VideoProvider {
  name = "ffmpeg-photoreal";

  async generateVideo(input: VideoGenerationInput) {
    await mkdir(input.workDir, { recursive: true });
    const still = await ensureStill(input);
    const workW = input.workingWidth && input.workingWidth >= 640 ? Math.min(1280, Math.max(960, input.workingWidth * 2)) : stillDims(input).width;
    const workH = Math.round((workW * input.height) / Math.max(input.width, 1));
    const bed = Math.min(5, Math.max(3, Math.min(input.durationSec, 5)));
    const frames = Math.max(36, Math.round(12 * bed));
    const seed = [...input.prompt].reduce((a, c) => a + c.charCodeAt(0), 0);
    const zoom = (1.08 + (seed % 9) / 100).toFixed(3);
    const panX = seed % 2 === 0 ? "iw/2-(iw/zoom/2)+t*8" : "iw/2-(iw/zoom/2)-t*6";
    const scoreFreq = input.musicMood?.toLowerCase().includes("action") ? 90 : 128 + (seed % 40);
    const workPath = path.join(input.workDir, "work.mp4");
    const fourKPath = path.join(input.workDir, "bed4k.mp4");
    const night = /night|noir|rain|dark/i.test(`${input.prompt} ${input.title} ${input.musicMood}`);

    const vf = [
      `scale=${workW * 2}:${workH * 2}:force_original_aspect_ratio=increase`,
      `crop=${workW * 2}:${workH * 2}`,
      `zoompan=z='min(zoom+0.0014,${zoom})':x='${panX}':y='ih/2-(ih/zoom/2)':d=${frames}:s=${workW}x${workH}:fps=12`,
      night ? "eq=contrast=1.12:brightness=-0.04:saturation=0.92:gamma=0.92" : "eq=contrast=1.06:saturation=1.08",
      "vignette=PI/6",
      "noise=alls=4:allf=t",
      "format=yuv420p",
    ].join(",");

    const args = [
      "-y",
      "-loop",
      "1",
      "-i",
      still,
      "-f",
      "lavfi",
      "-i",
      `sine=frequency=${scoreFreq}:sample_rate=44100:duration=${bed}`,
    ];
    const dialogue = (input.dialogue ?? "").replace(/'/g, " ").slice(0, 180);
    if (dialogue) {
      args.push("-f", "lavfi", "-i", `flite=text='${dialogue}':voice=slt`);
    }
    const audioGraph = dialogue
      ? `[1:a]volume=0.035[score];[2:a]volume=0.28,atrim=0:${bed},asetpts=PTS-STARTPTS[vox];[score][vox]amix=inputs=2:duration=first:normalize=0[a]`
      : `[1:a]volume=0.05,afade=t=in:st=0:d=0.25[a]`;

    args.push(
      "-t",
      String(bed),
      "-filter_complex",
      `[0:v]${vf}[v];${audioGraph}`,
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-shortest",
      "-movflags",
      "+faststart",
      workPath,
    );

    try {
      await run("ffmpeg", args);
    } catch {
      await run("ffmpeg", [
        "-y",
        "-loop",
        "1",
        "-i",
        still,
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=${scoreFreq}:sample_rate=44100:duration=${bed}`,
        "-t",
        String(bed),
        "-vf",
        `scale=${workW}:${workH}:force_original_aspect_ratio=increase,crop=${workW}:${workH},zoompan=z='min(zoom+0.001,1.08)':d=${frames}:s=${workW}x${workH}:fps=12,format=yuv420p`,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-c:a",
        "aac",
        "-shortest",
        workPath,
      ]);
    }

    await run("ffmpeg", [
      "-y",
      "-i",
      workPath,
      "-vf",
      `scale=${input.width}:${input.height}:flags=lanczos,format=yuv420p`,
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "26",
      "-c:a",
      "aac",
      "-b:a",
      "160k",
      "-movflags",
      "+faststart",
      fourKPath,
    ]);

    await mkdir(path.dirname(input.outputPath), { recursive: true });
    if (input.durationSec <= bed + 0.05) {
      await copyFile(fourKPath, input.outputPath);
    } else {
      const loops = Math.max(0, Math.ceil(input.durationSec / bed) - 1);
      await run("ffmpeg", [
        "-y",
        "-stream_loop",
        String(loops),
        "-i",
        fourKPath,
        "-t",
        String(input.durationSec),
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        input.outputPath,
      ]);
    }
    const duration = await probeDuration(input.outputPath);
    return { path: input.outputPath, duration };
  }
}

export async function mixVoiceOntoVideo(videoPath: string, voicePath: string, outputPath: string) {
  await mkdir(path.dirname(outputPath), { recursive: true });
  await run("ffmpeg", [
    "-y",
    "-i",
    videoPath,
    "-i",
    voicePath,
    "-filter_complex",
    "[0:a]volume=0.4[a0];[1:a]volume=1.0,afade=t=in:d=0.08[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=2[a]",
    "-map",
    "0:v:0",
    "-map",
    "[a]",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-shortest",
    "-movflags",
    "+faststart",
    outputPath,
  ]);
  return outputPath;
}

export async function extendClip(sourcePath: string, durationSec: number, outputPath: string, workDir: string) {
  await mkdir(workDir, { recursive: true });
  await mkdir(path.dirname(outputPath), { recursive: true });
  const bed = await probeDuration(sourcePath);
  if (durationSec <= bed + 0.08) {
    await copyFile(sourcePath, outputPath);
    return probeDuration(outputPath);
  }
  const loops = Math.max(0, Math.ceil(durationSec / bed) - 1);
  await run("ffmpeg", [
    "-y",
    "-stream_loop",
    String(loops),
    "-i",
    sourcePath,
    "-t",
    String(durationSec),
    "-c",
    "copy",
    "-movflags",
    "+faststart",
    outputPath,
  ]);
  return probeDuration(outputPath);
}

export function getVideoProvider(): VideoProvider {
  return new FfmpegVideoProvider();
}
