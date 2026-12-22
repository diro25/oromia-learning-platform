import { Router } from "express";
import { z } from "zod";
import {
  UsernameTakenError,
  type RegistrationInput,
  type RegisteredStudent
} from "./registration.js";
import {
  ConsentRequiredError,
  InvalidCredentialsError,
  type LoginInput
} from "./login.js";

const registrationSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(32)
      .regex(/^[a-z0-9_]+$/),
    password: z
      .string()
      .min(8)
      .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
        message: "Password must be 72 bytes or fewer."
      }),
    grade: z.number().int().min(1).max(8),
    preferredLanguage: z.preprocess(
      (value) =>
        typeof value === "string" ? value.toLowerCase() : value,
      z.enum(["om", "en", "am"]).default("om")
    ),
    guardianEmail: z.string().trim().email().max(254).optional()
  })
  .strict()
  .superRefine((registration, context) => {
    if (registration.grade <= 6 && !registration.guardianEmail) {
      context.addIssue({
        code: "custom",
        path: ["guardianEmail"],
        message: "Guardian email is required for Grades 1–6."
      });
    }
  });

export type RegistrationHandler = (
  input: RegistrationInput
) => Promise<RegisteredStudent>;

export type LoginHandler = (
  input: LoginInput
) => Promise<{ id: string; username: string }>;

const loginSchema = z
  .object({
    username: z.string().trim().toLowerCase().min(3).max(32),
    password: z
      .string()
      .min(1)
      .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
        message: "Password must be 72 bytes or fewer."
      })
  })
  .strict();

export function createAuthRouter(
  registerStudent: RegistrationHandler,
  loginStudent: LoginHandler,
  issueAccessToken: (userId: string) => string
) {
  const router = Router();

  router.post("/login", async (request, response, next) => {
    const parsed = loginSchema.safeParse(request.body);

    if (!parsed.success) {
      response.status(400).json({
        error: "INVALID_LOGIN",
        details: parsed.error.issues.map(({ path, message }) => ({
          field: path.join("."),
          message
        }))
      });
      return;
    }

    try {
      const student = await loginStudent(parsed.data);
      response.json({
        accessToken: issueAccessToken(student.id),
        tokenType: "Bearer",
        expiresIn: 900,
        user: student
      });
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        response.status(401).json({ error: "INVALID_CREDENTIALS" });
        return;
      }

      if (error instanceof ConsentRequiredError) {
        response.status(403).json({ error: "GUARDIAN_CONSENT_REQUIRED" });
        return;
      }

      next(error);
    }
  });

  router.post("/register", async (request, response, next) => {
    const parsed = registrationSchema.safeParse(request.body);

    if (!parsed.success) {
      response.status(400).json({
        error: "INVALID_REGISTRATION",
        details: parsed.error.issues.map(({ path, message }) => ({
          field: path.join("."),
          message
        }))
      });
      return;
    }

    try {
      const student = await registerStudent(parsed.data);
      response.status(201).json({
        user: student,
        consentRequired: student.status === "PENDING_GUARDIAN_CONSENT",
        ...(student.status === "ACTIVE"
          ? {
              accessToken: issueAccessToken(student.id),
              tokenType: "Bearer",
              expiresIn: 900
            }
          : {})
      });
    } catch (error) {
      if (error instanceof UsernameTakenError) {
        response.status(409).json({ error: "USERNAME_UNAVAILABLE" });
        return;
      }

      next(error);
    }
  });

  return router;
}
