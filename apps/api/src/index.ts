import { prisma } from "./lib/prisma.js";
import { createApp } from "./app.js";
import { createRegistrationService } from "./auth/registration.js";
import { PrismaStudentWriter } from "./repositories/prisma-student-writer.js";

const app = createApp({
  registerStudent: createRegistrationService(new PrismaStudentWriter(prisma)),
  checkDatabase: async () => {
    await prisma.$queryRaw`SELECT 1`;
  }
});
const port = Number(process.env.PORT ?? 3001);

app.listen(port, () => {
  console.log(`API listening on port ${port}`);
});
