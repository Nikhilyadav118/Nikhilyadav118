import { z } from "zod";
import { resetPassword } from "@/lib/auth";
import { toErrorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const { token, password } = z
      .object({
        token: z.string().min(10),
        password: z.string().min(8, "Use at least 8 characters"),
      })
      .parse(await req.json());
    await resetPassword(token, password);
    return Response.json({ data: { ok: true } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
