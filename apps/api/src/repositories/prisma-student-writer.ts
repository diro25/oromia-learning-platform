import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  RegisteredStudent,
  RegistrationRecord,
  StudentWriter
} from "../auth/registration.js";

export class PrismaStudentWriter implements StudentWriter {
  constructor(private readonly prisma: PrismaClient) {}

  async createStudent(
    record: RegistrationRecord
  ): Promise<RegisteredStudent> {
    return this.prisma.user.create({
      data: {
        username: record.username,
        passwordHash: record.passwordHash,
        status: record.status,
        studentProfile: {
          create: {
            grade: record.grade,
            preferredLanguage: record.preferredLanguage,
            guardianEmail: record.guardianEmail
          }
        }
      },
      select: {
        id: true,
        username: true,
        status: true
      }
    });
  }
}
