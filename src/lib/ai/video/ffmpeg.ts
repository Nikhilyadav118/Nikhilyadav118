import { spawn } from "node:child_process";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import type { VideoProvider, VideoGenerationInput } from "@/lib/ai/types";

const FONT_BOLD = "/usr/share/fonts/truetype/macos/Inter-Bold.ttf";
const FONT_REGULAR = "/usr/share/fonts/truetype/macos/Inter-Regular.ttf";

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

function escapeFilterPath(filePath: string) {
  return filePath.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function wrap(text: string, max = 28) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > max && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.slice(0, 3).join("\n");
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

/**
 * Seedance-style clip: unique motion + dialogue/score in one encode,
 * then a 4K upscale of the short bed, then lossless loop to duration.
 */
export class FfmpegVideoProvider implements VideoProvider {
  name = "ffmpeg-seedance";

  async generateVideo(input: VideoGenerationInput) {
    await mkdir(input.workDir, { recursive: true });
    const titlePath = path.join(input.workDir, "title.txt");
    const subPath = path.join(input.workDir, "sub.txt");
    await writeFile(titlePath, wrap(input.title), "utf8");
    await writeFile(subPath, wrap(input.subtitle, 40), "utf8");

    const workW = input.workingWidth ?? Math.min(640, input.width);
    const workH = input.workingHeight ?? Math.min(360, input.height);
    const bed = Math.min(5, Math.max(3, Math.min(input.durationSec, 5)));
    const seed = [...input.prompt].reduce((a, c) => a + c.charCodeAt(0), 0);
    const speed = (0.28 + (seed % 22) / 50).toFixed(3);
    const scoreFreq = input.musicMood?.toLowerCase().includes("action") ? 90 : 128 + (seed % 40);
    const workPath = path.join(input.workDir, "work.mp4");
    const fourKPath = path.join(input.workDir, "bed4k.mp4");

    const vf = [
      "format=gbrp",
      `geq=r='18+48*(0.5+0.5*sin(2*PI*(X/${workW})+T*${speed}))':g='16+36*(0.5+0.5*cos(2*PI*(Y/${workH})-T*${speed}))':b='24+58*(0.5+0.5*sin(T*${speed}+${seed % 5}))'`,
      "format=yuv420p",
      "vignette=PI/5",
      `drawtext=fontfile='${escapeFilterPath(FONT_BOLD)}':textfile='${escapeFilterPath(titlePath)}':fontsize=28:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2-20:shadowcolor=black@0.5:shadowy=3`,
      `drawtext=fontfile='${escapeFilterPath(FONT_REGULAR)}':textfile='${escapeFilterPath(subPath)}':fontsize=14:fontcolor=white@0.88:x=(w-text_w)/2:y=(h-text_h)/2+28`,
    ].join(",");

    const args = [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=black:s=${workW}x${workH}:d=${bed}:r=12`,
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
      ? `[1:a]volume=0.04[score];[2:a]volume=0.22,atrim=0:${bed},asetpts=PTS-STARTPTS[vox];[score][vox]amix=inputs=2:duration=first:normalize=0[a]`
      : `[1:a]volume=0.06,afade=t=in:st=0:d=0.2[a]`;

    args.push(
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
      "96k",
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
        "-f",
        "lavfi",
        "-i",
        `color=c=black:s=${workW}x${workH}:d=${bed}:r=12`,
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=${scoreFreq}:sample_rate=44100:duration=${bed}`,
        "-filter_complex",
        `[0:v]${vf}[v];[1:a]volume=0.06[a]`,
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
      "28",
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
