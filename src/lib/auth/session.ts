import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    return { session: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session, error: null };
}
