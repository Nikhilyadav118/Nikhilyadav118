import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./prisma";
import { AppError } from "./errors";

function secret() {
  return new TextEncoder().encode(process.env.QR_SECRET || process.env.AUTH_SECRET || "dev");
}

export async function issueQrToken(input: {
  kind: "resident" | "vehicle" | "visitor";
  id: string;
  hostelId: string;
}) {
  const ttl = Number(process.env.QR_TTL_SECONDS || 60);
  const jti = crypto.randomUUID();
  const token = await new SignJWT({
    kind: input.kind,
    sub: input.id,
    hid: input.hostelId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secret());

  await prisma.qrNonce.create({
    data: { jti, expiresAt: new Date(Date.now() + ttl * 1000) },
  });
  return { token, expiresIn: ttl };
}

export async function verifyQrToken(token: string, opts?: { consume?: boolean }) {
  try {
    const { payload } = await jwtVerify(token, secret());
    const jti = String(payload.jti || "");
    const nonce = await prisma.qrNonce.findUnique({ where: { jti } });
    if (!nonce) throw new AppError("This QR code is not recognised.", 401);
    if (nonce.usedAt && opts?.consume !== false) {
      throw new AppError("This QR code was already used. Refresh and try again.", 409);
    }
    if (nonce.expiresAt < new Date()) {
      throw new AppError("This QR code expired. Ask the resident to refresh it.", 401);
    }
    if (opts?.consume !== false) {
      await prisma.qrNonce.update({ where: { jti }, data: { usedAt: new Date() } });
    }
    return {
      kind: payload.kind as "resident" | "vehicle" | "visitor",
      id: String(payload.sub),
      hostelId: String(payload.hid),
      jti,
    };
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError("Invalid or expired QR code.", 401);
  }
}
