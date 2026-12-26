import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

type ProgressStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

interface SubjectMaterial {
  id: string;
  title: string;
  status: "UPLOADED" | "PROCESSING" | "READY" | "FAILED";
  mimeType: string;
  _count: { chunks: number; sections: number };
}

interface SubjectDetail {
  id: string;
  grade: number;
  nameOm: string;
  nameEn: string;
  nameAm: string;
  units: Array<{
    id: string;
    unitNumber: number;
    titleOm: string;
    titleEn: string;
    titleAm: string;
    sourceBookTitle: string | null;
    topics: Array<{
      id: string;
      orderIndex: number;
      titleOm: string;
      titleEn: string;
      titleAm: string;
      learningObjective: string | null;
      progresses: Array<{ status: ProgressStatus }>;
    }>;
  }>;
}

export function SubjectDetailPage() {
  const { subjectId } = useParams();
  const { t, lang } = useI18n();
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [materials, setMaterials] = useState<SubjectMaterial[]>([]);
  const [busyTopicId, setBusyTopicId] = useState<string | null>(null);

  const loadSubject = () => {
    if (!subjectId) return;
    Promise.all([
      apiFetch<{ subject: SubjectDetail }>(`/curriculum/subjects/${subjectId}`),
      apiFetch<{ documents: SubjectMaterial[] }>(
        `/documents?subjectId=${encodeURIComponent(subjectId)}`,
      ),
    ]).then(([subjectResponse, documentResponse]) => {
      setSubject(subjectResponse.subject);
      setMaterials(documentResponse.documents);
    });
  };

  useEffect(() => {
    loadSubject();
  }, [subjectId]);

  async function updateProgress(
    topicId: string,
    status: "IN_PROGRESS" | "COMPLETED",
  ) {
    setBusyTopicId(topicId);
    try {
      await apiFetch(`/curriculum/topics/${topicId}/progress`, {
        method: "POST",
        body: JSON.stringify({ status, durationMinutes: 10 }),
      });
      loadSubject();
    } finally {
      setBusyTopicId(null);
    }
  }

  if (!subject) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-slate-600">{t.loading}</div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div>
        <Link
          to="/"
          className="text-sm font-semibold text-brand hover:underline"
        >
          ← {t.backToDashboard}
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">
            {pickLocalized(lang, subject)} ({t.grade} {subject.grade})
          </h1>
          <Link
            to={`/materials?subjectId=${encodeURIComponent(subject.id)}&grade=${subject.grade}`}
            className="rounded-[10px] bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            {t.uploadDoc}
          </Link>
          <Link to={`/subjects/${subject.id}/path`} className="rounded-[10px] border border-brand px-3.5 py-2 text-xs font-semibold text-brand hover:bg-brand-soft">Learning path</Link>
        </div>
      </div>

      {materials.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            {t.materialsTitle}
          </h2>
          <div className="grid gap-3">
            {materials.map((material) => (
              <Card
                key={material.id}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {material.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {material.status === "READY"
                      ? `${material._count.chunks} ${t.chunks}`
                      : material.status === "FAILED"
                        ? t.statusFailed
                        : t.statusProcessing}
                  </p>
                </div>
                {material.status === "READY" && (
                  <Link
                    to={`/materials/${material.id}`}
                    className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                  >
                    {t.openReader}
                  </Link>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}

      {subject.units.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">{t.noUnitsYet}</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {subject.units.map((unit) => (
            <Card key={unit.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  {t.units} {unit.unitNumber}: {pickLocalized(lang, unit)}
                </h2>
                {unit.sourceBookTitle && (
                  <span className="rounded-md bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">
                    {unit.sourceBookTitle}
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {unit.topics.map((topic) => {
                  const status: ProgressStatus =
                    topic.progresses[0]?.status ?? "NOT_STARTED";
                  const statusLabel =
                    status === "COMPLETED"
                      ? t.completed
                      : status === "IN_PROGRESS"
                        ? t.inProgress
                        : t.notStarted;

                  return (
                    <div
                      key={topic.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {pickLocalized(lang, topic)}
                        </p>
                        <span className="text-xs font-semibold text-slate-500">
                          {statusLabel}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          disabled={busyTopicId === topic.id}
                          onClick={() =>
                            updateProgress(topic.id, "IN_PROGRESS")
                          }
                          className="min-h-[38px] px-3 py-1.5 text-xs"
                        >
                          {t.markInProgress}
                        </Button>
                        <Button
                          disabled={
                            busyTopicId === topic.id || status === "COMPLETED"
                          }
                          onClick={() => updateProgress(topic.id, "COMPLETED")}
                          className="min-h-[38px] px-3 py-1.5 text-xs"
                        >
                          {t.markCompleted}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
