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
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const app = process.env.APP_URL || "http://localhost:3000";
  return origin === app || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1");
}
