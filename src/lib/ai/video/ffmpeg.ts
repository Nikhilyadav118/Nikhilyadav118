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

export class FfmpegVideoProvider implements VideoProvider {
  name = "ffmpeg";

  async generateVideo(input: VideoGenerationInput) {
    await mkdir(input.workDir, { recursive: true });
    const titlePath = path.join(input.workDir, "title.txt");
    const subPath = path.join(input.workDir, "sub.txt");
    await writeFile(titlePath, wrap(input.title), "utf8");
    await writeFile(subPath, wrap(input.subtitle, 40), "utf8");
    const bed = Math.min(8, Math.max(4, input.durationSec));
    const bedPath = path.join(input.workDir, "bed.mp4");
    const seed = [...input.prompt].reduce((a, c) => a + c.charCodeAt(0), 0);
    const speed = (0.3 + (seed % 20) / 50).toFixed(3);
    const vf = [
      "format=gbrp",
      `geq=r='20+40*(0.5+0.5*sin(2*PI*(X/${input.width})+T*${speed}))':g='18+30*(0.5+0.5*cos(2*PI*(Y/${input.height})-T*${speed}))':b='28+50*(0.5+0.5*sin(T*${speed}))'`,
      "format=yuv420p",
      "vignette=PI/5",
      `drawtext=fontfile='${escapeFilterPath(FONT_BOLD)}':textfile='${escapeFilterPath(titlePath)}':fontsize=36:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2-24:shadowcolor=black@0.5:shadowy=3`,
      `drawtext=fontfile='${escapeFilterPath(FONT_REGULAR)}':textfile='${escapeFilterPath(subPath)}':fontsize=16:fontcolor=white@0.85:x=(w-text_w)/2:y=(h-text_h)/2+36`,
    ].join(",");

    await run("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=black:s=${input.width}x${input.height}:d=${bed}:r=16`,
      "-f",
      "lavfi",
      "-i",
      `sine=frequency=${110 + (seed % 80)}:sample_rate=44100:duration=${bed}`,
      "-filter_complex",
      `[0:v]${vf}[v];[1:a]volume=0.05,afade=t=in:st=0:d=0.3[a]`,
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
      "-movflags",
      "+faststart",
      "-shortest",
      bedPath,
    ]);

    await mkdir(path.dirname(input.outputPath), { recursive: true });
    if (input.durationSec <= bed) {
      await copyFile(bedPath, input.outputPath);
    } else {
      const loops = Math.ceil(input.durationSec / bed);
      const list = path.join(input.workDir, "concat.txt");
      await writeFile(list, Array.from({ length: loops }, () => `file '${bedPath.replace(/'/g, "'\\''")}'`).join("\n"));
      await run("ffmpeg", [
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        list,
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

export function getVideoProvider(): VideoProvider {
  return new FfmpegVideoProvider();
}
