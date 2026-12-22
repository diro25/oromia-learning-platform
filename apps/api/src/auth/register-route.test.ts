import bcrypt from "bcryptjs";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import {
  createRegistrationService,
  type RegisteredStudent,
  type RegistrationRecord,
  type StudentWriter
} from "./registration.js";

function createTestApp() {
  const records: RegistrationRecord[] = [];
  const writer: StudentWriter = {
    async createStudent(record) {
      records.push(record);
      return {
        id: "student-id",
        username: record.username,
        status: record.status
      };
    }
  };

  const app = createApp({
    registerStudent: createRegistrationService(writer),
    checkDatabase: async () => {}
  });

  return { app, records };
}

describe("POST /api/auth/register", () => {
  it("creates a grade 1–6 account pending guardian consent without returning its password hash", async () => {
    const { app, records } = createTestApp();

    const response = await request(app).post("/api/auth/register").send({
      username: "  Learner_1 ",
      password: "safe-pass-123",
      grade: 4,
      guardianEmail: " guardian@example.com "
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: {
        id: "student-id",
        username: "learner_1",
        status: "PENDING_GUARDIAN_CONSENT"
      },
      consentRequired: true
    });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      username: "learner_1",
      status: "PENDING_GUARDIAN_CONSENT",
      grade: 4,
      preferredLanguage: "OM",
      guardianEmail: "guardian@example.com"
    });
    expect(records[0].passwordHash).not.toBe("safe-pass-123");
    expect(await bcrypt.compare("safe-pass-123", records[0].passwordHash)).toBe(
      true
    );
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  it("rejects Grades 1–6 when guardian email is missing", async () => {
    const { app, records } = createTestApp();

    const response = await request(app).post("/api/auth/register").send({
      username: "learner",
      password: "safe-pass-123",
      grade: 6
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("INVALID_REGISTRATION");
    expect(records).toHaveLength(0);
  });

  it("allows Grades 7–8 without guardian email and activates the account", async () => {
    const { app, records } = createTestApp();

    const response = await request(app).post("/api/auth/register").send({
      username: "older_student",
      password: "safe-pass-123",
      grade: 7,
      preferredLanguage: "en"
    });

    expect(response.status).toBe(201);
    expect(response.body.consentRequired).toBe(false);
    expect(records[0]).toMatchObject({
      status: "ACTIVE",
      preferredLanguage: "EN",
      guardianEmail: null
    });
  });

  it("rejects malformed registration data without writing a student", async () => {
    const { app, records } = createTestApp();

    const response = await request(app).post("/api/auth/register").send({
      username: "a",
      password: "short",
      grade: 9,
      guardianEmail: "not-an-email"
    });

    expect(response.status).toBe(400);
    expect(records).toHaveLength(0);
  });

  it("returns conflict when a username is already taken", async () => {
    const writer: StudentWriter = {
      async createStudent(_record): Promise<RegisteredStudent> {
        throw Object.assign(new Error("unique constraint"), { code: "P2002" });
      }
    };
    const app = createApp({
      registerStudent: createRegistrationService(writer),
      checkDatabase: async () => {}
    });

    const response = await request(app).post("/api/auth/register").send({
      username: "learner",
      password: "safe-pass-123",
      grade: 8
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: "USERNAME_UNAVAILABLE" });
  });

  it("returns a generic error when registration fails unexpectedly", async () => {
    const app = createApp({
      registerStudent: vi.fn().mockRejectedValue(new Error("database details")),
      checkDatabase: async () => {}
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const response = await request(app).post("/api/auth/register").send({
        username: "learner",
        password: "safe-pass-123",
        grade: 8
      });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: "INTERNAL_SERVER_ERROR" });
      expect(JSON.stringify(response.body)).not.toContain("database details");
    } finally {
      consoleError.mockRestore();
    }
  });
});
