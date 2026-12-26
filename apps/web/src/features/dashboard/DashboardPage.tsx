import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AppShell } from "../../components/AppShell";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n, type LangCode } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";

interface DashboardData {
  student: {
    username: string;
    status: "PENDING_GUARDIAN_CONSENT" | "ACTIVE" | "SUSPENDED";
    grade: number;
    preferredLanguage: LangCode;
  };
  dailyGoal: { targetMinutes: number; completedMinutesToday: number };
  continueLearning: {
    subjectId: string;
    subjectNameOm: string;
    subjectNameEn: string;
    topicId: string;
    topicTitleEn: string;
    status: string;
  } | null;
  subjects: Array<{
    id: string;
    code: string;
    grade: number;
    nameOm: string;
    nameEn: string;
    nameAm: string;
    unitCount: number;
    topicCount: number;
    completedTopics: number;
    documentCount?: number;
    questionCount?: number;
  }>;
  booksBank?: Array<{
    id: string;
    title: string;
    status: string;
    subjectId: string;
    subject: { id: string; nameOm: string; nameEn: string; nameAm: string } | null;
    chunkCount: number;
  }>;
  suggestions?: Array<{
    id: string;
    kind: string;
    titleOm: string;
    titleEn: string;
    titleAm: string;
    actionPath: string;
  }>;
  recentActivities: Array<{
    id: string;
    activityType: string;
    durationMinutes: number;
    createdAt: string;
    subject: { nameOm: string; nameEn: string; nameAm: string } | null;
    topic: { titleOm: string; titleEn: string; titleAm: string } | null;
  }>;
}

export function DashboardPage() {
  const { user, devConsentToken, verifyDevConsent, updateProfile } = useAuth();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [updatingPref, setUpdatingPref] = useState(false);
  const [quickSubjectId, setQuickSubjectId] = useState("");
  const [quickQuestion, setQuickQuestion] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setError("");
    apiFetch<DashboardData>("/dashboard")
      .then((response) => {
        setData(response);
        setQuickSubjectId((current) => current || response.subjects[0]?.id || "");
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Failed to load dashboard"));
  }, [user?.status, reloadKey]);

  async function changeGrade(grade: number) {
    if (grade === data?.student.grade || updatingPref) return;
    setUpdatingPref(true);
    setError("");
    try {
      await updateProfile({ grade });
      setQuickSubjectId("");
      setData(null);
      setReloadKey((current) => current + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update grade");
    } finally {
      setUpdatingPref(false);
    }
  }

  async function changeDailyGoal(dailyGoalMinutes: number) {
    if (dailyGoalMinutes === data?.dailyGoal.targetMinutes || updatingPref) return;
    setUpdatingPref(true);
    setError("");
    try {
      await updateProfile({ dailyGoalMinutes });
      setData((current) => current ? { ...current, dailyGoal: { ...current.dailyGoal, targetMinutes: dailyGoalMinutes } } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update daily goal");
    } finally {
      setUpdatingPref(false);
    }
  }

  function onQuickAsk(event: FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (quickSubjectId) params.set("subjectId", quickSubjectId);
    if (quickQuestion.trim()) params.set("q", quickQuestion.trim());
    navigate(`/tutor?${params.toString()}`);
  }

  if (error && !data) {
    return <AppShell><div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div></AppShell>;
  }
  if (!data) {
    return <AppShell><div className="py-12 text-center text-slate-600">{error || t.loading}</div></AppShell>;
  }

  const goalPct = Math.min(100, Math.round((data.dailyGoal.completedMinutesToday / Math.max(1, data.dailyGoal.targetMinutes)) * 100));
  const booksBank = data.booksBank ?? [];
  const suggestions = data.suggestions ?? [];

  return (
    <AppShell>
      <div className="space-y-6">
        <Card className="bg-gradient-to-r from-emerald-50 to-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.welcome}, {data.student.username}!</h1>
                {(data.student.grade === 6 || data.student.grade === 8) && <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-semibold text-amber-900">{t.examPrepTag}</span>}
              </div>
              <p className="mt-1 text-sm text-slate-600">{t.verifiedOeb}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-slate-500">{t.grade}:</span>
              {[6, 7, 8].map((grade) => (
                <button
                  key={grade}
                  type="button"
                  disabled={updatingPref}
                  aria-pressed={data.student.grade === grade}
                  onClick={() => void changeGrade(grade)}
                  className={`min-h-9 cursor-pointer rounded-lg px-3 text-xs font-bold transition ${data.student.grade === grade ? "bg-brand text-white shadow-sm" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"} disabled:cursor-wait disabled:opacity-60`}
                >
                  {t.grade} {grade}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {data.student.status === "PENDING_GUARDIAN_CONSENT" && (
          <Card className="space-y-3 border-amber-300 bg-accent-soft">
            <p className="text-sm font-medium text-amber-900">{t.consentPending}</p>
            {devConsentToken && <Button onClick={() => void verifyDevConsent()} className="text-sm">{t.verifyConsentDev}</Button>}
          </Card>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{t.dailyGoal}</h2>
              <span className="text-sm font-semibold text-brand">{data.dailyGoal.completedMinutesToday} / {data.dailyGoal.targetMinutes} {t.minutesToday}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${goalPct}%` }} />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-slate-500">{t.setGoalLabel}:</span>
              {[15, 30, 45, 60].map((minutes) => (
                <button key={minutes} type="button" disabled={updatingPref} onClick={() => void changeDailyGoal(minutes)} className={`min-h-8 cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${data.dailyGoal.targetMinutes === minutes ? "bg-brand-soft text-brand ring-1 ring-brand/40" : "bg-slate-100 text-slate-600 hover:bg-slate-200"} disabled:opacity-60`}>
                  {minutes}m
                </button>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t.quickAskTutor}</h2>
            <form onSubmit={onQuickAsk} className="flex flex-col gap-2 sm:flex-row">
              <label className="sr-only" htmlFor="quick-subject">{t.mySubjects}</label>
              <select id="quick-subject" value={quickSubjectId} onChange={(event) => setQuickSubjectId(event.target.value)} className="min-h-[42px] min-w-0 rounded-[10px] border border-slate-300 bg-white px-2.5 text-xs font-medium sm:w-44">
                {data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{pickLocalized(lang, subject)}</option>)}
              </select>
              <label className="sr-only" htmlFor="quick-question">{t.tutorPlaceholder}</label>
              <input id="quick-question" value={quickQuestion} onChange={(event) => setQuickQuestion(event.target.value)} placeholder={t.tutorPlaceholder} className="min-h-[42px] min-w-0 flex-1 rounded-[10px] border border-slate-300 bg-white px-3 text-sm focus:border-brand focus:outline-none" />
              <Button type="submit" className="min-h-[42px] px-4 py-1.5 text-sm">{t.askShort}</Button>
            </form>
          </Card>
        </div>

        {suggestions.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{t.suggestionsTitle}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {suggestions.map((item) => (
                <Link key={item.id} to={item.actionPath} className="block">
                  <Card className="h-full border-emerald-200 bg-brand-soft/40 transition hover:border-brand hover:shadow-md">
                    <p className="text-xs font-bold uppercase tracking-wide text-brand">{t.recommendedAction}</p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900">{lang === "AM" ? item.titleAm : lang === "EN" ? item.titleEn : item.titleOm}</p>
                    <p className="mt-2 text-xs font-semibold text-brand">→ {t.openAction}</p>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">{t.booksBankTitle} ({t.grade} {data.student.grade})</h2>
            <Link to={`/materials?grade=${data.student.grade}`} className="rounded-[10px] bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover">+ {t.uploadDoc}</Link>
          </div>
          {booksBank.length === 0 ? (
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">{t.noDocsYet}</p>
              <Link to={`/materials?grade=${data.student.grade}`} className="rounded-[10px] bg-brand-soft px-4 py-2 text-xs font-semibold text-brand hover:bg-emerald-100">{t.uploadDoc}</Link>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {booksBank.map((book) => (
                <Card key={book.id} className="flex min-w-0 flex-col justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="break-words font-bold text-slate-900">{book.title}</h3>
                      <span className="shrink-0 rounded bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">{book.status === "READY" ? t.statusReady : book.status === "FAILED" ? t.statusFailed : t.statusProcessing}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{book.subject ? pickLocalized(lang, book.subject) : ""} · {book.chunkCount} {t.chunks}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {book.status === "READY" && <>
                      <Link to={`/materials/${book.id}`} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover">{t.readBook}</Link>
                      <Link to={`/tutor?subjectId=${book.subjectId}&documentId=${book.id}`} className="rounded-lg border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand-soft">{t.navTutor}</Link>
                      <Link to={`/quizzes?subjectId=${book.subjectId}&documentId=${book.id}`} className="rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200">{t.navQuizzes}</Link>
                    </>}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.mySubjects} ({t.grade} {data.student.grade})</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.subjects.map((subject) => {
              const pct = subject.topicCount > 0 ? Math.round((subject.completedTopics / subject.topicCount) * 100) : 0;
              return (
                <Card key={subject.id} className="flex min-w-0 flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/subjects/${subject.id}`} className="break-words text-base font-bold text-slate-900 hover:text-brand">{pickLocalized(lang, subject)}</Link>
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{subject.documentCount ?? 0} {t.booksWord}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{subject.unitCount} {t.units} · {subject.completedTopics} / {subject.topicCount} {t.topicsDone}</p>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                    <Link to={`/subjects/${subject.id}`} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">{t.studyShort}</Link>
                    <Link to={`/tutor?subjectId=${subject.id}`} className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-semibold text-brand hover:bg-emerald-100">{t.navTutor}</Link>
                    <Link to={`/quizzes?subjectId=${subject.id}`} className="rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200">{t.navQuizzes}</Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.recentActivity}</h2>
          <Card>
            {data.recentActivities.length === 0 ? <p className="text-sm text-slate-600">{t.noActivityYet}</p> : (
              <ul className="divide-y divide-slate-100">
                {data.recentActivities.map((activity) => (
                  <li key={activity.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0 break-words"><span className="font-semibold text-slate-900">{activity.subject ? pickLocalized(lang, activity.subject) : ""}</span>{activity.topic && <span className="text-slate-600"> · {pickLocalized(lang, activity.topic)}</span>}</div>
                    <span className="shrink-0 font-medium text-brand">+{activity.durationMinutes} min</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
