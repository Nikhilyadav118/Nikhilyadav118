import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ImageProvider } from "@/lib/ai/types";

function seedFrom(prompt: string) {
  const hex = createHash("sha1").update(prompt).digest("hex").slice(0, 8);
  return Number.parseInt(hex, 16) % 1_000_000;
}

function cinematicPrompt(prompt: string, reference?: string) {
  return [
    "photoreal cinematic movie still, natural skin, realistic photography, anamorphic 35mm, shallow depth of field,",
    "film grain, volumetric light, no text, no subtitles, no watermark, no logo, no poster layout,",
    prompt.replace(/\s+/g, " ").slice(0, 420),
    reference ? `, continuity lock: ${reference.slice(0, 160)}` : "",
  ].join(" ");
}

function isJpeg(buffer: Buffer) {
  return buffer.length > 2000 && buffer[0] === 0xff && buffer[1] === 0xd8;
}

async function fetchBuffer(url: string, timeoutMs = 45000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "follow" });
  if (!res.ok) throw new Error(`image fetch ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!isJpeg(buffer) && !buffer.slice(0, 8).toString("ascii").includes("PNG")) {
    throw new Error("image fetch was not a still");
  }
  return buffer;
}

function pollinationsUrl(prompt: string, width: number, height: number, seed: number) {
  const encoded = encodeURIComponent(cinematicPrompt(prompt));
  return `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&nologo=true&model=flux&seed=${seed}`;
}

function flickrUrl(prompt: string, width: number, height: number) {
  const tags = prompt
    .toLowerCase()
    .match(/\b(rain|night|street|city|police|office|india|hyderabad|monsoon|neon|interior|portrait|woman|man)\b/g);
  const q = (tags?.slice(0, 3) ?? ["cinematic", "city", "night"]).join(",");
  return `https://loremflickr.com/${width}/${height}/${encodeURIComponent(q)}`;
}

export class PhotorealImageProvider implements ImageProvider {
  name = "photoreal-flux";

  async generateImage(input: { prompt: string; width: number; height: number; referencePrompt?: string }) {
    const width = Math.min(1280, Math.max(768, input.width >= 640 ? 1280 : input.width));
    const height = Math.round((width * input.height) / Math.max(input.width, 1));
    const seed = seedFrom(input.prompt + (input.referencePrompt ?? ""));
    const cacheDir = path.resolve(process.env.STORAGE_LOCAL_DIR || "./data/storage", "..", "cache", "stills");
    await mkdir(cacheDir, { recursive: true });
    const cacheFile = path.join(cacheDir, `${seed}-${width}x${height}.jpg`);
    try {
      const cached = await readFile(cacheFile);
      if (isJpeg(cached)) return { buffer: cached, model: "photoreal-cache" };
    } catch {
      // generate
    }

    const prompt = `${input.prompt}. ${input.referencePrompt ?? ""}`;
    const attempts = [pollinationsUrl(prompt, width, height, seed), flickrUrl(prompt, width, height)];
    let lastError: unknown;
    for (const url of attempts) {
      try {
        const buffer = await fetchBuffer(url);
        await writeFile(cacheFile, buffer);
        return { buffer, model: url.includes("pollinations") ? "flux-photoreal" : "photographic-reference" };
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Could not generate a photoreal still");
  }
}
