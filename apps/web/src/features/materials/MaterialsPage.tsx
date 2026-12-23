import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Input } from "../../components/Input";
import { pickLocalized, useI18n, type LangCode } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";

interface SubjectOption {
  id: string;
  nameOm: string;
  nameEn: string;
  nameAm: string;
}

interface DocumentItem {
  id: string;
  title: string;
  grade: number;
  language: LangCode;
  processingStatus: "PENDING" | "EXTRACTING" | "CHUNKING" | "READY" | "FAILED";
  pageCount: number | null;
  errorMessage: string | null;
  subject: SubjectOption | null;
  _count: { chunks: number };
}

export function MaterialsPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [searchParams] = useSearchParams();

  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const initialGrade = Number(
    searchParams.get("grade") ?? user?.profile?.grade ?? 7,
  );
  const [grade, setGrade] = useState<number>(initialGrade);
  const [subjectId, setSubjectId] = useState(
    searchParams.get("subjectId") ?? "",
  );
  const [docLang, setDocLang] = useState<LangCode>(lang);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const fetchDocs = async (q = search) => {
    const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    const res = await apiFetch<{ documents: DocumentItem[] }>(
      `/documents${query}`,
    );
    setDocs(res.documents);
  };

  useEffect(() => {
    Promise.all([
      fetchDocs(""),
      apiFetch<{ subjects: SubjectOption[] }>(
        `/curriculum/subjects?grade=${grade}`,
      ).then((r) => setSubjects(r.subjects)),
    ]).finally(() => setLoading(false));
  }, [grade]);

  // Poll while any document is still processing
  useEffect(() => {
    const hasPending = docs.some((d) =>
      ["PENDING", "EXTRACTING", "CHUNKING"].includes(d.processingStatus),
    );
    if (!hasPending) return;
    const timer = setInterval(() => {
      void fetchDocs();
    }, 2000);
    return () => clearInterval(timer);
  }, [docs, search]);

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title);
      form.append("grade", String(grade));
      form.append("language", docLang);
      if (subjectId) form.append("subjectId", subjectId);

      await apiFetch("/documents/upload", { method: "POST", body: form });
      setTitle("");
      setFile(null);
      const inputEl = document.getElementById(
        "doc-file-input",
      ) as HTMLInputElement | null;
      if (inputEl) inputEl.value = "";
      await fetchDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function onDelete(id: string) {
    await apiFetch(`/documents/${id}`, { method: "DELETE" });
    await fetchDocs();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div>
        <Link
          to="/"
          className="text-sm font-semibold text-brand hover:underline"
        >
          ← {t.backToDashboard}
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          {t.materialsTitle}
        </h1>
        <p className="text-sm text-slate-600">{t.materialsDesc}</p>
      </div>

      {/* Upload Form */}
      <Card>
        <h2 className="mb-4 text-lg font-bold text-slate-900">{t.uploadDoc}</h2>
        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={onUpload} className="grid gap-4 sm:grid-cols-2">
          <Input
            id="docTitle"
            label={t.docTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-slate-700">
              {t.selectSubject}
            </span>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-2"
            >
              <option value="">—</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {pickLocalized(lang, s)}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-slate-700">
              {t.grade}
            </span>
            <select
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-2"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((g) => (
                <option key={g} value={g}>
                  {t.grade} {g}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-slate-700">
              {t.language}
            </span>
            <select
              value={docLang}
              onChange={(e) => setDocLang(e.target.value as LangCode)}
              className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-2"
            >
              <option value="OM">Afaan Oromoo</option>
              <option value="EN">English</option>
              <option value="AM">አማርኛ</option>
            </select>
          </label>

          <label className="block space-y-1.5 sm:col-span-2">
            <span className="block text-sm font-medium text-slate-700">
              {t.chooseFile}
            </span>
            <input
              id="doc-file-input"
              type="file"
              accept=".pdf,.docx,.pptx"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-[10px] border border-slate-300 bg-white p-2 text-sm"
              required
            />
          </label>

          <div className="sm:col-span-2">
            <Button type="submit" disabled={uploading || !file}>
              {uploading ? t.uploading : t.uploadDoc}
            </Button>
          </div>
        </form>
      </Card>

      {/* Library List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">
            {t.materialsTitle}
          </h2>
          <input
            type="search"
            placeholder={t.searchDocs}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              void fetchDocs(e.target.value);
            }}
            className="min-h-[40px] w-full rounded-[10px] border border-slate-300 bg-white px-3 py-1.5 text-sm sm:w-64"
          />
        </div>

        {loading ? (
          <p className="text-sm text-slate-600">{t.loading}</p>
        ) : docs.length === 0 ? (
          <Card>
            <p className="text-sm text-slate-600">{t.noDocsYet}</p>
          </Card>
        ) : (
          <div className="grid gap-3">
            {docs.map((doc) => {
              const isReady = doc.processingStatus === "READY";
              const isFailed = doc.processingStatus === "FAILED";
              return (
                <Card
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{doc.title}</h3>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          isReady
                            ? "bg-brand-soft text-brand"
                            : isFailed
                              ? "bg-red-50 text-red-700"
                              : "bg-accent-soft text-amber-900"
                        }`}
                      >
                        {isReady
                          ? t.statusReady
                          : isFailed
                            ? t.statusFailed
                            : t.statusProcessing}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {t.grade} {doc.grade}
                      {doc.subject
                        ? ` • ${pickLocalized(lang, doc.subject)}`
                        : ""}
                      {doc.pageCount ? ` • ${doc.pageCount} ${t.pages}` : ""}
                      {isReady ? ` • ${doc._count.chunks} ${t.chunks}` : ""}
                    </p>
                    {isFailed && doc.errorMessage && (
                      <p className="text-xs text-red-600">{doc.errorMessage}</p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {isReady && (
                      <Link
                        to={`/materials/${doc.id}`}
                        className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                      >
                        {t.openReader}
                      </Link>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => onDelete(doc.id)}
                      className="min-h-[38px] px-3 py-1.5 text-sm"
                    >
                      {t.deleteDoc}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
