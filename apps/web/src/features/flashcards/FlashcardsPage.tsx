import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card } from "../../components/Card";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

type Subject = { id: string; nameOm: string; nameEn: string; nameAm: string };
type Flashcard = { id: string; frontText: string; backText: string; hint: string | null };
const words = {
  EN: { title: "Flashcards", intro: "Review due cards with spaced practice.", flip: "Show answer", due: "Due cards only", empty: "No cards to review yet.", rate: "How well did you recall it?", back: "Back to dashboard", all: "All subjects" },
  OM: { title: "Kaardii Shaakalaa", intro: "Kaardii yeroo isaa ga’e irra deebi’i.", flip: "Deebii ilaali", due: "Kaardii yeroo isaa ga’e qofa", empty: "Kaardiin irra deebi’amu hin jiru.", rate: "Deebii akkamitti yaadatte?", back: "Gara dashboard deebi’i", all: "Barnoota hunda" },
  AM: { title: "የማስታወሻ ካርዶች", intro: "የደረሱ ካርዶችን በየጊዜው ይገምግሙ።", flip: "መልሱን አሳይ", due: "የደረሱ ካርዶች ብቻ", empty: "ለመገምገም ካርድ የለም።", rate: "ምን ያህል አስታወሱ?", back: "ወደ ዳሽቦርድ ተመለስ", all: "ሁሉም ትምህርቶች" },
};

export function FlashcardsPage() {
  const { lang } = useI18n(); const t = words[lang];
  const [params, setParams] = useSearchParams();
  const subjectId = params.get("subjectId") ?? ""; const due = params.get("due") !== "false";
  const [subjects, setSubjects] = useState<Subject[]>([]); const [cards, setCards] = useState<Flashcard[]>([]);
  const [revealed, setRevealed] = useState(false); const [error, setError] = useState("");
  useEffect(() => { apiFetch<{ subjects: Subject[] }>("/curriculum/subjects").then((r) => setSubjects(r.subjects)).catch(() => setError("Could not load subjects")); }, []);
  useEffect(() => {
    const query = new URLSearchParams(); if (subjectId) query.set("subjectId", subjectId); if (due) query.set("due", "true");
    apiFetch<{ flashcards: Flashcard[] }>(`/flashcards${query.size ? `?${query}` : ""}`).then((r) => { setCards(r.flashcards); setRevealed(false); }).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load flashcards"));
  }, [subjectId, due]);
  const card = cards[0];
  async function review(quality: number) {
    if (!card) return;
    try { await apiFetch(`/flashcards/${card.id}/review`, { method: "POST", body: JSON.stringify({ quality }) }); setCards((current) => current.slice(1)); setRevealed(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save review"); }
  }
  return <main className="mx-auto max-w-3xl space-y-5 py-4">
    <div><Link to="/" className="text-sm font-semibold text-brand hover:underline">← {t.back}</Link><h1 className="mt-2 text-2xl font-bold">{t.title}</h1><p className="text-sm text-slate-600">{t.intro}</p></div>
    <div className="flex flex-wrap items-center justify-between gap-3"><select aria-label="Subject" value={subjectId} onChange={(e) => setParams((old) => { const next = new URLSearchParams(old); e.target.value ? next.set("subjectId", e.target.value) : next.delete("subjectId"); return next; })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">{t.all}</option>{subjects.map((s) => <option key={s.id} value={s.id}>{pickLocalized(lang, s)}</option>)}</select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={due} onChange={(e) => setParams((old) => { const next = new URLSearchParams(old); e.target.checked ? next.delete("due") : next.set("due", "false"); return next; })} />{t.due}</label></div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!card ? <Card className="p-8 text-center text-slate-600">{t.empty}</Card> : <Card className="space-y-5 p-6 sm:p-9"><p className="text-right text-xs text-slate-500">{cards.length} left</p><div className="flex min-h-56 items-center justify-center rounded-2xl border border-brand/15 bg-brand-soft/40 p-6 text-center" aria-live="polite"><p className="text-xl font-semibold leading-relaxed">{revealed ? card.backText : card.frontText}</p></div>{!revealed ? <button onClick={() => setRevealed(true)} className="w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-hover">{t.flip}</button> : <><p className="text-center text-sm font-medium text-slate-600">{t.rate}</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{[0,1,2,3,4,5].map((quality) => <button key={quality} onClick={() => void review(quality)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:border-brand hover:bg-brand-soft" aria-label={`Recall quality ${quality}`}>{quality}<span className="block text-[10px] font-normal">{quality < 3 ? "Again" : quality < 5 ? "Good" : "Easy"}</span></button>)}</div></>}</Card>}
  </main>;
}
