import type { ImageProvider } from "@/lib/ai/types";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrap(text: string, width: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width) {
      if (current) lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.slice(0, 6);
}

export class MockImageProvider implements ImageProvider {
  name = "mock";

  async generateImage(input: { prompt: string; width: number; height: number; referencePrompt?: string }) {
    const lines = wrap(input.prompt, 42);
    const hue = Math.abs([...input.prompt].reduce((a, c) => a + c.charCodeAt(0), 0)) % 360;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${input.width}" height="${input.height}" viewBox="0 0 ${input.width} ${input.height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="hsl(${hue}, 45%, 12%)"/>
      <stop offset="100%" stop-color="hsl(${(hue + 40) % 360}, 50%, 8%)"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect x="48" y="48" width="${input.width - 96}" height="${input.height - 96}" fill="none" stroke="rgba(232,196,124,0.45)" stroke-width="2"/>
  <text x="72" y="110" fill="#e8c47c" font-family="Georgia, serif" font-size="28">MYME KEYFRAME</text>
  ${lines
    .map(
      (line, i) =>
        `<text x="72" y="${160 + i * 36}" fill="#f4f1ea" font-family="Inter, sans-serif" font-size="22">${escapeXml(line)}</text>`,
    )
    .join("\n")}
  ${input.referencePrompt ? `<text x="72" y="${input.height - 72}" fill="#9aa3b5" font-size="16">LOCK: ${escapeXml(input.referencePrompt.slice(0, 80))}</text>` : ""}
</svg>`;
    return { buffer: Buffer.from(svg), model: "mock-keyframe-svg" };
  }
}

export function getImageProvider(): ImageProvider {
  return new MockImageProvider();
}
