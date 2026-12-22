import bcrypt from "bcryptjs";
import { AccountStatus, Language } from "../generated/prisma/enums.js";

export type RegistrationInput = {
  username: string;
  password: string;
  grade: number;
  preferredLanguage: "om" | "en" | "am";
  guardianEmail?: string;
};

export type RegistrationRecord = {
  username: string;
  passwordHash: string;
  status: AccountStatus;
  grade: number;
  preferredLanguage: Language;
  guardianEmail: string | null;
};

export type RegisteredStudent = {
  id: string;
  username: string;
  status: AccountStatus;
};

export type StudentWriter = {
  createStudent(record: RegistrationRecord): Promise<RegisteredStudent>;
};

export class UsernameTakenError extends Error {
  constructor() {
    super("That username is unavailable.");
    this.name = "UsernameTakenError";
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export function createRegistrationService(
  studentWriter: StudentWriter,
  hashPassword: (password: string) => Promise<string> = (password) =>
    bcrypt.hash(password, 12)
) {
  return async function registerStudent(
    input: RegistrationInput
  ): Promise<RegisteredStudent> {
    const requiresConsent = input.grade <= 6;
    const passwordHash = await hashPassword(input.password);

    try {
      return await studentWriter.createStudent({
        username: input.username,
        passwordHash,
        status: requiresConsent
          ? AccountStatus.PENDING_GUARDIAN_CONSENT
          : AccountStatus.ACTIVE,
        grade: input.grade,
        preferredLanguage:
          input.preferredLanguage === "en"
            ? Language.EN
            : input.preferredLanguage === "am"
              ? Language.AM
              : Language.OM,
        guardianEmail: input.guardianEmail ?? null
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new UsernameTakenError();
      }

      throw error;
    }
  };
}
