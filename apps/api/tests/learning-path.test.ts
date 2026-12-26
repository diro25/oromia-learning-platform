import { describe, expect, it } from "vitest";
import { calculateMastery } from "../src/modules/learning-path/mastery.js";
import { scheduleReview } from "../src/modules/flashcards/sm2.js";

describe("Phase 6A learning algorithms", () => {
  it("limits mastery after one quiz and increases confidence across attempts", () => {
    const first = calculateMastery(0, 0, 100);
    expect(first.masteryScore).toBe(20);
    expect(first.level).toBe("DEVELOPING");
    const repeated = calculateMastery(first.accuracyEwma, 4, 100);
    expect(repeated.masteryScore).toBe(100);
    expect(repeated.level).toBe("MASTERED");
  });

  it("uses standard SM-2 intervals for successful reviews", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const first = scheduleReview({ easeFactor: 2.5, intervalDays: 0, repetitions: 0 }, 4, start);
    expect(first.intervalDays).toBe(1);
    expect(first.nextReviewAt.toISOString()).toBe("2026-01-02T00:00:00.000Z");
    const second = scheduleReview(first, 5, start);
    expect(second.intervalDays).toBe(6);
    const failed = scheduleReview(second, 2, start);
    expect(failed.repetitions).toBe(0);
    expect(failed.intervalDays).toBe(1);
  });
});
