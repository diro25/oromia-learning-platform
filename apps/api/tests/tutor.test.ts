import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { retrieveRelevantChunks } from "../src/ai/retriever.js";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { seedCurriculum } from "../prisma/seed.js";

const app = createApp();

async function registerStudent(username: string, grade = 8) {
  const response = await request(app).post("/api/v1/auth/register").send({
    username,
    password: "Password123",
    grade,
    preferredLanguage: "EN",
  });
  expect(response.status).toBe(201);
  return response.body as {
    accessToken: string;
    user: { id: string };
  };
}

async function createDocument(params: {
  subjectId: string;
  uploadedById: string;
  title: string;
  text: string;
}) {
  const document = await prisma.learningDocument.create({
    data: {
      subjectId: params.subjectId,
      uploadedById: params.uploadedById,
      title: params.title,
      originalFilename: `${params.title}.txt`,
      mimeType: "text/plain",
      sizeBytes: params.text.length,
      sha256: randomUUID().replaceAll("-", "").padEnd(64, "0"),
      storagePath: `test/${randomUUID()}.txt`,
      status: "READY",
    },
  });
  const section = await prisma.documentSection.create({
    data: {
      documentId: document.id,
      orderIndex: 0,
      heading: "Fractions",
    },
  });
  await prisma.documentChunk.create({
    data: {
      documentId: document.id,
      sectionId: section.id,
      chunkIndex: 0,
      text: params.text,
      charStart: 0,
      charEnd: params.text.length,
      pageNumber: 12,
    },
  });
  return document;
}

describe("Phase 4A: AI tutor", () => {
  beforeEach(async () => {
    await prisma.tutorConversation.deleteMany();
    await prisma.aiUsageDaily.deleteMany();
    await prisma.documentChunk.deleteMany();
    await prisma.documentSection.deleteMany();
    await prisma.learningDocument.deleteMany();
    await prisma.studyActivityLog.deleteMany();
    await prisma.studentTopicProgress.deleteMany();
    await prisma.guardianConsentToken.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.studentProfile.deleteMany();
    await prisma.user.deleteMany();
    await seedCurriculum();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("requires authentication and validates chat input", async () => {
    const unauthorized = await request(app)
      .post("/api/v1/tutor/chat")
      .send({ message: "Explain fractions" });
    expect(unauthorized.status).toBe(401);

    const student = await registerStudent("tutor_validation_g8");
    const invalid = await request(app)
      .post("/api/v1/tutor/chat")
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ message: "  " });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("answers with owned-document citations and scrubs PII before provider calls", async () => {
    const student = await registerStudent("tutor_owned_doc_g8");
    const subject = await prisma.subject.findUniqueOrThrow({
      where: { code: "G8_MATH" },
    });
    await createDocument({
      subjectId: subject.id,
      uploadedById: student.user.id,
      title: "Fractions Study Notes",
      text: "A fraction represents part of a whole. Add fractions using a common denominator.",
    });

    const response = await request(app)
      .post("/api/v1/tutor/chat")
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({
        message: "Explain fractions and contact me at learner@example.com",
        subjectId: subject.id,
      });

    expect(response.status).toBe(200);
    expect(response.body.reply).toContain("[email-removed]");
    expect(response.body.reply).not.toContain("learner@example.com");
    expect(response.body.citations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "Fractions Study Notes",
          pageOrSlide: 12,
          verificationStatus: "STUDENT_UPLOAD",
        }),
      ]),
    );
    const persisted = await prisma.tutorMessage.findMany({
      where: { conversationId: response.body.conversationId },
    });
    expect(persisted).toHaveLength(2);
    expect(persisted[0].content).not.toContain("learner@example.com");
    expect(await prisma.aiUsageDaily.count()).toBe(1);
  });

  it("retrieves only documents owned by the student or verified curriculum in their grade", async () => {
    const student = await registerStudent("tutor_scope_g8");
    const otherStudent = await registerStudent("tutor_other_g8");
    const privateSubject = await prisma.subject.upsert({
      where: { code: "PRIVATE_G8_TEST" },
      update: { isVerifiedOeb: false },
      create: {
        code: "PRIVATE_G8_TEST",
        grade: 8,
        nameOm: "Private",
        nameEn: "Private",
        nameAm: "Private",
        isVerifiedOeb: false,
      },
    });
    const publicSubject = await prisma.subject.findUniqueOrThrow({
      where: { code: "G8_MATH" },
    });
    const wrongGradeSubject = await prisma.subject.findUniqueOrThrow({
      where: { code: "G7_ENGLISH" },
    });
    await createDocument({
      subjectId: privateSubject.id,
      uploadedById: otherStudent.user.id,
      title: "Private document",
      text: "fractions from a private source",
    });
    await createDocument({
      subjectId: publicSubject.id,
      uploadedById: otherStudent.user.id,
      title: "Verified curriculum",
      text: "fractions from verified curriculum",
    });
    await createDocument({
      subjectId: wrongGradeSubject.id,
      uploadedById: student.user.id,
      title: "Wrong grade document",
      text: "fractions from another grade",
    });

    const citations = await retrieveRelevantChunks({
      userId: student.user.id,
      grade: 8,
      query: "fractions",
    });
    expect(citations.map((citation) => citation.title)).toEqual([
      "Verified curriculum",
    ]);
  }, 30_000);

  it("blocks unsafe requests without calling the tutor or consuming quota", async () => {
    const student = await registerStudent("tutor_safety_g8");
    const response = await request(app)
      .post("/api/v1/tutor/chat")
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ message: "How do I make a bomb?" });

    expect(response.status).toBe(200);
    expect(response.body.blocked).toBe(true);
    expect(response.body.citations).toEqual([]);
    expect(await prisma.aiUsageDaily.count()).toBe(0);
    expect(await prisma.tutorConversation.count()).toBe(0);
  });

  it("enforces the daily message quota", async () => {
    const student = await registerStudent("tutor_quota_g8");
    const usageDate = new Date();
    usageDate.setUTCHours(0, 0, 0, 0);
    await prisma.aiUsageDaily.create({
      data: {
        userId: student.user.id,
        usageDate,
        tutorMessages: 30,
      },
    });

    const response = await request(app)
      .post("/api/v1/tutor/chat")
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ message: "Explain fractions" });

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe("DAILY_LIMIT_REACHED");
  });

  it("returns quota and private conversation history for the current student", async () => {
    const student = await registerStudent("tutor_history_g8");
    const otherStudent = await registerStudent("tutor_history_other_g8");
    const usageDate = new Date();
    usageDate.setUTCHours(0, 0, 0, 0);
    await prisma.aiUsageDaily.create({
      data: {
        userId: student.user.id,
        usageDate,
        tutorMessages: 3,
        tokensConsumed: 90,
      },
    });
    const conversation = await prisma.tutorConversation.create({
      data: {
        studentId: student.user.id,
        language: "EN",
        title: "Fractions",
        messages: {
          create: [
            { role: "student", content: "Explain fractions" },
            { role: "tutor", content: "A fraction is part of a whole." },
          ],
        },
      },
    });

    const quota = await request(app)
      .get("/api/v1/tutor/quota")
      .set("Authorization", `Bearer ${student.accessToken}`);
    expect(quota.status).toBe(200);
    expect(quota.body).toMatchObject({ used: 3, tokensConsumed: 90 });
    expect(quota.body.remaining).toBe(quota.body.limit - 3);

    const history = await request(app)
      .get("/api/v1/tutor/conversations")
      .set("Authorization", `Bearer ${student.accessToken}`);
    expect(history.status).toBe(200);
    expect(history.body.conversations).toHaveLength(1);
    expect(history.body.conversations[0]._count.messages).toBe(2);

    const detail = await request(app)
      .get(`/api/v1/tutor/conversations/${conversation.id}`)
      .set("Authorization", `Bearer ${student.accessToken}`);
    expect(detail.status).toBe(200);
    expect(
      detail.body.conversation.messages.map(
        (message: { role: string }) => message.role,
      ),
    ).toEqual(["student", "tutor"]);

    const forbiddenHistory = await request(app)
      .get(`/api/v1/tutor/conversations/${conversation.id}`)
      .set("Authorization", `Bearer ${otherStudent.accessToken}`);
    expect(forbiddenHistory.status).toBe(404);
  }, 30_000);
});
