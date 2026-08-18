import { z } from "zod";
import { requestOtp, verifyOtp } from "@/lib/auth";
import { homeForRole } from "@/lib/rbac";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = z
      .object({
        identifier: z.string().min(3),
        code: z.string().optional(),
        remember: z.boolean().optional(),
      })
      .parse(await req.json());
    if (!body.code) {
      if (!rateLimit(`otp:${body.identifier}`, 5)) {
        return Response.json({ error: "Too many OTP requests." }, { status: 429 });
      }
      await requestOtp(body.identifier);
      return Response.json({ data: { sent: true } });
    }
    const user = await verifyOtp(body.identifier, body.code, Boolean(body.remember));
    return Response.json({ data: { redirect: homeForRole(user.role) } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
