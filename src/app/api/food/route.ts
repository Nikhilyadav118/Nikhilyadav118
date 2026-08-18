import { z } from "zod";
import { MealChoice } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { kitchenCounts, selectMeal, setMenu, upsertMealsForDate, hostelScope } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return handle(async (ctx) => {
    const hid = await hostelScope(ctx.user, sp.get("hostelId"));
    const date = sp.get("date") ? new Date(sp.get("date")!) : new Date();
    await upsertMealsForDate(hid, date);
    if (ctx.user.role === "RESIDENT") {
      return prisma.meal.findMany({
        where: { hostelId: hid, date: new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())) },
        include: { menu: true, selections: { where: { resident: { userId: ctx.user.id } } } },
        orderBy: { type: "asc" },
      });
    }
    return kitchenCounts(ctx.user, hid, date);
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.object({
      action: z.enum(["menu", "select"]),
      mealId: z.string(),
      items: z.string().optional(),
      description: z.string().optional(),
      choice: z.nativeEnum(MealChoice).optional(),
      preference: z.string().optional(),
    }),
  );
  return handle(async (ctx) => {
    if (body.action === "menu") return setMenu(ctx.user, body.mealId, body.items || "", body.description);
    return selectMeal(ctx.user, body.mealId, body.choice!, body.preference);
  });
}
