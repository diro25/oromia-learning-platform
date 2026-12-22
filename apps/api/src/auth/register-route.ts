import { Router } from "express";
import { z } from "zod";
import {
  UsernameTakenError,
  type RegistrationInput,
  type RegisteredStudent
} from "./registration.js";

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
    preferredLanguage: z.enum(["om", "en", "am"]).default("om"),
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

export function createRegistrationRouter(registerStudent: RegistrationHandler) {
  const router = Router();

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
        consentRequired: student.status === "PENDING_GUARDIAN_CONSENT"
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
