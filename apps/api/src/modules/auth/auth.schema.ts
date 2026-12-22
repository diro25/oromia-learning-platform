import { z } from "zod";
import { Language } from "../../generated/prisma/client.js";

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(32)
      .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
    password: z.string().min(8).max(128),
    grade: z.number().int().min(1).max(8),
    preferredLanguage: z.nativeEnum(Language).default(Language.OM),
    guardianEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.grade <= 6 && !data.guardianEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["guardianEmail"],
        message: "Guardian email is required for students in Grades 1–6",
      });
    }
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;