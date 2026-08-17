import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export type StoredObject = {
  key: string;
  url: string;
  bytes: number;
};

export interface StorageProvider {
  put(input: { projectId: string; category: string; filename: string; body: Buffer | string; contentType: string }): Promise<StoredObject>;
  read(key: string): Promise<Buffer>;
}

class LocalStorage implements StorageProvider {
  constructor(private root = process.env.STORAGE_LOCAL_DIR || "./data/storage") {}

  async put(input: { projectId: string; category: string; filename: string; body: Buffer | string; contentType: string }) {
    const safeName = input.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const key = path.join(input.projectId, input.category, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeName}`);
    const full = path.resolve(this.root, key);
    await mkdir(path.dirname(full), { recursive: true });
    const buffer = typeof input.body === "string" ? Buffer.from(input.body) : input.body;
    await writeFile(full, buffer);
    return {
      key,
      url: `/api/storage/${key.split(path.sep).join("/")}`,
      bytes: buffer.length,
    };
  }

  async read(key: string) {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root))) {
      throw new Error("Invalid storage key");
    }
    return readFile(full);
  }
}

export function getStorage(): StorageProvider {
  const provider = process.env.STORAGE_PROVIDER || "local";
  if (provider !== "local") {
    // S3/GCS adapters plug in here without changing callers.
    return new LocalStorage();
  }
  return new LocalStorage();
}

export function storageRoot() {
  return path.resolve(process.env.STORAGE_LOCAL_DIR || "./data/storage");
}
