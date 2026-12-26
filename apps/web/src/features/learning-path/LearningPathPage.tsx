import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

type Topic = { id: string; orderIndex: number; unitNumber: number; titleOm: string; titleEn: string; titleAm: string; prerequisiteIds: string[]; unlocked: boolean; mastery: { masteryScore: number; level: string; attemptsCount: number } | null; progress: { status: string } | null };
type Response = { subject: { id: string; nameOm: string; nameEn: string; nameAm: string }; path: Topic[] };
const labels = { EN: { title: "Learning path", back: "Back to subject", ready: "Ready to study", locked: "Complete prerequisites first", progress: "Mastery", noAttempts: "Not practiced yet", practice: "Practice quiz", cards: "Review flashcards", empty: "No topics are available yet." }, OM: { title: "Karaa Barnootaa", back: "Gara barnootaatti deebi’i", ready: "Barachuuf qophaa’e", locked: "Dura ulaagaalee xumuri", progress: "Dandeettii", noAttempts: "Hanga ammaatti hin shaakalamne", practice: "Qormaata shaakalaa", cards: "Kaardii irra deebi’i", empty: "Mata dureen ammaaf hin jiru." }, AM: { title: "የትምህርት መንገድ", back: "ወደ ትምህርቱ ተመለስ", ready: "ለመማር ዝግጁ", locked: "መጀመሪያ ቅድመ ሁኔታዎችን ያጠናቅቁ", progress: "ብቃት", noAttempts: "ገና አልተለማመደም", practice: "የልምምድ ፈተና", cards: "የማስታወሻ ካርዶች", empty: "ምንም ርዕስ የለም።" } };

export function LearningPathPage() {
  const { subjectId } = useParams();
  const { lang } = useI18n();
  const t = labels[lang];
  const [data, setData] = useState<Response | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { if (subjectId) apiFetch<Response>(`/learning-path/subjects/${subjectId}`).then(setData).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load learning path")); }, [subjectId]);
  if (!data) return <main className="mx-auto max-w-3xl p-8">{error ? <p role="alert" className="text-red-700">{error}</p> : <p className="text-slate-600">Loading…</p>}</main>;
  return <main className="mx-auto max-w-3xl space-y-5 py-4">
    <div><Link to={`/subjects/${subjectId}`} className="text-sm font-semibold text-brand hover:underline">← {t.back}</Link><h1 className="mt-2 text-2xl font-bold">{t.title}: {pickLocalized(lang, data.subject)}</h1></div>
    {data.path.length === 0 ? <Card>{t.empty}</Card> : <div className="space-y-3">{data.path.map((topic) => <Card key={topic.id} className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Unit {topic.unitNumber} · Topic {topic.orderIndex}</p><h2 className="mt-1 text-base font-bold text-slate-900">{pickLocalized(lang, topic)}</h2><p className="mt-1 text-sm text-slate-600">{topic.mastery ? `${t.progress}: ${topic.mastery.masteryScore}% · ${topic.mastery.level} · ${topic.mastery.attemptsCount} attempts` : t.noAttempts}</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${topic.mastery?.masteryScore ?? 0}%` }} /></div></div>
      <div className="flex flex-wrap items-center gap-2">{topic.unlocked ? <><span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{t.ready}</span><Link to={`/quizzes?subjectId=${subjectId}&topicId=${topic.id}`} className="rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-hover">{t.practice}</Link><Link to={`/flashcards?subjectId=${subjectId}`} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">{t.cards}</Link></> : <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{t.locked}</span>}</div>
    </Card>)}</div>}
  </main>;
}
