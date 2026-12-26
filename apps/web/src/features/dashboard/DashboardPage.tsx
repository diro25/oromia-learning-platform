import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
  dailyGoal: {
    targetMinutes: number;
    completedMinutesToday: number;
  };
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
  const { user, devConsentToken, verifyDevConsent, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<DashboardData>("/dashboard")
      .then(setData)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Failed to load dashboard",
        ),
      );
  }, [user?.status]);

  if (error) {
    return <div className="mx-auto max-w-4xl p-6 text-red-700">{error}</div>;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-slate-600">{t.loading}</div>
    );
  }

  const goalPct = Math.min(
    100,
    Math.round(
      (data.dailyGoal.completedMinutesToday /
        Math.max(1, data.dailyGoal.targetMinutes)) *
        100,
    ),
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              {t.welcome}, {data.student.username}!
            </h1>
            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
              {t.grade} {data.student.grade}
            </span>
            {data.student.grade === 8 && (
              <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-amber-900">
                {t.examPrepTag}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">{t.verifiedOeb}</p>
        </div>

        <div className="flex items-center gap-2">
          {(["OM", "EN", "AM"] as LangCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                lang === code
                  ? "bg-brand text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              {code}
            </button>
          ))}
          <Link
            to="/materials"
            className="rounded-[10px] bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            {t.materialsTitle}
          </Link>
          <Link
            to="/tutor"
            className="rounded-[10px] border border-brand px-3.5 py-2 text-xs font-semibold text-brand hover:bg-brand-soft"
          >
            AI Tutor
          </Link>
          <Button
            variant="secondary"
            onClick={logout}
            className="min-h-[40px] px-4 py-1.5 text-sm"
          >
            {t.logout}
          </Button>
        </div>
      </header>

      {data.student.status === "PENDING_GUARDIAN_CONSENT" && (
        <Card className="border-amber-300 bg-accent-soft space-y-3">
          <p className="text-sm font-medium text-amber-900">
            {t.consentPending}
          </p>
          {devConsentToken && (
            <Button onClick={verifyDevConsent} className="text-sm">
              {t.verifyConsentDev}
            </Button>
          )}
        </Card>
      )}

      {/* Daily Goal & Continue Learning */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {t.dailyGoal}
            </h2>
            <span className="text-sm font-semibold text-brand">
              {data.dailyGoal.completedMinutesToday} /{" "}
              {data.dailyGoal.targetMinutes} {t.minutesToday}
            </span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-4">
          {data.continueLearning ? (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                  {t.continueLearning}
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {lang === "OM"
                    ? data.continueLearning.subjectNameOm
                    : data.continueLearning.subjectNameEn}
                </p>
                <p className="text-sm text-slate-600">
                  {data.continueLearning.topicTitleEn}
                </p>
              </div>
              <Link
                to={`/subjects/${data.continueLearning.subjectId}`}
                className="rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                {t.resumeTopic}
              </Link>
            </>
          ) : (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                {t.continueLearning}
              </p>
              <p className="mt-1 text-sm text-slate-600">{t.noActivityYet}</p>
            </div>
          )}
        </Card>
      </div>

      {/* Subjects Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          {t.mySubjects} ({t.grade} {data.student.grade})
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.subjects.map((subject) => {
            const pct =
              subject.topicCount > 0
                ? Math.round(
                    (subject.completedTopics / subject.topicCount) * 100,
                  )
                : 0;
            return (
              <Link
                key={subject.id}
                to={`/subjects/${subject.id}`}
                className="block"
              >
                <Card className="h-full transition hover:border-brand hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {pickLocalized(lang, subject)}
                    </h3>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {subject.unitCount} {t.units}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {subject.completedTopics} / {subject.topicCount}{" "}
                    {t.topicsDone}
                  </p>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t.recentActivity}</h2>
        <Card>
          {data.recentActivities.length === 0 ? (
            <p className="text-sm text-slate-600">{t.noActivityYet}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentActivities.map((act) => (
                <li
                  key={act.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {act.subject ? pickLocalized(lang, act.subject) : ""}
                    </span>
                    {act.topic && (
                      <span className="text-slate-600">
                        {" "}
                        — {pickLocalized(lang, act.topic)}
                      </span>
                    )}
                  </div>
                  <span className="font-medium text-brand">
                    +{act.durationMinutes} min
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </main>
  );
}
