import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedCurriculum } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { LearningDocumentStatus } from "../src/generated/prisma/client.js";

const app = createApp();

describe("Phase 5A: Assessment Engine & Grading", () => {
  beforeEach(async () => {
    await prisma.quizAttempt.deleteMany();
    await prisma.quiz.deleteMany();
    await prisma.question.deleteMany();
    await prisma.studyActivityLog.deleteMany();
    await prisma.documentChunk.deleteMany();
    await prisma.learningDocument.deleteMany();
    await prisma.user.deleteMany();
    await seedCurriculum();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("generates a quiz without leaking answers, grades it, and blocks other students", async () => {
    const [studentA, studentB] = await Promise.all([
      request(app).post("/api/v1/auth/register").send({ username: "abdi_g7", password: "Password123", grade: 7, preferredLanguage: "OM" }),
      request(app).post("/api/v1/auth/register").send({ username: "sara_g7", password: "Password123", grade: 7, preferredLanguage: "OM" }),
    ]);
    const math = await prisma.subject.findUnique({ where: { code: "G7_MATH" } });
    expect(math).not.toBeNull();

    const generated = await request(app).post("/api/v1/quizzes/generate")
      .set("Authorization", `Bearer ${studentA.body.accessToken}`)
      .send({ subjectId: math!.id, quizType: "PRACTICE", questionCount: 3 });
    expect(generated.status).toBe(201);
    const quizId = generated.body.quiz.id as string;

    const crossStudent = await request(app).get(`/api/v1/quizzes/${quizId}`)
      .set("Authorization", `Bearer ${studentB.body.accessToken}`);
    expect(crossStudent.status).toBe(404);

    const fetched = await request(app).get(`/api/v1/quizzes/${quizId}`)
      .set("Authorization", `Bearer ${studentA.body.accessToken}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.questions).toHaveLength(3);
    expect(fetched.body.questions[0].correctAnswer).toBeUndefined();
    const answers = fetched.body.questions.map((question: { id: string; type: string }) => ({
      questionId: question.id,
      answer: question.type === "MCQ" ? "b" : question.type === "TRUE_FALSE" ? true : "6",
    }));
    const submitted = await request(app).post(`/api/v1/quizzes/${quizId}/submit`)
      .set("Authorization", `Bearer ${studentA.body.accessToken}`)
      .send({ answers });
    expect(submitted.status).toBe(200);
    expect(submitted.body.attempt.scorePct).toBe(100);
    expect(submitted.body.results[0].explanation).toBeDefined();
    const mastery = await prisma.subjectMastery.findUnique({
      where: { studentId_subjectId: { studentId: studentA.body.user.id, subjectId: math!.id } },
    });
    expect(mastery?.attemptsCount).toBe(1);
    expect(mastery?.masteryScore).toBe(20);
    expect(mastery?.level).toBe("DEVELOPING");

    const dashboard = await request(app).get("/api/v1/dashboard")
      .set("Authorization", `Bearer ${studentA.body.accessToken}`);
    expect(dashboard.body.dailyGoal.completedMinutesToday).toBeGreaterThanOrEqual(5);
  }, 20_000);

  it("generates document-grounded fill-in-the-blank questions from a ready upload", async () => {
    const registration = await request(app).post("/api/v1/auth/register").send({
      username: "lensa_g8", password: "Password123", grade: 8, preferredLanguage: "OM",
    });
    const science = await prisma.subject.findUnique({ where: { code: "G8_GENERAL_SCIENCE" } });
    const document = await prisma.learningDocument.create({
      data: {
        subjectId: science!.id,
        uploadedById: registration.body.user.id,
        title: "Grade 8 Biology Notes",
        originalFilename: "bio.pdf",
        mimeType: "application/pdf",
        sizeBytes: 500,
        sha256: "b".repeat(64),
        storagePath: "test/bio.pdf",
        status: LearningDocumentStatus.READY,
        chunks: {
          create: {
            chunkIndex: 0,
            pageNumber: 4,
            text: "Mitochondria produce chemical energy inside eukaryotic cells during respiration.",
            charStart: 0,
            charEnd: 79,
          },
        },
      },
    });
    const generated = await request(app).post("/api/v1/quizzes/generate")
      .set("Authorization", `Bearer ${registration.body.accessToken}`)
      .send({ subjectId: science!.id, documentId: document.id, questionCount: 1 });
    expect(generated.status).toBe(201);
    const quiz = await request(app).get(`/api/v1/quizzes/${generated.body.quiz.id}`)
      .set("Authorization", `Bearer ${registration.body.accessToken}`);
    expect(quiz.body.questions[0].verificationStatus).toBe("DOCUMENT_GROUNDED");
  });
});
