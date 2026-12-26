import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "../../components/AppShell";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Input } from "../../components/Input";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

interface SubjectOption {
  id: string;
  nameOm: string;
  nameEn: string;
  nameAm: string;
}

interface DocOption {
  id: string;
  title: string;
  status?: string;
  processingStatus?: string;
}

interface FlashcardItem {
  id: string;
  subjectId: string;
  frontText: string;
  backText: string;
  hint: string | null;
  reviewStates: Array<{ intervalDays: number; nextReviewAt: string }>;
}

export function FlashcardsPage() {
  const { t, lang } = useI18n();

  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [docs, setDocs] = useState<DocOption[]>([]);

  const [dueOnly, setDueOnly] = useState(true);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [subjectId, setSubjectId] = useState("");
  const [frontText, setFrontText] = useState("");
  const [backText, setBackText] = useState("");
  const [docId, setDocId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadCards = async (onlyDue = dueOnly) => {
    const res = await apiFetch<{ flashcards: FlashcardItem[] }>(`/flashcards?due=${onlyDue}`);
    setCards(res.flashcards);
    setIndex(0);
    setFlipped(false);
  };

  useEffect(() => {
    Promise.allSettled([
      loadCards(true),
      apiFetch<{ subjects: SubjectOption[] }>("/curriculum/subjects").then((r) => {
        setSubjects(r.subjects);
        if (r.subjects[0]) setSubjectId(r.subjects[0].id);
      }),
      apiFetch<{ documents?: DocOption[]; learningDocuments?: DocOption[] }>("/documents").then((r) => {
        const ready = (r.documents ?? r.learningDocuments ?? []).filter(
          (d) => (d.status ?? d.processingStatus) === "READY"
        );
        setDocs(ready);
        if (ready[0]) setDocId(ready[0].id);
      }),
    ]);
  }, []);

  async function submitReview(quality: 1 | 3 | 4 | 5) {
    const card = cards[index];
    if (!card || busy) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ review: { intervalDays: number } }>(`/flashcards/${card.id}/review`, {
        method: "POST",
        body: JSON.stringify({ quality }),
      });
      setMessage(`${t.nextReviewIn} ${res.review.intervalDays} ${t.daysWord}`);
      setFlipped(false);
      if (dueOnly) {
        const remaining = cards.filter((c) => c.id !== card.id);
        setCards(remaining);
        setIndex(0);
      } else {
        setIndex((i) => (i + 1 < cards.length ? i + 1 : 0));
      }
    } finally {
      setBusy(false);
    }
  }

  async function onCreateCard(e: FormEvent) {
    e.preventDefault();
    if (!subjectId) return;
    setBusy(true);
    setMessage("");
    try {
      await apiFetch("/flashcards", {
        method: "POST",
        body: JSON.stringify({ subjectId, frontText, backText, language: lang }),
      });
      setFrontText("");
      setBackText("");
      await loadCards();
    } finally {
      setBusy(false);
    }
  }

  async function onGenerateFromBook() {
    if (!docId || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const res = await apiFetch<{ createdCount: number }>("/flashcards/generate", {
        method: "POST",
        body: JSON.stringify({ documentId: docId, limit: 8 }),
      });
      setMessage(`+${res.createdCount} ${t.navFlashcards}`);
      await loadCards();
    } finally {
      setBusy(false);
    }
  }

  const currentCard = cards[index];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.flashcardsTitle}</h1>
            <p className="text-sm text-slate-600">{t.flashcardsDesc}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setDueOnly(true);
                void loadCards(true);
              }}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                dueOnly ? "bg-brand text-white" : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              {t.dueCards}
            </button>
            <button
              type="button"
              onClick={() => {
                setDueOnly(false);
                void loadCards(false);
              }}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                !dueOnly ? "bg-brand text-white" : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              {t.allCards}
            </button>
          </div>
        </div>

        {message && (
          <Card className="border-emerald-200 bg-brand-soft py-3 text-sm font-semibold text-brand">
            {message}
          </Card>
        )}

        {/* Flip Card Player */}
        <Card className="space-y-4">
          {!currentCard ? (
            <p className="py-8 text-center text-sm text-slate-600">{t.noFlashcardsDue}</p>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>
                  {index + 1} / {cards.length}
                </span>
                <span>{flipped ? t.cardBack : t.cardFront}</span>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="min-h-[180px] w-full cursor-pointer rounded-xl border-2 border-dashed border-brand/40 bg-brand-soft/30 p-6 text-center transition hover:bg-brand-soft/60"
              >
                <p className="text-lg font-semibold text-slate-900">
                  {flipped ? currentCard.backText : currentCard.frontText}
                </p>
                <p className="mt-3 text-xs text-slate-500">{t.tapToFlip}</p>
              </button>

              {flipped && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Button variant="secondary" disabled={busy} onClick={() => submitReview(1)} className="text-xs">
                    {t.recallForgot}
                  </Button>
                  <Button variant="secondary" disabled={busy} onClick={() => submitReview(3)} className="text-xs">
                    {t.recallHard}
                  </Button>
                  <Button disabled={busy} onClick={() => submitReview(4)} className="text-xs">
                    {t.recallGood}
                  </Button>
                  <Button disabled={busy} onClick={() => submitReview(5)} className="text-xs">
                    {t.recallEasy}
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>

        {/* Generate from Book + Create Manually */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t.generateFromBook}</h2>
            {docs.length === 0 ? (
              <p className="text-sm text-slate-600">{t.noDocsYet}</p>
            ) : (
              <>
                <select
                  value={docId}
                  onChange={(e) => setDocId(e.target.value)}
                  className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3 text-sm"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
                <Button onClick={onGenerateFromBook} disabled={busy || !docId} className="w-full text-sm">
                  {t.generateFromBook}
                </Button>
              </>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t.createFlashcard}</h2>
            <form onSubmit={onCreateCard} className="space-y-3">
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3 text-sm"
                required
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {pickLocalized(lang, s)}
                  </option>
                ))}
              </select>
              <Input
                id="frontText"
                label={t.cardFront}
                value={frontText}
                onChange={(e) => setFrontText(e.target.value)}
                required
              />
              <Input
                id="backText"
                label={t.cardBack}
                value={backText}
                onChange={(e) => setBackText(e.target.value)}
                required
              />
              <Button type="submit" disabled={busy} className="w-full text-sm">
                {t.createFlashcard}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
