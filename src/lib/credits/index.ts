import { prisma } from "@/lib/database/prisma";
import { AppError } from "@/lib/errors";

export const CREDIT_COSTS = {
  STORY_GENERATION: 40,
  SCREENPLAY_GENERATION: 60,
  CHARACTER_GENERATION: 30,
  LOCATION_GENERATION: 20,
  SCENE_GENERATION: 40,
  SHOT_GENERATION: 40,
  IMAGE_GENERATION: 15,
  VIDEO_GENERATION: 25,
  VOICE_GENERATION: 12,
  LIP_SYNC: 20,
  MUSIC_GENERATION: 18,
  SFX_GENERATION: 8,
  TIMELINE_ASSEMBLY: 10,
  RENDER: 50,
  UPSCALING: 35,
  PIPELINE: 180,
} as const;

export async function estimateCost(type: keyof typeof CREDIT_COSTS, multiplier = 1) {
  return CREDIT_COSTS[type] * multiplier;
}

export async function chargeCredits(userId: string, amount: number, reason: string, jobId?: string) {
  if (amount <= 0) return;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("User not found", "NOT_FOUND");
  if (user.credits < amount) {
    throw new AppError("Insufficient credits", "INSUFFICIENT_CREDITS", { required: amount, available: user.credits });
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { credits: { decrement: amount } } }),
    prisma.creditTransaction.create({ data: { userId, amount: -amount, reason, jobId } }),
  ]);
}

export async function grantCredits(userId: string, amount: number, reason: string) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { credits: { increment: amount } } }),
    prisma.creditTransaction.create({ data: { userId, amount, reason } }),
  ]);
}
