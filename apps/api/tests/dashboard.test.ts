import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seedCurriculum } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/db.js";

const app = createApp();

describe("Phase 2A: Grade 7-8 Curriculum & Dashboard", () => {
  beforeEach(async () => {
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

  it("returns verified Grade 7 OEB subjects and tracks topic progress", async () => {
    const registration = await request(app).post("/api/v1/auth/register").send({
      username: "boonaa_g7",
      password: "Password123",
      grade: 7,
      preferredLanguage: "OM",
    });

    expect(registration.status).toBe(201);
    const token = registration.body.accessToken as string;

    const firstDashboard = await request(app)
      .get("/api/v1/dashboard")
      .set("Authorization", `Bearer ${token}`);

    expect(firstDashboard.status).toBe(200);
    expect(firstDashboard.body.subjects).toHaveLength(11);
    expect(firstDashboard.body.subjects[0].grade).toBe(7);

    const grade7English = firstDashboard.body.subjects.find(
      (subject: { code: string }) => subject.code === "G7_ENGLISH",
    );

    const subjectDetail = await request(app)
      .get(`/api/v1/curriculum/subjects/${grade7English.id}`)
      .set("Authorization", `Bearer ${token}`);

    expect(subjectDetail.status).toBe(200);
    const firstTopicId = subjectDetail.body.subject.units[0].topics[0].id;

    const progress = await request(app)
      .post(`/api/v1/curriculum/topics/${firstTopicId}/progress`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "COMPLETED", durationMinutes: 15 });

    expect(progress.status).toBe(200);

    const secondDashboard = await request(app)
      .get("/api/v1/dashboard")
      .set("Authorization", `Bearer ${token}`);

    expect(secondDashboard.status).toBe(200);
    expect(secondDashboard.body.dailyGoal.completedMinutesToday).toBe(15);
    expect(secondDashboard.body.continueLearning.topicId).toBe(firstTopicId);
  });
});
