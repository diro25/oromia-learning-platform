import type { Prisma } from "../../generated/prisma/client.js";

export type MasteryLevel = "NOT_STARTED" | "DEVELOPING" | "APPROACHING" | "PROFICIENT" | "MASTERED";

export function calculateMastery(previousEwma: number, attemptsCount: number, scorePct: number) {
  const accuracy = Math.max(0, Math.min(1, scorePct / 100));
  const ewma = attemptsCount === 0 ? accuracy : 0.35 * accuracy + 0.65 * previousEwma;
  // Multiple attempts are needed before a single strong quiz can imply mastery.
  const confidence = Math.min(1, (attemptsCount + 1) / 5);
  const masteryScore = Math.round(ewma * confidence * 100);
  const level: MasteryLevel = attemptsCount === 0 ? "DEVELOPING"
    : masteryScore >= 90 ? "MASTERED"
      : masteryScore >= 75 ? "PROFICIENT"
        : masteryScore >= 50 ? "APPROACHING" : "DEVELOPING";
  return { accuracyEwma: ewma, masteryScore, level };
}

export async function recordQuizMastery(
  tx: Prisma.TransactionClient,
  input: { userId: string; subjectId: string; topicId?: string | null; scorePct: number },
) {
  const now = new Date();
  const subject = await tx.subjectMastery.findUnique({
    where: { studentId_subjectId: { studentId: input.userId, subjectId: input.subjectId } },
  });
  const next = calculateMastery(subject?.accuracyEwma ?? 0, subject?.attemptsCount ?? 0, input.scorePct);
  await tx.subjectMastery.upsert({
    where: { studentId_subjectId: { studentId: input.userId, subjectId: input.subjectId } },
    create: { studentId: input.userId, subjectId: input.subjectId, attemptsCount: 1, ...next, lastPracticedAt: now },
    update: { attemptsCount: { increment: 1 }, ...next, lastPracticedAt: now },
  });
  if (input.topicId) {
    const topic = await tx.topicMastery.findUnique({
      where: { studentId_topicId: { studentId: input.userId, topicId: input.topicId } },
    });
    const topicNext = calculateMastery(topic?.accuracyEwma ?? 0, topic?.attemptsCount ?? 0, input.scorePct);
    await tx.topicMastery.upsert({
      where: { studentId_topicId: { studentId: input.userId, topicId: input.topicId } },
      create: { studentId: input.userId, topicId: input.topicId, attemptsCount: 1, ...topicNext, lastPracticedAt: now },
      update: { attemptsCount: { increment: 1 }, ...topicNext, lastPracticedAt: now },
    });
  }
}
