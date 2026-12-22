import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createAccessTokenService } from "../../auth/access-token.js";
import { createLoginService } from "../../auth/login.js";
import { createRegistrationService } from "../../auth/registration.js";
import { createApp } from "../../app.js";
import {
  AccountStatus,
  Language,
  StudyActivityType,
  TopicProgressStatus
} from "../../generated/prisma/enums.js";
import type {
  DashboardData,
  LearningRepository,
  SubjectDetails,
  SubjectSummary,
  TopicProgressResult
} from "../learning/learning.repository.js";
import type {
  RegistrationRecord,
  RegisteredStudent,
  StudentWriter
} from "../../auth/registration.js";

const GRADE_7_SUBJECT_ID = "8e29b3a7-54e2-4277-a3a7-2b0539260840";
const GRADE_7_TOPIC_ID = "4f7f0379-2ef1-4f36-a860-a618f5de2488";

type TestAccount = RegistrationRecord &
  RegisteredStudent & { grade: number; preferredLanguage: Language };

function createTestSystem() {
  const accounts = new Map<string, TestAccount>();
  const usernames = new Map<string, string>();
  const activityDurations: number[] = [];
  let progress: TopicProgressResult | null = null;
  let nextStudent: DashboardData["student"] | null = null;

  const writer: StudentWriter & {
    findByUsername: (username: string) => Promise<{
      id: string;
      username: string;
      passwordHash: string;
      status: AccountStatus;
    } | null>;
  } = {
    async createStudent(record) {
      if (usernames.has(record.username)) {
        throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      }

      const id = randomUUID();
      const account: TestAccount = {
        ...record,
        id,
        username: record.username,
        grade: record.grade,
        preferredLanguage: record.preferredLanguage
      };
      accounts.set(id, account);
      usernames.set(record.username, id);
      nextStudent = {
        username: account.username,
        status: account.status,
        grade: account.grade,
        preferredLanguage: account.preferredLanguage
      };

      return { id, username: account.username, status: account.status };
    },
    async findByUsername(username) {
      const id = usernames.get(username);
      const account = id ? accounts.get(id) : undefined;
      return account
        ? {
            id: account.id,
            username: account.username,
            passwordHash: account.passwordHash,
            status: account.status
          }
        : null;
    }
  };

  const subject: SubjectSummary = {
    id: GRADE_7_SUBJECT_ID,
    code: "G7_ENGLISH",
    grade: 7,
    nameOm: "English",
    nameEn: "English",
    nameAm: "እንግሊዝኛ",
    isVerifiedOeb: true,
    unitCount: 3,
    topicCount: 3,
    completedTopics: 0
  };

  const subjectDetails: SubjectDetails = {
    id: GRADE_7_SUBJECT_ID,
    code: "G7_ENGLISH",
    grade: 7,
    nameOm: "English",
    nameEn: "English",
    nameAm: "እንግሊዝኛ",
    isVerifiedOeb: true,
    units: [
      {
        id: randomUUID(),
        unitNumber: 1,
        titleOm: null,
        titleEn: "Life in the Countryside",
        titleAm: null,
        sourceBookTitle: "English for Ethiopia Grade 7 Student Book (OEB)",
        topics: [
          {
            id: GRADE_7_TOPIC_ID,
            orderIndex: 1,
            titleOm: null,
            titleEn: "Talking about Daily Activities",
            titleAm: null,
            progress: null
          }
        ]
      }
    ]
  };

  const learningRepository: LearningRepository = {
    async getStudentGrade() {
      return nextStudent?.grade ?? null;
    },
    async listSubjects(_userId, grade) {
      return grade === 7 ? [subject] : [];
    },
    async getSubject(_userId, subjectId) {
      return subjectId === GRADE_7_SUBJECT_ID ? subjectDetails : null;
    },
    async recordTopicProgress(userId, topicId, status, durationMinutes) {
      if (topicId !== GRADE_7_TOPIC_ID) return null;

      progress = {
        id: randomUUID(),
        userId,
        topicId,
        status,
        lastVisitedAt: new Date(),
        completedAt:
          status === TopicProgressStatus.COMPLETED ? new Date() : null
      };
      activityDurations.push(durationMinutes);
      return progress;
    },
    async getDashboard() {
      if (!nextStudent) return null;

      return {
        student: nextStudent,
        dailyGoal: {
          targetMinutes: 30,
          completedMinutesToday: activityDurations.reduce(
            (total, duration) => total + duration,
            0
          )
        },
        continueLearning: progress
          ? {
              subjectId: subject.id,
              subjectNameOm: subject.nameOm,
              subjectNameEn: subject.nameEn,
              subjectNameAm: subject.nameAm,
              topicId: progress.topicId,
              topicTitleOm: null,
              topicTitleEn: "Talking about Daily Activities",
              topicTitleAm: null,
              status: progress.status
            }
          : null,
        subjects: [
          {
            ...subject,
            completedTopics:
              progress?.status === TopicProgressStatus.COMPLETED ? 1 : 0
          }
        ],
        recentActivities: activityDurations.map((durationMinutes) => ({
          id: randomUUID(),
          activityType:
            progress?.status === TopicProgressStatus.COMPLETED
              ? StudyActivityType.TOPIC_COMPLETED
              : StudyActivityType.TOPIC_STUDIED,
          durationMinutes,
          createdAt: new Date(),
          subject: {
            nameOm: subject.nameOm,
            nameEn: subject.nameEn,
            nameAm: subject.nameAm
          },
          topic: {
            titleOm: null,
            titleEn: "Talking about Daily Activities",
            titleAm: null
          }
        }))
      };
    }
  };

  const accessTokens = createAccessTokenService(
    "phase-two-tests-use-a-not-real-secret-32-bytes"
  );
  const app = createApp({
    registerStudent: createRegistrationService(writer),
    loginStudent: createLoginService(writer),
    accessTokens,
    getAccountStatus: async (userId) => accounts.get(userId)?.status ?? null,
    learningRepository,
    checkDatabase: async () => {}
  });

  return { app, accessTokens };
}

async function registerAndLogin(
  app: ReturnType<typeof createTestSystem>["app"],
  grade: number
) {
  const registration = await request(app)
    .post("/api/v1/auth/register")
    .send({
      username: `student_grade_${grade}`,
      password: "Password123",
      grade,
      preferredLanguage: "OM",
      ...(grade <= 6 ? { guardianEmail: "guardian@example.com" } : {})
    });

  expect(registration.status).toBe(201);
  const login = await request(app).post("/api/v1/auth/login").send({
    username: `student_grade_${grade}`,
    password: "Password123"
  });

  return { registration, login };
}

describe("Phase 2A dashboard and curriculum APIs", () => {
  it("protects dashboard and curriculum endpoints from missing or invalid tokens", async () => {
    const { app } = createTestSystem();

    const noToken = await request(app).get("/api/v1/dashboard");
    const invalidToken = await request(app)
      .get("/api/v1/curriculum/subjects")
      .set("Authorization", "Bearer invalid-token");

    expect(noToken.status).toBe(401);
    expect(noToken.body.error).toBe("AUTHENTICATION_REQUIRED");
    expect(invalidToken.status).toBe(401);
    expect(invalidToken.body.error).toBe("INVALID_ACCESS_TOKEN");
  });

  it("does not permit a consent-pending student to log in for full access", async () => {
    const { app, accessTokens } = createTestSystem();
    const { registration, login } = await registerAndLogin(app, 6);
    const pendingToken = accessTokens.issue(registration.body.user.id);
    const protectedDashboard = await request(app)
      .get("/api/v1/dashboard")
      .set("Authorization", `Bearer ${pendingToken}`);

    expect(registration.body.consentRequired).toBe(true);
    expect(login.status).toBe(403);
    expect(login.body.error).toBe("GUARDIAN_CONSENT_REQUIRED");
    expect(protectedDashboard.status).toBe(403);
    expect(protectedDashboard.body.error).toBe("GUARDIAN_CONSENT_REQUIRED");
  });

  it("returns the student's grade subjects and localized curriculum detail", async () => {
    const { app } = createTestSystem();
    const { registration, login } = await registerAndLogin(app, 7);
    expect(registration.body.accessToken).toEqual(expect.any(String));
    expect(login.status).toBe(200);
    const token = login.body.accessToken as string;

    const subjects = await request(app)
      .get("/api/v1/curriculum/subjects")
      .set("Authorization", `Bearer ${token}`);
    const detail = await request(app)
      .get(`/api/v1/curriculum/subjects/${GRADE_7_SUBJECT_ID}`)
      .set("Authorization", `Bearer ${token}`);

    expect(subjects.status).toBe(200);
    expect(subjects.body.grade).toBe(7);
    expect(subjects.body.subjects[0].code).toBe("G7_ENGLISH");
    expect(detail.status).toBe(200);
    expect(detail.body.subject.units[0].topics[0].titleEn).toBe(
      "Talking about Daily Activities"
    );
  });

  it("records topic progress and reflects activity in the dashboard", async () => {
    const { app } = createTestSystem();
    const { login } = await registerAndLogin(app, 7);
    const token = login.body.accessToken as string;

    const recorded = await request(app)
      .post(`/api/v1/curriculum/topics/${GRADE_7_TOPIC_ID}/progress`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "COMPLETED", durationMinutes: 15 });
    const dashboard = await request(app)
      .get("/api/v1/dashboard")
      .set("Authorization", `Bearer ${token}`);

    expect(recorded.status).toBe(200);
    expect(recorded.body.progress.status).toBe("COMPLETED");
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.dailyGoal.completedMinutesToday).toBe(15);
    expect(dashboard.body.continueLearning.topicId).toBe(GRADE_7_TOPIC_ID);
    expect(dashboard.body.subjects[0].completedTopics).toBe(1);
  });

  it("validates grade filters and progress duration", async () => {
    const { app } = createTestSystem();
    const { login } = await registerAndLogin(app, 7);
    const token = login.body.accessToken as string;

    const badGrade = await request(app)
      .get("/api/v1/curriculum/subjects?grade=13")
      .set("Authorization", `Bearer ${token}`);
    const badDuration = await request(app)
      .post(`/api/v1/curriculum/topics/${GRADE_7_TOPIC_ID}/progress`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "COMPLETED", durationMinutes: 121 });

    expect(badGrade.status).toBe(400);
    expect(badDuration.status).toBe(400);
  });
});
