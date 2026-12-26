import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

type QuestionType = "MCQ" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_ANSWER";
interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: unknown;
}
interface QuizDetail {
  quiz: {
    id: string;
    title: string;
    subject: { id: string; nameOm: string; nameEn: string; nameAm: string };
  };
  questions: QuizQuestion[];
}
interface QuizResult {
  questionId: string;
  isCorrect: boolean;
  correctAnswer: unknown;
  explanation: string;
  misconceptionNote: string | null;
}
interface SubmitResponse {
  attempt: { scorePct: number; correctCount: number; totalQuestions: number };
  results: QuizResult[];
}
interface OptionItem { id: string; text: string }

function getOptions(value: unknown): OptionItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is OptionItem =>
    typeof item === "object" && item !== null && "id" in item && "text" in item &&
    typeof item.id === "string" && typeof item.text === "string",
  );
}

function getAcceptedAnswer(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (typeof value === "boolean") return [value ? "true" : "false"];
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    if (typeof record.optionId === "string") return [record.optionId];
    if (typeof record.value === "boolean") return [record.value ? "true" : "false"];
    if (Array.isArray(record.accepted)) return record.accepted.map(String);
    if (Array.isArray(record.keywords)) return record.keywords.map(String);
  }
  return [];
}

function displayCorrectAnswer(question: QuizQuestion, answer: unknown, trueLabel: string, falseLabel: string) {
  const values = getAcceptedAnswer(answer);
  if (question.type === "MCQ") {
    const option = getOptions(question.options).find((item) => item.id === values[0]);
    return option ? option.text : values.join(", ");
  }
  if (question.type === "TRUE_FALSE") {
    return values[0]?.toLowerCase() === "true" ? trueLabel : falseLabel;
  }
  return values.join(", ");
}

export function QuizPlayerPage() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const [detail, setDetail] = useState<QuizDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch<QuizDetail>(`/quizzes/${id}`)
      .then(setDetail)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load quiz"))
      .finally(() => setLoading(false));
  }, [id]);

  async function submitQuiz() {
    if (!id || !detail) return;
    setError("");
    setSubmitting(true);
    try {
      const submitted = await apiFetch<SubmitResponse>(`/quizzes/${id}/submit`, {
        method: "POST",
        body: JSON.stringify({
          answers: detail.questions.map((question) => ({
            questionId: question.id,
            answer: question.type === "TRUE_FALSE"
              ? answers[question.id] === undefined ? "" : answers[question.id] === "true"
              : answers[question.id] ?? "",
          })),
        }),
      });
      setResult(submitted);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit quiz");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="mx-auto max-w-4xl p-8 text-slate-600">{t.loading}</div>;
  if (!detail) return <main className="mx-auto max-w-4xl space-y-4 p-6"><Link to="/quizzes" className="text-sm font-semibold text-brand hover:underline">← {t.quizzesTitle}</Link><p role="alert" className="text-red-700">{error}</p></main>;
  const resultMap = new Map((result?.results ?? []).map((item) => [item.questionId, item]));

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <header>
        <Link to="/quizzes" className="text-sm font-semibold text-brand hover:underline">← {t.quizzesTitle}</Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{detail.quiz.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{pickLocalized(lang, detail.quiz.subject)}</p>
      </header>

      {result && (
        <Card className="border-brand/30 bg-brand-soft">
          <h2 className="text-xl font-bold text-slate-900">{t.quizCompleted}</h2>
          <p className="mt-1 text-brand">
            {result.attempt.correctCount} / {result.attempt.totalQuestions} · {result.attempt.scorePct}%
          </p>
        </Card>
      )}

      {detail.questions.map((question, index) => {
        const options = getOptions(question.options);
        const questionResult = resultMap.get(question.id);
        return (
          <Card key={question.id} className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">{index + 1} / {detail.questions.length}</p>
              <h2 className="mt-1 font-semibold leading-relaxed text-slate-900">{question.prompt}</h2>
            </div>
            {!result && question.type === "MCQ" && (
              <div className="space-y-2">
                {options.map((option) => (
                  <label key={option.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${answers[question.id] === option.id ? "border-brand bg-brand-soft" : "border-slate-200"}`}>
                    <input type="radio" name={question.id} value={option.id} checked={answers[question.id] === option.id} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option.id }))} />
                    <span className="text-sm text-slate-800">{option.text}</span>
                  </label>
                ))}
              </div>
            )}
            {!result && question.type === "TRUE_FALSE" && (
              <div className="flex gap-3">
                {[["true", t.trueLabel], ["false", t.falseLabel]].map(([value, label]) => (
                  <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 ${answers[question.id] === value ? "border-brand bg-brand-soft" : "border-slate-200"}`}>
                    <input type="radio" name={question.id} value={value} checked={answers[question.id] === value} onChange={() => setAnswers((current) => ({ ...current, [question.id]: value }))} />
                    {label}
                  </label>
                ))}
              </div>
            )}
            {!result && (question.type === "FILL_BLANK" || question.type === "SHORT_ANSWER") && (
              <input
                value={answers[question.id] ?? ""}
                onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                placeholder={t.typeAnswerHere}
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            )}
            {questionResult && (
              <div className={`space-y-2 rounded-lg p-4 ${questionResult.isCorrect ? "bg-emerald-50" : "bg-amber-50"}`}>
                <p className={`font-semibold ${questionResult.isCorrect ? "text-emerald-800" : "text-amber-900"}`}>
                  {questionResult.isCorrect ? t.answerCorrect : t.answerReview}
                </p>
                {!questionResult.isCorrect && <p className="text-sm text-slate-800"><span className="font-semibold">{t.correctAnswerLabel}: </span>{displayCorrectAnswer(question, questionResult.correctAnswer, t.trueLabel, t.falseLabel)}</p>}
                <p className="text-sm leading-relaxed text-slate-700">{questionResult.explanation}</p>
                {questionResult.misconceptionNote && <p className="text-sm text-amber-900">{questionResult.misconceptionNote}</p>}
              </div>
            )}
          </Card>
        );
      })}

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {result ? (
        <div className="flex flex-wrap gap-3">
          <Link to="/quizzes" className="rounded-[10px] bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-hover">{t.quizzesTitle}</Link>
          <Link to="/tutor" className="rounded-[10px] border border-brand px-5 py-3 text-sm font-semibold text-brand hover:bg-brand-soft">{t.askTutorHelp}</Link>
          <Button variant="secondary" onClick={() => { setResult(null); setAnswers({}); }}>{t.retakeQuiz}</Button>
        </div>
      ) : (
        <Button onClick={submitQuiz} disabled={submitting || detail.questions.length === 0}>
          {submitting ? t.loading : t.submitQuiz}
        </Button>
      )}
    </main>
  );
}
