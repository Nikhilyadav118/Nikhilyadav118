import type { ImageProvider } from "@/lib/ai/types";
import { MockImageProvider } from "@/lib/ai/image/mock";
import { PhotorealImageProvider } from "@/lib/ai/image/photoreal";

export function getImageProvider(): ImageProvider {
  const name = (process.env.AI_IMAGE_PROVIDER || "photoreal").toLowerCase();
  if (name === "mock") return new MockImageProvider();
  return new PhotorealImageProvider();
}

export { MockImageProvider } from "@/lib/ai/image/mock";
export { PhotorealImageProvider } from "@/lib/ai/image/photoreal";
