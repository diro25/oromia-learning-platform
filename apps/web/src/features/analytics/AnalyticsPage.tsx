import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "../../components/AppShell";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

interface SubjectPerf {
  subjectId: string;
  nameOm: string;
  nameEn: string;
  nameAm: string;
  studyMinutes: number;
  quizAttempts: number;
  avgScorePct: number | null;
  topicsCompleted: number;
  totalTopics: number;
  needsImprovement: boolean;
}

interface AnalyticsSummary {
  grade: number;
  days: number;
  studyTimeMinutes: number;
  daysStudied: number;
  quizStats: { totalAttempts: number; averageScorePct: number; bestScorePct: number };
  flashcardsDue: number;
  subjectPerformance: SubjectPerf[];
  weakAreas: SubjectPerf[];
}

export function AnalyticsPage() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    apiFetch<AnalyticsSummary>("/analytics/summary?days=14").then(setData);
  }, []);

  if (!data) {
    return (
      <AppShell>
        <div className="py-10 text-center text-slate-600">{t.loading}</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.analyticsTitle}</h1>
            <p className="text-sm text-slate-600">{t.analyticsDesc}</p>
          </div>
          <Link
            to="/planner"
            className="rounded-[10px] bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            {t.plannerTitle} →
          </Link>
        </div>

        {/* Summary Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-semibold text-slate-500">{t.studyTimeLabel}</p>
            <p className="mt-1 text-2xl font-bold text-brand">{data.studyTimeMinutes} min</p>
            <p className="text-xs text-slate-500">
              {data.daysStudied} {t.daysStudiedLabel}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-semibold text-slate-500">{t.avgQuizScore}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{data.quizStats.averageScorePct}%</p>
            <p className="text-xs text-slate-500">
              {data.quizStats.totalAttempts} {t.quizzesTakenLabel}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-semibold text-slate-500">{t.bestScoreLabel}</p>
            <p className="mt-1 text-2xl font-bold text-brand">{data.quizStats.bestScorePct}%</p>
          </Card>
          <Card>
            <p className="text-xs font-semibold text-slate-500">{t.dueCards}</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{data.flashcardsDue}</p>
            <Link to="/flashcards" className="text-xs font-semibold text-brand hover:underline">
              {t.navFlashcards} →
            </Link>
          </Card>
        </div>

        {/* Weak Areas Alert */}
        {data.weakAreas.length > 0 && (
          <Card className="border-amber-300 bg-accent-soft space-y-2">
            <h2 className="text-base font-bold text-amber-900">{t.weakAreasTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {data.weakAreas.map((w) => (
                <Link
                  key={w.subjectId}
                  to={`/tutor?subjectId=${w.subjectId}`}
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm hover:bg-amber-50"
                >
                  {pickLocalized(lang, w)} ({w.avgScorePct}%) — {t.askTutorHelp}
                </Link>
              ))}
            </div>
          </Card>
        )}

        {/* Subject Breakdown */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            {t.subjectProgressTitle} ({t.grade} {data.grade})
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {data.subjectPerformance.map((s) => (
              <Card key={s.subjectId} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{pickLocalized(lang, s)}</h3>
                  <span className="text-xs font-semibold text-brand">{s.studyMinutes} min</span>
                </div>
                <p className="text-xs text-slate-600">
                  {t.avgQuizScore}: {s.avgScorePct !== null ? `${s.avgScorePct}%` : "—"} •{" "}
                  {s.topicsCompleted}/{s.totalTopics} {t.topicsDone}
                </p>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
