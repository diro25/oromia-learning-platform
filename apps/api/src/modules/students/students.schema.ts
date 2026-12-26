// apps/api/src/modules/students/students.schema.ts
import { z } from "zod";
import { Language } from "../../generated/prisma/client.js";

export const updateProfileSchema = z.object({
  grade: z.number().int().min(1).max(8).optional(),
  preferredLanguage: z.nativeEnum(Language).optional(),
  dailyGoalMinutes: z.number().int().min(10).max(180).optional(),
});
