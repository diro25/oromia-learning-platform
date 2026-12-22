import { prisma } from "./lib/prisma.js";
import { createApp } from "./app.js";
import { createRegistrationService } from "./auth/registration.js";
import { createLoginService } from "./auth/login.js";
import { createAccessTokenService } from "./auth/access-token.js";
import { PrismaStudentWriter } from "./repositories/prisma-student-writer.js";
import { PrismaLearningRepository } from "./modules/learning/learning.repository.js";

const studentRepository = new PrismaStudentWriter(prisma);
const accessTokens = createAccessTokenService(
  process.env.JWT_ACCESS_SECRET ?? ""
);

const app = createApp({
  registerStudent: createRegistrationService(studentRepository),
  loginStudent: createLoginService(studentRepository),
  accessTokens,
  getAccountStatus: async (userId) => {
    const account = await prisma.user.findUnique({
      where: { id: userId },
      select: { status: true }
    });
    return account?.status ?? null;
  },
  learningRepository: new PrismaLearningRepository(prisma),
  checkDatabase: async () => {
    await prisma.$queryRaw`SELECT 1`;
  }
});
const port = Number(process.env.PORT ?? 3001);

app.listen(port, () => {
  console.log(`API listening on port ${port}`);
});
