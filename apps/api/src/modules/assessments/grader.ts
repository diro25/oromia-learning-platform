import { QuestionType } from "../../generated/prisma/client.js";

export interface GradeInput {
  type: QuestionType;
  correctAnswer: unknown;
  studentAnswer: unknown;
  explanation: string;
  misconceptionNotes: unknown;
}

export interface GradeResult {
  isCorrect: boolean;
  correctAnswer: unknown;
  explanation: string;
  misconceptionNote: string | null;
}

function normalizeText(value: unknown): string {
  return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeBoolean(value: unknown): boolean | null {
  const normalized = normalizeText(value);
  if (["true", "t", "yes", "dhugaa", "እውነት"].includes(normalized)) return true;
  if (["false", "f", "no", "soba", "ሐሰት"].includes(normalized)) return false;
  return null;
}

export function gradeAnswer(input: GradeInput): GradeResult {
  const studentNorm = normalizeText(input.studentAnswer);
  let isCorrect = false;

  if (input.type === QuestionType.MCQ) {
    const answer = input.correctAnswer;
    const expected = normalizeText(
      typeof answer === "object" && answer !== null && "optionId" in answer
        ? (answer as { optionId: unknown }).optionId
        : answer,
    );
    isCorrect = studentNorm.length > 0 && studentNorm === expected;
  } else if (input.type === QuestionType.TRUE_FALSE) {
    const answer = input.correctAnswer;
    const expected = normalizeBoolean(
      typeof answer === "object" && answer !== null && "value" in answer
        ? (answer as { value: unknown }).value
        : answer,
    );
    const actual = normalizeBoolean(input.studentAnswer);
    isCorrect = expected !== null && actual !== null && expected === actual;
  } else if (input.type === QuestionType.FILL_BLANK) {
    const answer = input.correctAnswer;
    const accepted = Array.isArray(answer)
      ? answer.map(normalizeText)
      : typeof answer === "object" && answer !== null && "accepted" in answer && Array.isArray((answer as { accepted: unknown }).accepted)
        ? ((answer as { accepted: unknown[] }).accepted).map(normalizeText)
        : [normalizeText(answer)];
    isCorrect = studentNorm.length > 0 && accepted.includes(studentNorm);
  } else {
    const answer = input.correctAnswer;
    const keywords =
      typeof answer === "object" && answer !== null && "keywords" in answer && Array.isArray((answer as { keywords: unknown }).keywords)
        ? ((answer as { keywords: unknown[] }).keywords).map(normalizeText).filter(Boolean)
        : normalizeText(answer).split(" ").filter((word) => word.length >= 4);
    const matched = keywords.filter((keyword) => studentNorm.includes(keyword)).length;
    isCorrect = keywords.length > 0 && matched / keywords.length >= 0.5;
  }

  let misconceptionNote: string | null = null;
  if (!isCorrect && input.misconceptionNotes && typeof input.misconceptionNotes === "object") {
    const notes = input.misconceptionNotes as Record<string, unknown>;
    const note = notes[studentNorm] ?? notes.default;
    if (typeof note === "string") misconceptionNote = note;
  }

  return { isCorrect, correctAnswer: input.correctAnswer, explanation: input.explanation, misconceptionNote };
}
