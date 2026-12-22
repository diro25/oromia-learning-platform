import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  RegisteredStudent,
  RegistrationRecord,
  StudentWriter
} from "../auth/registration.js";
import type { LoginAccount, LoginReader } from "../auth/login.js";

export class PrismaStudentWriter implements StudentWriter, LoginReader {
  constructor(private readonly prisma: PrismaClient) {}

  async findByUsername(username: string): Promise<LoginAccount | null> {
    return this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        status: true
      }
    });
  }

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
