import { z } from "zod";
import { InventoryTxnType } from "@prisma/client";
import { handle, parseJson } from "@/lib/api";
import { inventoryTxn, hostelScope, guard } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const hostelId = new URL(req.url).searchParams.get("hostelId") || undefined;
  return handle(async (ctx) => {
    guard(ctx.user, "inventory:read");
    const hid = await hostelScope(ctx.user, hostelId);
    return prisma.inventoryItem.findMany({
      where: { hostelId: hid },
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 10 } },
      orderBy: { name: "asc" },
    });
  });
}

export async function POST(req: Request) {
  const body = await parseJson(
    req,
    z.discriminatedUnion("action", [
      z.object({
        action: z.literal("create"),
        hostelId: z.string().optional(),
        name: z.string(),
        category: z.string(),
        quantity: z.number().optional(),
        unit: z.string().optional(),
        reorderLevel: z.number().optional(),
      }),
      z.object({
        action: z.literal("txn"),
        itemId: z.string(),
        type: z.nativeEnum(InventoryTxnType),
        quantity: z.number(),
        notes: z.string().optional(),
      }),
    ]),
  );
  return handle(async (ctx) => {
    if (body.action === "txn") return inventoryTxn(ctx.user, body);
    guard(ctx.user, "inventory:write");
    const hid = await hostelScope(ctx.user, body.hostelId);
    return prisma.inventoryItem.create({
      data: {
        hostelId: hid,
        name: body.name,
        category: body.category,
        quantity: body.quantity ?? 0,
        unit: body.unit ?? "pcs",
        reorderLevel: body.reorderLevel ?? 5,
      },
    });
  });
}
