import { handle } from "@/lib/api";
import { occupancyMap, hostelScope, guard } from "@/lib/domain";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle((ctx) => occupancyMap(ctx.user, hostelId));
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    hostelId?: string;
    zone?: string;
    count?: number;
  };
  return handle(async (ctx) => {
    guard(ctx.user, "rooms:write");
    const hid = await hostelScope(ctx.user, body.hostelId);
    return occupancyMap(ctx.user, hid);
  });
}
