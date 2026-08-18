import { handle } from "@/lib/api";
import { globalSearch } from "@/lib/domain";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return handle((ctx) => globalSearch(ctx.user, sp.get("q") || "", sp.get("hostelId") || undefined));
}
