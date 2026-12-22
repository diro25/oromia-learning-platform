import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { prisma } from "../src/lib/prisma.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";

const GRADE_7_8_BASE_SUBJECTS = [
  {
    key: "AFAAN_OROMOO",
    nameOm: "Afaan Oromoo",
    nameEn: "Afaan Oromo",
    nameAm: "ኦሮምኛ",
    sortOrder: 1
  },
  {
    key: "ENGLISH",
    nameOm: "English",
    nameEn: "English",
    nameAm: "እንግሊዝኛ",
    sortOrder: 2
  },
  {
    key: "AMHARIC",
    nameOm: "Afaan Amaaraa",
    nameEn: "Amharic",
    nameAm: "አማርኛ",
    sortOrder: 3
  },
  {
    key: "MATH",
    nameOm: "Herrega",
    nameEn: "Mathematics",
    nameAm: "ሒሳብ",
    sortOrder: 4
  },
  {
    key: "GENERAL_SCIENCE",
    nameOm: "Saayinsii Waliigalaa",
    nameEn: "General Science",
    nameAm: "አጠቃላይ ሳይንስ",
    sortOrder: 5
  },
  {
    key: "SOCIAL_STUDIES",
    nameOm: "Barnoota Hawaasaa",
    nameEn: "Social Studies",
    nameAm: "ሕብረተሰብ ትምህርት",
    sortOrder: 6
  },
  {
    key: "CITIZENSHIP",
    nameOm: "Barnoota Lammummaa",
    nameEn: "Citizenship Education",
    nameAm: "የዜግነት ትምህርት",
    sortOrder: 7
  },
  {
    key: "CTE",
    nameOm: "Barnoota Dhaweessummaafi Teekinikaa",
    nameEn: "Career & Technical Education",
    nameAm: "የሙያ እና ቴክኒክ ትምህርት",
    sortOrder: 8
  },
  {
    key: "IT",
    nameOm: "Teekinoloojii Odeeffannoo (IT)",
    nameEn: "Information Technology (IT)",
    nameAm: "ኢንፎርሜሽን ቴክኖሎጂ",
    sortOrder: 9
  },
  {
    key: "ARTS",
    nameOm: "Og-Aartiiwwan",
    nameEn: "Performing & Visual Arts",
    nameAm: "ሥነ ጥበባት",
    sortOrder: 10
  },
  {
    key: "HPE",
    nameOm: "Barnoota Fayyaafi Jabeenya Qaamaa",
    nameEn: "Health & Physical Education",
    nameAm: "የጤናና ሰውነት ማጎልበሻ",
    sortOrder: 11
  }
] as const;

async function upsertUnits(
  client: PrismaClient,
  subjectId: string,
  sourceBookTitle: string,
  units: Array<{
    unitNumber: number;
    titleEn: string;
    topicEn: string;
  }>
) {
  for (const item of units) {
    const unit = await client.curriculumUnit.upsert({
      where: {
        subjectId_unitNumber: { subjectId, unitNumber: item.unitNumber }
      },
      update: {
        titleEn: item.titleEn,
        sourceBookTitle
      },
      create: {
        subjectId,
        unitNumber: item.unitNumber,
        titleEn: item.titleEn,
        sourceBookTitle
      }
    });

    await client.curriculumTopic.upsert({
      where: {
        unitId_orderIndex: { unitId: unit.id, orderIndex: 1 }
      },
      update: {
        titleEn: item.topicEn
      },
      create: {
        unitId: unit.id,
        orderIndex: 1,
        titleEn: item.topicEn
      }
    });
  }
}

export async function seedCurriculum(client: PrismaClient = prisma) {
  for (const grade of [7, 8]) {
    for (const subject of GRADE_7_8_BASE_SUBJECTS) {
      const code = `G${grade}_${subject.key}`;
      await client.subject.upsert({
        where: { code },
        update: {
          nameOm: subject.nameOm,
          nameEn: subject.nameEn,
          nameAm: subject.nameAm,
          isVerifiedOeb: true,
          sortOrder: subject.sortOrder
        },
        create: {
          code,
          grade,
          nameOm: subject.nameOm,
          nameEn: subject.nameEn,
          nameAm: subject.nameAm,
          isVerifiedOeb: true,
          sortOrder: subject.sortOrder
        }
      });
    }
  }

  const g7English = await client.subject.findUnique({
    where: { code: "G7_ENGLISH" }
  });

  if (g7English) {
    await upsertUnits(
      client,
      g7English.id,
      "English for Ethiopia Grade 7 Student Book (OEB)",
      [
        {
          unitNumber: 1,
          titleEn: "Life in the Countryside",
          topicEn: "Talking about Daily Activities"
        },
        {
          unitNumber: 2,
          titleEn: "History of Calendar",
          topicEn: "Reading and Understanding Calendars"
        },
        {
          unitNumber: 3,
          titleEn: "Road Safety",
          topicEn: "Traffic Rules and Safety"
        }
      ]
    );
  }

  const g8Citizenship = await client.subject.findUnique({
    where: { code: "G8_CITIZENSHIP" }
  });

  if (g8Citizenship) {
    await upsertUnits(
      client,
      g8Citizenship.id,
      "Citizenship Education Grade 8 (OEB/MoE)",
      [
        {
          unitNumber: 1,
          titleEn: "Virtue Ethics",
          topicEn: "Virtue Ethics — Core Concepts"
        },
        {
          unitNumber: 2,
          titleEn: "State and Government",
          topicEn: "State and Government — Core Concepts"
        },
        {
          unitNumber: 3,
          titleEn: "Democracy",
          topicEn: "Democracy — Core Concepts"
        }
      ]
    );
  }
}

const scriptPath = process.argv[1];
const isDirectExecution =
  scriptPath !== undefined &&
  import.meta.url === pathToFileURL(resolve(scriptPath)).href;

if (isDirectExecution) {
  seedCurriculum()
    .then(() => {
      console.log("Verified Grade 7 & 8 Oromia subjects seeded.");
    })
    .catch((error: unknown) => {
      console.error("Curriculum seed failed:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
