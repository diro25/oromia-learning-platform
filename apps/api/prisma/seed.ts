import { prisma } from "../src/config/db.js";

const GRADE_7_8_BASE_SUBJECTS = [
  {
    key: "AFAAN_OROMOO",
    nameOm: "Afaan Oromoo",
    nameEn: "Afaan Oromo",
    nameAm: "ኦሮምኛ",
    sortOrder: 1,
  },
  {
    key: "ENGLISH",
    nameOm: "English",
    nameEn: "English",
    nameAm: "እንግሊዝኛ",
    sortOrder: 2,
  },
  {
    key: "AMHARIC",
    nameOm: "Afaan Amaaraa",
    nameEn: "Amharic",
    nameAm: "አማርኛ",
    sortOrder: 3,
  },
  {
    key: "MATH",
    nameOm: "Herrega",
    nameEn: "Mathematics",
    nameAm: "ሒሳብ",
    sortOrder: 4,
  },
  {
    key: "GENERAL_SCIENCE",
    nameOm: "Saayinsii Waliigalaa",
    nameEn: "General Science",
    nameAm: "አጠቃላይ ሳይንስ",
    sortOrder: 5,
  },
  {
    key: "SOCIAL_STUDIES",
    nameOm: "Barnoota Hawaasaa",
    nameEn: "Social Studies",
    nameAm: "ሕብረተሰብ ትምህርት",
    sortOrder: 6,
  },
  {
    key: "CITIZENSHIP",
    nameOm: "Barnoota Lammummaa",
    nameEn: "Citizenship Education",
    nameAm: "የዜግነት ትምህርት",
    sortOrder: 7,
  },
  {
    key: "CTE",
    nameOm: "Barnoota Dhaweessummaafi Teekinikaa",
    nameEn: "Career & Technical Education",
    nameAm: "የሙያ እና ቴክኒክ ትምህርት",
    sortOrder: 8,
  },
  {
    key: "IT",
    nameOm: "Teekinoloojii Odeeffannoo (IT)",
    nameEn: "Information Technology (IT)",
    nameAm: "ኢንፎርሜሽን ቴክኖሎጂ",
    sortOrder: 9,
  },
  {
    key: "ARTS",
    nameOm: "Og-Aartiiwwan",
    nameEn: "Performing & Visual Arts",
    nameAm: "ሥነ ጥበባት",
    sortOrder: 10,
  },
  {
    key: "HPE",
    nameOm: "Barnoota Fayyaafi Jabeenya Qaamaa",
    nameEn: "Health & Physical Education",
    nameAm: "የጤናና ሰውነት ማጎልበሻ",
    sortOrder: 11,
  },
];

export async function seedCurriculum() {
  for (const grade of [7, 8]) {
    for (const subject of GRADE_7_8_BASE_SUBJECTS) {
      const code = `G${grade}_${subject.key}`;
      await prisma.subject.upsert({
        where: { code },
        update: {
          nameOm: subject.nameOm,
          nameEn: subject.nameEn,
          nameAm: subject.nameAm,
          sortOrder: subject.sortOrder,
          isVerifiedOeb: true,
        },
        create: {
          code,
          grade,
          nameOm: subject.nameOm,
          nameEn: subject.nameEn,
          nameAm: subject.nameAm,
          isVerifiedOeb: true,
          sortOrder: subject.sortOrder,
        },
      });
    }
  }

  const GRADE_6_SUBJECTS = [
    { key: "AFAAN_OROMOO", nameOm: "Afaan Oromoo", nameEn: "Afaan Oromo", nameAm: "ኦሮምኛ", sortOrder: 1 },
    { key: "ENGLISH", nameOm: "English", nameEn: "English", nameAm: "እንግሊዝኛ", sortOrder: 2 },
    { key: "AMHARIC", nameOm: "Afaan Amaaraa", nameEn: "Amharic", nameAm: "አማርኛ", sortOrder: 3 },
    { key: "MATH", nameOm: "Herrega", nameEn: "Mathematics", nameAm: "ሒሳብ", sortOrder: 4 },
    { key: "ENV_SCIENCE", nameOm: "Saayinsii Naannoo", nameEn: "Environmental Science", nameAm: "የአካባቢ ሳይንስ", sortOrder: 5 },
    { key: "CITIZENSHIP", nameOm: "Barnoota Lammummaa", nameEn: "Citizenship Education", nameAm: "የዜግነት ትምህርት", sortOrder: 6 },
    { key: "ARTS", nameOm: "Og-Aartii fi Aadaa", nameEn: "Arts & Culture", nameAm: "ሥነ ጥበብ", sortOrder: 7 },
    { key: "HPE", nameOm: "Barnoota Fayyaa fi Qaamaa", nameEn: "Health & Physical Education", nameAm: "የጤናና ሰውነት ማጎልበቻ", sortOrder: 8 },
  ];
  for (const subject of GRADE_6_SUBJECTS) {
    const code = `G6_${subject.key}`;
    await prisma.subject.upsert({
      where: { code },
      update: {
        nameOm: subject.nameOm,
        nameEn: subject.nameEn,
        nameAm: subject.nameAm,
        sortOrder: subject.sortOrder,
      },
      create: {
        code,
        grade: 6,
        nameOm: subject.nameOm,
        nameEn: subject.nameEn,
        nameAm: subject.nameAm,
        isVerifiedOeb: true,
        sortOrder: subject.sortOrder,
      },
    });
  }

  const g7English = await prisma.subject.findUnique({
    where: { code: "G7_ENGLISH" },
  });
  if (g7English) {
    const units = [
      {
        unitNumber: 1,
        titleEn: "Life in the Countryside",
        topicEn: "Talking about Daily Activities",
      },
      {
        unitNumber: 2,
        titleEn: "History of Calendar",
        topicEn: "Reading and Understanding Calendars",
      },
      {
        unitNumber: 3,
        titleEn: "Road Safety",
        topicEn: "Traffic Rules and Safety",
      },
    ];

    for (const unitData of units) {
      const unit = await prisma.curriculumUnit.upsert({
        where: {
          subjectId_unitNumber: {
            subjectId: g7English.id,
            unitNumber: unitData.unitNumber,
          },
        },
        update: {},
        create: {
          subjectId: g7English.id,
          unitNumber: unitData.unitNumber,
          titleOm: unitData.titleEn,
          titleEn: unitData.titleEn,
          titleAm: unitData.titleEn,
          sourceBookTitle: "English for Ethiopia Grade 7 Student Book (OEB)",
        },
      });

      await prisma.curriculumTopic.upsert({
        where: { unitId_orderIndex: { unitId: unit.id, orderIndex: 1 } },
        update: {},
        create: {
          unitId: unit.id,
          orderIndex: 1,
          titleOm: unitData.topicEn,
          titleEn: unitData.topicEn,
          titleAm: unitData.topicEn,
        },
      });
    }
  }

  const g8Citizenship = await prisma.subject.findUnique({
    where: { code: "G8_CITIZENSHIP" },
  });
  if (g8Citizenship) {
    const units = [
      { unitNumber: 1, titleOm: "Virtue Ethics", titleEn: "Virtue Ethics" },
      {
        unitNumber: 2,
        titleOm: "State and Government",
        titleEn: "State and Government",
      },
      { unitNumber: 3, titleOm: "Democracy", titleEn: "Democracy" },
    ];

    for (const unitData of units) {
      const unit = await prisma.curriculumUnit.upsert({
        where: {
          subjectId_unitNumber: {
            subjectId: g8Citizenship.id,
            unitNumber: unitData.unitNumber,
          },
        },
        update: {},
        create: {
          subjectId: g8Citizenship.id,
          unitNumber: unitData.unitNumber,
          titleOm: unitData.titleOm,
          titleEn: unitData.titleEn,
          titleAm: unitData.titleEn,
          sourceBookTitle: "Citizenship Education Grade 8 (OEB/MoE)",
        },
      });

      await prisma.curriculumTopic.upsert({
        where: { unitId_orderIndex: { unitId: unit.id, orderIndex: 1 } },
        update: {},
        create: {
          unitId: unit.id,
          orderIndex: 1,
          titleOm: `${unitData.titleEn} - Core Concepts`,
          titleEn: `${unitData.titleEn} - Core Concepts`,
          titleAm: `${unitData.titleEn} - Core Concepts`,
        },
      });
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href
) {
  seedCurriculum()
    .then(async () => {
      console.log("Verified Grade 6, 7, and 8 Oromia subjects seeded.");
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
