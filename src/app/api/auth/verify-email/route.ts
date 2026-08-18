import { z } from "zod";
import { verifyEmail } from "@/lib/auth";
import { toErrorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const { token } = z.object({ token: z.string().min(10) }).parse(await req.json());
    await verifyEmail(token);
    return Response.json({ data: { ok: true } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
