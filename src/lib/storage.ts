import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { AppError } from "./errors";

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_BYTES = 8 * 1024 * 1024;

function uploadRoot() {
  return path.join(/* turbopackIgnore: true */ process.cwd(), "uploads");
}

export async function saveUpload(file: File, folder: string) {
  if (!ALLOWED.has(file.type)) {
    throw new AppError("That file type is not allowed. Use JPG, PNG, WEBP, or PDF.");
  }
  if (file.size > MAX_BYTES) {
    throw new AppError("File is too large. Maximum size is 8 MB.");
  }
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
  const key = `${folder}/${nanoid()}.${ext}`;
  const dest = path.join(uploadRoot(), key);
  await mkdir(path.dirname(dest), { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(/* turbopackIgnore: true */ dest, buf);
  return { key, fileName: file.name, mimeType: file.type };
}

export async function readUpload(key: string) {
  if (key.includes("..")) throw new AppError("Invalid file key", 400);
  const dest = path.join(uploadRoot(), key);
  return readFile(/* turbopackIgnore: true */ dest);
}
