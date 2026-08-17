import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (c) => {
      stderr += c.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`render failed (${code}): ${stderr.slice(-2000)}`));
    });
  });
}

export interface RenderProvider {
  concatVideos(inputs: string[], outputPath: string): Promise<void>;
}

export class FfmpegRenderProvider implements RenderProvider {
  async concatVideos(inputs: string[], outputPath: string) {
    if (!inputs.length) throw new Error("No clips to render");
    await mkdir(path.dirname(outputPath), { recursive: true });
    const listPath = path.join(path.dirname(outputPath), `concat-${Date.now()}.txt`);
    await writeFile(listPath, inputs.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join("\n"));
    await run("ffmpeg", [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      outputPath,
    ]);
  }
}

export function getRenderProvider(): RenderProvider {
  return new FfmpegRenderProvider();
}
