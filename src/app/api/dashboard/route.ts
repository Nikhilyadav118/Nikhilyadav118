import { handle } from "@/lib/api";
import { dashboardMetrics } from "@/lib/domain";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle((ctx) => dashboardMetrics(ctx.user, hostelId));
}
