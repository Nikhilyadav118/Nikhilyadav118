import { prisma } from "@/lib/database/prisma";
import { AppError } from "@/lib/errors";

export const UNLIMITED_CREDITS = process.env.UNLIMITED_CREDITS !== "false";

export const CREDIT_COSTS = {
  STORY_GENERATION: 0,
  SCREENPLAY_GENERATION: 0,
  CHARACTER_GENERATION: 0,
  LOCATION_GENERATION: 0,
  SCENE_GENERATION: 0,
  SHOT_GENERATION: 0,
  IMAGE_GENERATION: 0,
  VIDEO_GENERATION: 0,
  VOICE_GENERATION: 0,
  LIP_SYNC: 0,
  MUSIC_GENERATION: 0,
  SFX_GENERATION: 0,
  TIMELINE_ASSEMBLY: 0,
  RENDER: 0,
  UPSCALING: 0,
  PIPELINE: 0,
} as const;

export async function estimateCost(_type: keyof typeof CREDIT_COSTS, _multiplier = 1) {
  return 0;
}

export async function chargeCredits(userId: string, amount: number, reason: string, jobId?: string) {
  if (UNLIMITED_CREDITS || amount <= 0) {
    await prisma.creditTransaction.create({
      data: { userId, amount: 0, reason: `${reason} (unlimited)`, jobId },
    });
    return;
  }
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
