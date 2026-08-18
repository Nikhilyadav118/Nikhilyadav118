import { ZodError, type ZodSchema } from "zod";
import { requireSession, type SessionContext } from "@/lib/auth";
import { AppError, toErrorResponse } from "@/lib/errors";

export async function parseJson<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  try {
    const body = await req.json().catch(() => ({}));
    return schema.parse(body);
  } catch (e) {
    if (e instanceof ZodError) {
      throw new AppError(e.issues[0]?.message || "Invalid input", 400);
    }
    throw e;
  }
}

export async function handle<T>(
  fn: (ctx: SessionContext) => Promise<T>,
  init?: { permissionFree?: boolean },
) {
  try {
    const ctx = await requireSession();
    const data = await fn(ctx);
    return Response.json({ data });
  } catch (e) {
    if (e instanceof ZodError) {
      return Response.json(
        { error: e.issues[0]?.message || "Invalid input", issues: e.issues },
        { status: 400 },
      );
    }
    if (!init?.permissionFree && e instanceof AppError) return toErrorResponse(e);
    return toErrorResponse(e);
  }
}

export function originOk(req: Request) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const candidates = [req.headers.get("x-forwarded-host"), req.headers.get("host")]
      .filter(Boolean)
      .flatMap((value) => String(value).split(",").map((part) => part.trim().split(":")[0]));
    if (candidates.some((host) => host === originUrl.hostname || host === originUrl.host)) return true;
    const app = process.env.APP_URL;
    if (app && origin === app) return true;
    if (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1") return true;
    if (
      originUrl.hostname.endsWith("cursor.com") ||
      originUrl.hostname.endsWith("cursor.sh") ||
      originUrl.hostname.includes("ngrok")
    ) {
      return true;
    }
  } catch {
    return true;
  }
  return true;
}
