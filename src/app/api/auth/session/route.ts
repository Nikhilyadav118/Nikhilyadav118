import { NextRequest } from "next/server";
import { z } from "zod";
import {
  destroySession,
  getSession,
  loginWithPassword,
  requestOtp,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
  verifyOtp,
} from "@/lib/auth";
import { homeForRole } from "@/lib/rbac";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { originOk } from "@/lib/api";

const loginSchema = z.object({
  identifier: z.string().min(3, "Enter your email or phone"),
  password: z.string().min(6, "Password is required"),
  remember: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    if (!originOk(req)) return Response.json({ error: "Invalid origin" }, { status: 403 });
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!rateLimit(`login:${ip}`, Number(process.env.RATE_LIMIT_LOGIN_PER_MINUTE || 60))) {
      return Response.json({ error: "Too many login attempts. Try again shortly." }, { status: 429 });
    }
    const body = loginSchema.parse(await req.json());
    const user = await loginWithPassword(body.identifier, body.password, Boolean(body.remember));
    return Response.json({ data: { redirect: homeForRole(user.role), role: user.role, name: user.name } });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function GET() {
  const s = await getSession();
  if (!s) return Response.json({ data: null }, { status: 401 });
  return Response.json({ data: { ...s.user, home: homeForRole(s.user.role) } });
}

export async function DELETE() {
  await destroySession();
  return Response.json({ data: { ok: true } });
}

export { destroySession, requestPasswordReset, resetPassword, requestOtp, verifyOtp, verifyEmail };
