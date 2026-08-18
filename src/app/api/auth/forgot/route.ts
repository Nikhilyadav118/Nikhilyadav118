import { z } from "zod";
import { requestPasswordReset } from "@/lib/auth";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    if (!rateLimit("forgot", 5, 60_000)) {
      return Response.json({ error: "Please wait before requesting another reset." }, { status: 429 });
    }
    const { email } = z.object({ email: z.string().email() }).parse(await req.json());
    await requestPasswordReset(email);
    return Response.json({ data: { ok: true } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
