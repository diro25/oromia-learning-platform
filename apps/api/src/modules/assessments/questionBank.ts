import { prisma } from "../../config/db.js";
import {
  Language,
  LearningDocumentStatus,
  QuestionType,
  QuestionVerificationStatus,
} from "../../generated/prisma/client.js";

export async function ensureStarterBankForSubject(subjectId: string, grade: number, code: string) {
  if ((await prisma.question.count({ where: { subjectId } })) > 0) return;

  if (code.endsWith("_MATH")) {
    await prisma.question.createMany({
      data: [
        {
          subjectId, grade, language: Language.OM, type: QuestionType.MCQ, difficulty: 2,
          prompt: "2/5 + 1/5 meeqa ta’a?",
          options: [{ id: "a", text: "3/10" }, { id: "b", text: "3/5" }, { id: "c", text: "2/25" }, { id: "d", text: "1/5" }],
          correctAnswer: { optionId: "b" },
          explanation: "Waamamaan tokko yoo ta’e, waamaa qofa walitti ida’ama: 2 + 1 = 3, kanaafuu 3/5.",
          misconceptionNotes: { a: "Waamamaa (5 + 5) walitti hin ida’in; waamamaan hin jijjiiramu.", default: "Firaakshinii waamamaan isaa tokko ta’e ida’uuf waamaa qofa ida’i." },
          verificationStatus: QuestionVerificationStatus.PRACTICE_DRAFT,
        },
        {
          subjectId, grade, language: Language.OM, type: QuestionType.TRUE_FALSE, difficulty: 1,
          prompt: "Lakkoofsi 0 lakkoofsa hundee (whole number) dha.", correctAnswer: { value: true },
          explanation: "Dhugaa dha. Lakkoofsotni hundee 0 irraa jalqabu (0, 1, 2, 3...).",
          misconceptionNotes: { default: "Lakkoofsota uumamaa (1, 2, 3...) fi lakkoofsota hundee (0, 1, 2...) adda baasi." },
          verificationStatus: QuestionVerificationStatus.PRACTICE_DRAFT,
        },
        {
          subjectId, grade, language: Language.OM, type: QuestionType.FILL_BLANK, difficulty: 2,
          prompt: "Yoo 3x = 18 ta’e, gatiin x = ____.", correctAnswer: { accepted: ["6"] },
          explanation: "Gama lachuu 3’n hiri: x = 18 / 3 = 6.",
          misconceptionNotes: { default: "18 ÷ 3 hojjedhu." },
          verificationStatus: QuestionVerificationStatus.PRACTICE_DRAFT,
        },
      ],
    });
  } else if (code.endsWith("_GENERAL_SCIENCE")) {
    await prisma.question.createMany({
      data: [
        {
          subjectId, grade, language: Language.OM, type: QuestionType.MCQ, difficulty: 2,
          prompt: "Biqiltoonni anniisaa ifa aduu fayyadamuun nyaata ofii qopheessan maali jedhama?",
          options: [{ id: "a", text: "Hargansuu (Respiration)" }, { id: "b", text: "Footoosinteesisii (Photosynthesis)" }, { id: "c", text: "Bullaa’insa nyaataa (Digestion)" }, { id: "d", text: "Hurka (Evaporation)" }],
          correctAnswer: { optionId: "b" },
          explanation: "Footoosinteesisiin adeemsa biqiltoonni ifa aduu, bishaanii fi kaarboon daayooksaayidii fayyadamuun nyaata qopheessaniidha.",
          misconceptionNotes: { default: "Biqiltoonni nyaata kan qopheessan ifa fayyadamuuni." },
          verificationStatus: QuestionVerificationStatus.PRACTICE_DRAFT,
        },
        {
          subjectId, grade, language: Language.OM, type: QuestionType.TRUE_FALSE, difficulty: 1,
          prompt: "Seeliin bu’uura qaama lubbu-qabeeyyii hundaa ti.", correctAnswer: { value: true },
          explanation: "Dhugaa dha. Orgaanizimoonni hundi seelii tokko ykn isaa ol irraa ijaaramu.",
          verificationStatus: QuestionVerificationStatus.PRACTICE_DRAFT,
        },
      ],
    });
  }
}

export async function generateQuestionsFromDocument(params: {
  userId: string;
  subjectId: string;
  documentId: string;
  grade: number;
  language: Language;
  needed: number;
}) {
  const document = await prisma.learningDocument.findFirst({
    where: {
      id: params.documentId,
      subjectId: params.subjectId,
      status: LearningDocumentStatus.READY,
      OR: [{ uploadedById: params.userId }, { subject: { isVerifiedOeb: true } }],
    },
    include: { chunks: { orderBy: { chunkIndex: "asc" }, take: 12 } },
  });
  if (!document?.chunks.length) return [];

  const createdIds: string[] = [];
  for (const chunk of document.chunks) {
    if (createdIds.length >= params.needed) break;
    const sentence = chunk.text.split(/[.!?]+/).map((part) => part.trim()).find((part) => part.length >= 30 && part.length <= 220);
    if (!sentence) continue;
    const candidate = sentence.split(/\s+/).map((word) => word.replace(/[^a-zA-Z0-9’']/g, "")).find((word) => word.length >= 5);
    if (!candidate) continue;
    const blanked = sentence.replace(new RegExp(`\\b${candidate}\\b`), "______");
    if (blanked === sentence) continue;
    const pageRef = chunk.pageNumber ? `Page ${chunk.pageNumber}` : chunk.slideNumber ? `Slide ${chunk.slideNumber}` : "Document";
    const question = await prisma.question.create({
      data: {
        subjectId: params.subjectId, documentId: document.id, grade: params.grade, language: params.language,
        type: QuestionType.FILL_BLANK, difficulty: 2,
        prompt: `Complete from "${document.title}" (${pageRef}): ${blanked}`,
        correctAnswer: { accepted: [candidate] },
        explanation: `From "${document.title}" (${pageRef}): "${sentence}."`,
        verificationStatus: QuestionVerificationStatus.DOCUMENT_GROUNDED,
      },
    });
    createdIds.push(question.id);
  }
  return createdIds;
}
