import { createHash, randomBytes, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { Role, UserStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { AppError, UnauthorizedError } from "./errors";
import { sendMail } from "./email";

const COOKIE = () => process.env.SESSION_COOKIE_NAME || "rentify_session";

export type AuthUser = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  organizationId: string | null;
  hostelId: string | null;
  image: string | null;
  hostelIds: string[];
};

export type SessionContext = {
  user: AuthUser;
  sessionId: string;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

async function cookieOptions(remember: boolean) {
  const hours = Number(process.env.SESSION_TTL_HOURS || 12);
  const days = Number(process.env.SESSION_REMEMBER_DAYS || 30);
  const maxAge = remember ? days * 86400 : hours * 3600;
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function createSession(userId: string, remember: boolean) {
  const token = randomBytes(32).toString("hex");
  const hours = Number(process.env.SESSION_TTL_HOURS || 12);
  const days = Number(process.env.SESSION_REMEMBER_DAYS || 30);
  const expiresAt = new Date(Date.now() + (remember ? days : hours / 24) * 86400 * 1000);
  const hdrs = await headers();
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      remember,
      ip: hdrs.get("x-forwarded-for")?.split(",")[0] ?? null,
      userAgent: hdrs.get("user-agent"),
    },
  });
  const jar = await cookies();
  jar.set(COOKIE(), token, await cookieOptions(remember));
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  return token;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE())?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  jar.delete(COOKIE());
}

export async function getSession(): Promise<SessionContext | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE())?.value;
  if (!token) return null;
  const row = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: { include: { propertyAccess: true, resident: true } },
    },
  });
  if (!row || row.expiresAt < new Date()) {
    if (row) await prisma.session.delete({ where: { id: row.id } }).catch(() => undefined);
    return null;
  }
  const u = row.user;
  if (u.status !== UserStatus.ACTIVE || u.deletedAt) return null;
  const hostelIds = [
    ...new Set(
      [u.hostelId, ...u.propertyAccess.map((p) => p.hostelId)].filter(Boolean) as string[],
    ),
  ];
  return {
    sessionId: row.id,
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      organizationId: u.organizationId,
      hostelId: u.hostelId ?? hostelIds[0] ?? null,
      image: u.image,
      hostelIds,
    },
  };
}

export async function requireSession() {
  const s = await getSession();
  if (!s) throw new UnauthorizedError();
  return s;
}

export function assertHostelAccess(user: AuthUser, hostelId: string) {
  if (user.role === Role.SUPER_ADMIN) return;
  if (user.role === Role.OWNER && user.organizationId) return;
  if (!user.hostelIds.includes(hostelId) && user.hostelId !== hostelId) {
    throw new AppError("You cannot access this property.", 403);
  }
}

export async function loginWithPassword(identifier: string, password: string, remember: boolean) {
  const id = identifier.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: id }, { phone: identifier.trim() }],
      deletedAt: null,
    },
  });
  if (!user?.passwordHash) {
    throw new AppError("Incorrect email/phone or password.", 401);
  }
  if (user.status !== UserStatus.ACTIVE) {
    throw new AppError("This account is not active. Contact your warden.", 403);
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) throw new AppError("Incorrect email/phone or password.", 401);
  await createSession(user.id, remember);
  return user;
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) return; // do not leak
  const token = randomBytes(32).toString("hex");
  await prisma.passwordReset.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const url = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
  await sendMail({
    to: user.email || "",
    subject: "Reset your Rentify PG password",
    text: `Reset your password: ${url}\nThis link expires in 1 hour.`,
  });
}

export async function resetPassword(token: string, password: string) {
  const row = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.consumedAt || row.expiresAt < new Date()) {
    throw new AppError("This reset link is invalid or expired.");
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: row.userId },
      data: { passwordHash: await hashPassword(password) },
    }),
    prisma.passwordReset.update({ where: { id: row.id }, data: { consumedAt: new Date() } }),
    prisma.session.deleteMany({ where: { userId: row.userId } }),
  ]);
}

export async function requestEmailVerification(userId: string, email: string) {
  const token = randomBytes(32).toString("hex");
  await prisma.emailVerification.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    },
  });
  const url = `${process.env.APP_URL || "http://localhost:3000"}/verify-email?token=${token}`;
  await sendMail({
    to: email,
    subject: "Verify your Rentify PG email",
    text: `Confirm your email: ${url}`,
  });
}

export async function verifyEmail(token: string) {
  const row = await prisma.emailVerification.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.consumedAt || row.expiresAt < new Date()) {
    throw new AppError("This verification link is invalid or expired.");
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { emailVerified: new Date() } }),
    prisma.emailVerification.update({ where: { id: row.id }, data: { consumedAt: new Date() } }),
  ]);
}

export async function requestOtp(identifier: string) {
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier.toLowerCase() }, { phone: identifier }] },
  });
  if (!user) return;
  const code = String(randomInt(100000, 999999));
  await prisma.otpChallenge.create({
    data: {
      userId: user.id,
      email: user.email,
      phone: user.phone,
      purpose: "login",
      codeHash: hashToken(code),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  await sendMail({
    to: user.email || "",
    subject: "Your Rentify PG login code",
    text: `Your one-time code is ${code}. It expires in 10 minutes.`,
  });
  if (process.env.NODE_ENV !== "production") {
    console.info(`[otp] ${identifier} => ${code}`);
  }
}

export async function verifyOtp(identifier: string, code: string, remember: boolean) {
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier.toLowerCase() }, { phone: identifier }] },
  });
  if (!user) throw new AppError("Incorrect code.", 401);
  const challenge = await prisma.otpChallenge.findFirst({
    where: { userId: user.id, purpose: "login", consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge || challenge.expiresAt < new Date()) {
    throw new AppError("This code expired. Request a new one.");
  }
  if (challenge.attempts >= 5) throw new AppError("Too many attempts. Request a new code.");
  if (challenge.codeHash !== hashToken(code.trim())) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError("Incorrect code.", 401);
  }
  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });
  await createSession(user.id, remember);
  return user;
}
