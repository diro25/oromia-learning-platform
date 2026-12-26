import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedCurriculum } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/db.js";

const app = createApp();

describe("Phase 7A: Analytics & Study Planner", () => {
  beforeEach(async () => {
    await prisma.studyTask.deleteMany();
    await prisma.quizAttempt.deleteMany();
    await prisma.quiz.deleteMany();
    await prisma.question.deleteMany();
    await prisma.studyActivityLog.deleteMany();
    await prisma.user.deleteMany();
    await seedCurriculum();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("creates, completes, and isolates study tasks while tracking analytics", async () => {
    const regA = await request(app).post("/api/v1/auth/register").send({
      username: "chaltu_g8",
      password: "Password123",
      grade: 8,
      preferredLanguage: "OM",
    });
    const regB = await request(app).post("/api/v1/auth/register").send({
      username: "bekele_g8",
      password: "Password123",
      grade: 8,
      preferredLanguage: "OM",
    });

    const tokenA = regA.body.accessToken as string;
    const math = await prisma.subject.findUnique({ where: { code: "G8_MATH" } });

    const createTask = await request(app)
      .post("/api/v1/planner/tasks")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        title: "Solve Grade 8 fractions",
        subjectId: math!.id,
        taskType: "quiz",
        scheduledFor: new Date().toISOString(),
        durationMin: 25,
      });
    expect(createTask.status).toBe(201);
    const taskId = createTask.body.task.id as string;

    // Another student cannot update this task
    const cross = await request(app)
      .patch(`/api/v1/planner/tasks/${taskId}`)
      .set("Authorization", `Bearer ${regB.body.accessToken}`)
      .send({ isCompleted: true });
    expect(cross.status).toBe(404);

    // Complete task and verify analytics picks up study time
    const complete = await request(app)
      .patch(`/api/v1/planner/tasks/${taskId}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ isCompleted: true });
    expect(complete.status).toBe(200);
    expect(complete.body.task.isCompleted).toBe(true);

    const summary = await request(app)
      .get("/api/v1/analytics/summary")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(summary.status).toBe(200);
    expect(summary.body.studyTimeMinutes).toBe(25);
    expect(summary.body.daysStudied).toBe(1);
  });
});
