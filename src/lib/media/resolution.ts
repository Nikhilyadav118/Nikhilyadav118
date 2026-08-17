export type OutputResolution = "4K" | "1080p";

export function sizesFor(aspectRatio: string, resolution: OutputResolution = "4K") {
  const landscape = resolution === "4K" ? { width: 3840, height: 2160 } : { width: 1920, height: 1080 };
  const output =
    aspectRatio === "9:16"
      ? { width: landscape.height, height: landscape.width }
      : aspectRatio === "1:1"
        ? { width: landscape.height, height: landscape.height }
        : landscape;
  const working =
    aspectRatio === "9:16"
      ? { width: 360, height: 640 }
      : aspectRatio === "1:1"
        ? { width: 480, height: 480 }
        : { width: 640, height: 360 };
  return { working, output };
}
