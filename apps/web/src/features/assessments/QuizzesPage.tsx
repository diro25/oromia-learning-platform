import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";

type QuizType = "PRACTICE" | "TOPIC_REVIEW" | "EXAM_PREP" | "MOCK_EXAM";
interface SubjectOption {
  id: string;
  nameOm: string;
  nameEn: string;
  nameAm: string;
}
interface DocumentOption {
  id: string;
  title: string;
  status: "UPLOADED" | "PROCESSING" | "READY" | "FAILED";
}
interface QuizSummary {
  id: string;
  title: string;
  quizType: QuizType;
  questionIds: string[];
  createdAt: string;
  subject: SubjectOption;
  attempts: Array<{ id: string; scorePct: number; completedAt: string }>;
}

export function QuizzesPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedSubjectId = searchParams.get("subjectId");
  const requestedDocumentId = searchParams.get("documentId");
  const requestedTopicId = searchParams.get("topicId");
  const grade = user?.profile?.grade ?? 7;
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [documents, setDocuments] = useState<DocumentOption[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [quizType, setQuizType] = useState<QuizType>("PRACTICE");
  const [questionCount, setQuestionCount] = useState(5);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<{ subjects: SubjectOption[] }>(`/curriculum/subjects?grade=${grade}`),
      apiFetch<{ quizzes: QuizSummary[] }>("/quizzes"),
    ]).then(([subjectResponse, quizResponse]) => {
      setSubjects(subjectResponse.subjects);
      setSubjectId((current) => current || (subjectResponse.subjects.some((subject) => subject.id === requestedSubjectId)
        ? requestedSubjectId!
        : subjectResponse.subjects[0]?.id || ""));
      setQuizzes(quizResponse.quizzes);
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "Could not load quizzes");
    }).finally(() => setLoading(false));
  }, [grade]);

  useEffect(() => {
    if (!subjectId) {
      setDocuments([]);
      setDocumentId("");
      return;
    }
    apiFetch<{ documents: DocumentOption[] }>(`/documents?subjectId=${encodeURIComponent(subjectId)}`)
      .then(({ documents: found }) => {
        setDocuments(found.filter((doc) => doc.status === "READY"));
        setDocumentId((current) => {
          if (found.some((doc) => doc.id === current)) return current;
          return found.some((doc) => doc.id === requestedDocumentId) ? requestedDocumentId! : "";
        });
      })
      .catch(() => setDocuments([]));
  }, [subjectId]);

  async function createQuiz(event: FormEvent) {
    event.preventDefault();
    if (!subjectId) return;
    setError("");
    setGenerating(true);
    try {
      const response = await apiFetch<{ quiz: { id: string } }>("/quizzes/generate", {
        method: "POST",
        body: JSON.stringify({
          subjectId,
          ...(requestedTopicId ? { topicId: requestedTopicId } : {}),
          ...(documentId ? { documentId } : {}),
          quizType,
          questionCount,
        }),
      });
      navigate(`/quizzes/${response.quiz.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create quiz");
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return <div className="mx-auto max-w-4xl p-8 text-slate-600">{t.loading}</div>;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <header>
        <Link to="/" className="text-sm font-semibold text-brand hover:underline">← {t.backToDashboard}</Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{t.quizzesTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.quizzesDesc}</p>
      </header>

      <Card>
        <h2 className="mb-4 text-lg font-bold text-slate-900">{t.generateQuiz}</h2>
        <form onSubmit={createQuiz} className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            {t.mySubjects}
            <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
              {subjects.map((subject) => <option key={subject.id} value={subject.id}>{pickLocalized(lang, subject)}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            {t.quizTypeLabel}
            <select value={quizType} onChange={(event) => setQuizType(event.target.value as QuizType)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
              <option value="PRACTICE">{t.quizPractice}</option>
              <option value="TOPIC_REVIEW">{t.quizChapter}</option>
              {grade === 8 && <option value="EXAM_PREP">{t.quizRegional}</option>}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            {t.quizFromBook}
            <select value={documentId} onChange={(event) => setDocumentId(event.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
              <option value="">{t.practiceBank}</option>
              {documents.map((document) => <option key={document.id} value={document.id}>{document.title}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            {t.questionCountLabel}
            <select value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value))} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
              {[3, 5, 10, 15, 20].map((count) => <option key={count} value={count}>{count}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!subjectId || generating}>
              {generating ? t.loading : t.startQuiz}
            </Button>
          </div>
        </form>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t.recentQuizzes}</h2>
        {quizzes.length === 0 ? <Card><p className="text-sm text-slate-600">{t.noQuizzesYet}</p></Card> : (
          <div className="space-y-3">
            {quizzes.map((quiz) => {
              const latestAttempt = quiz.attempts[0];
              return (
                <Card key={quiz.id} className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-slate-900">{quiz.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {pickLocalized(lang, quiz.subject)} · {quiz.questionIds.length} {t.questionsWord}
                      {latestAttempt && <> · {t.lastScore}: {latestAttempt.scorePct}%</>}
                    </p>
                  </div>
                  <Link to={`/quizzes/${quiz.id}`} className="rounded-[10px] border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-soft">
                    {latestAttempt ? t.retakeQuiz : t.openQuiz}
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
