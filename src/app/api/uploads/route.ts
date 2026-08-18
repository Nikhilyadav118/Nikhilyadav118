import { requireSession } from "@/lib/auth";
import { saveUpload, readUpload } from "@/lib/storage";
import { toErrorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    await requireSession();
    const form = await req.formData();
    const file = form.get("file");
    const folder = String(form.get("folder") || "misc");
    if (!(file instanceof File)) {
      return Response.json({ error: "Choose a file to upload." }, { status: 400 });
    }
    const saved = await saveUpload(file, folder.replace(/[^a-z0-9-]/gi, ""));
    return Response.json({ data: saved });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function GET(req: Request) {
  try {
    await requireSession();
    const key = new URL(req.url).searchParams.get("key");
    if (!key) return Response.json({ error: "Missing file key" }, { status: 400 });
    const buf = await readUpload(key);
    return new Response(buf, { headers: { "Content-Type": "application/octet-stream" } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
