import { NextResponse } from "next/server";
import path from "node:path";
import { auth } from "@/lib/auth/auth";
import { storageRoot } from "@/lib/storage";
import { readFile } from "node:fs/promises";

const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4a": "audio/mp4",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".vtt": "text/vtt",
  ".srt": "application/x-subrip",
};

export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { key } = await context.params;
  const rel = key.join("/");
  const full = path.resolve(storageRoot(), rel);
  if (!full.startsWith(storageRoot())) return NextResponse.json({ error: "Invalid asset" }, { status: 400 });
  try {
    const data = await readFile(full);
    const ext = path.extname(full).toLowerCase();
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[ext] || "application/octet-stream",
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }
}
