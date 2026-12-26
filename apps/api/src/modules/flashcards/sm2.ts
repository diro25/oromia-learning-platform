export function scheduleReview(current: { easeFactor: number; intervalDays: number; repetitions: number }, quality: number, now = new Date()) {
  const q = Math.max(0, Math.min(5, Math.trunc(quality)));
  const easeFactor = Math.max(1.3, current.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  const repetitions = q < 3 ? 0 : current.repetitions + 1;
  const intervalDays = q < 3 ? 1 : repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.max(1, Math.round(current.intervalDays * easeFactor));
  const nextReviewAt = new Date(now);
  nextReviewAt.setDate(nextReviewAt.getDate() + intervalDays);
  return { easeFactor, intervalDays, repetitions, nextReviewAt, lastReviewedAt: now };
}
