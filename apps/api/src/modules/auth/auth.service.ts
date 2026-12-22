import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/db.js";
import { env } from "../../config/env.js";
import { AccountStatus } from "../../generated/prisma/client.js";
import { AppError } from "../../middleware/errorHandler.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

const REFRESH_TTL_DAYS = 7;

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function issueAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: "15m",
  });
}

async function createRefreshToken(
  userId: string,
  familyId: string = crypto.randomUUID(),
) {
  const rawToken = crypto.randomBytes(48).toString("hex");
  const expiresAt = new Date(
    Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  const record = await prisma.refreshToken.create({
    data: {
      userId,
      familyId,
      tokenHash: hashToken(rawToken),
      expiresAt,
    },
  });

  return { rawToken, record };
}

export async function registerStudent(input: RegisterInput) {
  const normalizedUsername = input.username.toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { username: normalizedUsername },
  });
  if (existing) {
    throw new AppError(409, "USERNAME_TAKEN", "This username is already taken");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const requiresConsent = input.grade <= 6;
  const rawConsentToken = requiresConsent
    ? crypto.randomBytes(32).toString("hex")
    : null;

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username: normalizedUsername,
        passwordHash,
        status: requiresConsent
          ? AccountStatus.PENDING_GUARDIAN_CONSENT
          : AccountStatus.ACTIVE,
        studentProfile: {
          create: {
            grade: input.grade,
            preferredLanguage: input.preferredLanguage,
            guardianEmail: input.guardianEmail || null,
          },
        },
      },
      include: { studentProfile: true },
    });

    if (rawConsentToken && input.guardianEmail) {
      await tx.guardianConsentToken.create({
        data: {
          userId: created.id,
          guardianEmail: input.guardianEmail,
          tokenHash: hashToken(rawConsentToken),
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        },
      });
    }

    return created;
  });

  const accessToken = issueAccessToken(user.id);
  const { rawToken: refreshToken } = await createRefreshToken(user.id);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      username: user.username,
      status: user.status,
      profile: user.studentProfile,
    },
    ...(env.NODE_ENV !== "production" && rawConsentToken
      ? { devConsentToken: rawConsentToken }
      : {}),
  };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { username: input.username.toLowerCase() },
    include: { studentProfile: true },
  });

  if (!user || user.status === AccountStatus.SUSPENDED) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid username or password",
    );
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid username or password",
    );
  }

  const accessToken = issueAccessToken(user.id);
  const { rawToken: refreshToken } = await createRefreshToken(user.id);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      username: user.username,
      status: user.status,
      profile: user.studentProfile,
    },
  };
}

export async function refreshSession(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) {
    throw new AppError(401, "MISSING_REFRESH_TOKEN", "Refresh token missing");
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { include: { studentProfile: true } } },
  });

  if (!stored) {
    throw new AppError(
      401,
      "INVALID_REFRESH_TOKEN",
      "Session expired. Please sign in again.",
    );
  }

  // Reuse detection: if an already-revoked token is presented again, revoke its entire family
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(
      401,
      "REFRESH_REUSE_DETECTED",
      "Session invalidated for security.",
    );
  }

  if (
    stored.expiresAt < new Date() ||
    stored.user.status === AccountStatus.SUSPENDED
  ) {
    throw new AppError(
      401,
      "INVALID_REFRESH_TOKEN",
      "Session expired. Please sign in again.",
    );
  }

  const { rawToken: newRefreshToken, record: nextRecord } =
    await createRefreshToken(stored.user.id, stored.familyId);

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date(), replacedByTokenId: nextRecord.id },
  });

  const accessToken = issueAccessToken(stored.user.id);

  return {
    accessToken,
    refreshToken: newRefreshToken,
    user: {
      id: stored.user.id,
      username: stored.user.username,
      status: stored.user.status,
      profile: stored.user.studentProfile,
    },
  };
}

export async function logoutSession(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawRefreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function verifyGuardianConsent(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.guardianConsentToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.consumedAt || record.expiresAt < new Date()) {
    throw new AppError(
      400,
      "INVALID_CONSENT_TOKEN",
      "Consent token is invalid or expired",
    );
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.guardianConsentToken.update({
      where: { id: record.id },
      data: { consumedAt: now },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { status: AccountStatus.ACTIVE },
    }),
    prisma.studentProfile.update({
      where: { userId: record.userId },
      data: { guardianConsentVerifiedAt: now },
    }),
  ]);

  return { verified: true };
}
