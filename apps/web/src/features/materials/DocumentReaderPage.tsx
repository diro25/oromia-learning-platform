import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

interface Chunk {
  id: string;
  chunkIndex: number;
  headingPath: string | null;
  pageOrSlide: number | null;
  content: string;
}

interface DocInfo {
  id: string;
  subjectId: string;
  title: string;
  grade: number;
  pageCount: number | null;
}

export function DocumentReaderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [doc, setDoc] = useState<DocInfo | null>(null);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const limit = 8;

  useEffect(() => {
    if (!id) return;
    apiFetch<{ document: DocInfo }>(`/documents/${id}`).then((res) => setDoc(res.document));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (q.trim()) query.set("q", q.trim());
    apiFetch<{ total: number; chunks: Chunk[] }>(`/documents/${id}/chunks?${query.toString()}`).then(
      (res) => {
        setTotal(res.total);
        setChunks(res.chunks);
      }
    );
  }, [id, page, q]);

  if (!doc) return <div className="mx-auto max-w-4xl p-8 text-slate-600">{t.loading}</div>;

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/materials" className="text-sm font-semibold text-brand hover:underline">
            ← {t.materialsTitle}
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{doc.title}</h1>
        </div>

        <input
          type="search"
          placeholder={t.searchInsideDoc}
          value={q}
          onChange={(e) => {
            setPage(1);
            setQ(e.target.value);
          }}
          className="min-h-[40px] w-full rounded-[10px] border border-slate-300 bg-white px-3 py-1.5 text-sm sm:w-64"
        />
        <Button disabled={generating} onClick={async () => {
          setGenerating(true);
          setGenerationError("");
          try {
            await apiFetch("/flashcards/generate", { method: "POST", body: JSON.stringify({ documentId: doc.id, limit: 50 }) });
            navigate(`/flashcards?subjectId=${doc.subjectId}`);
          } catch (reason) {
            setGenerationError(reason instanceof Error ? reason.message : "Could not generate flashcards");
          } finally {
            setGenerating(false);
          }
        }}>{generating ? "Creating cards…" : "Make flashcards from this book"}</Button>
      </div>
      {generationError && <p role="alert" className="text-sm text-red-700">{generationError}</p>}

      <div className="space-y-4">
        {chunks.map((chunk) => (
          <Card key={chunk.id} className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand">
              {chunk.pageOrSlide && (
                <span className="rounded bg-brand-soft px-2 py-0.5">
                  {t.pageLabel} {chunk.pageOrSlide}
                </span>
              )}
              {chunk.headingPath && <span className="text-slate-600">{chunk.headingPath}</span>}
            </div>
            <p className="whitespace-pre-line text-base leading-relaxed text-slate-800">
              {chunk.content}
            </p>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          {t.prevPage}
        </Button>
        <span className="text-sm font-medium text-slate-600">
          {page} / {totalPages}
        </span>
        <Button
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          {t.nextPage}
        </Button>
      </div>
    </main>
  );
}


