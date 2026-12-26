import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";

type TutorMode = "learn" | "homework_help" | "hint" | "example";
type MessageRole = "student" | "tutor";

interface Citation {
  documentId: string;
  title: string;
  pageOrSlide: number | null;
  headingPath: string | null;
  verificationStatus: string;
  excerpt: string;
}

interface TutorMessage {
  id?: string;
  role: MessageRole;
  content: string;
  citations?: Citation[] | null;
  createdAt?: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  _count: { messages: number };
  messages: Array<{ content: string; role: string }>;
}

interface Quota {
  used: number;
  limit: number;
  remaining: number;
  tokensConsumed: number;
  resetsAt: string;
}

const copy = {
  EN: {
    title: "Your AI tutor",
    subtitle:
      "Learn from your Grade 7–8 books with patient, step-by-step help.",
    newChat: "New chat",
    history: "Recent conversations",
    emptyHistory: "Your conversations will appear here.",
    quota: "Daily messages",
    left: "left today",
    reset: "Resets",
    welcome: "What would you like to learn today?",
    welcomeHint:
      "Ask a question about your studies or uploaded learning materials.",
    input: "Ask your tutor a question…",
    send: "Send",
    sending: "Thinking…",
    mode: "Learning mode",
    modes: {
      learn: "Learn",
      homework_help: "Homework help",
      hint: "Hint",
      example: "Another example",
    },
    citation: "Study source",
    noQuota:
      "You have used today’s tutor messages. Come back tomorrow to keep learning.",
    blocked: "I couldn’t send that message. Please try again.",
    back: "Back to dashboard",
    newTitle: "New learning question",
  },
  OM: {
    title: "Barsiisaa AI kee",
    subtitle: "Kitaabota kee kutaa 7–8 irraa suuta suutaan baradhu.",
    newChat: "Mari'aa haaraa",
    history: "Mariilee dhihoo",
    emptyHistory: "Mariileen kee asitti mul’atu.",
    quota: "Ergaa guyyaa",
    left: "har’a hafe",
    reset: "Irra deebi’a",
    welcome: "Har’a maal barachuu barbaadda?",
    welcomeHint: "Gaaffii barnootaa ykn kitaaba olkaa’ame irratti gaafadhu.",
    input: "Barsiisaa kee gaafadhu…",
    send: "Ergi",
    sending: "Yaadaa jira…",
    mode: "Haala barnootaa",
    modes: {
      learn: "Baradhu",
      homework_help: "Gargaarsa hojii manaa",
      hint: "Qabxii",
      example: "Fakkeenya biraa",
    },
    citation: "Madda barnootaa",
    noQuota: "Ergaa barsiisaa har’aa hunda fayyadamteetta. Boru itti fufi.",
    blocked: "Ergaa erguun hin danda’amne. Maaloo irra deebi’i.",
    back: "Gara dashboard deebi’i",
    newTitle: "Gaaffii barnootaa haaraa",
  },
  AM: {
    title: "የእርስዎ AI አስተማሪ",
    subtitle: "ከ7ኛ–8ኛ ክፍል መጻሕፍትዎ በደረጃ በደረጃ ይማሩ።",
    newChat: "አዲስ ውይይት",
    history: "የቅርብ ውይይቶች",
    emptyHistory: "ውይይቶችዎ እዚህ ይታያሉ።",
    quota: "የዕለት መልዕክቶች",
    left: "ዛሬ ቀርተዋል",
    reset: "ይታደሳል",
    welcome: "ዛሬ ምን መማር ይፈልጋሉ?",
    welcomeHint: "ስለ ትምህርትዎ ወይም ስለ ጫኑት መጽሐፍ ይጠይቁ።",
    input: "አስተማሪዎን ይጠይቁ…",
    send: "ላክ",
    sending: "በማሰብ ላይ…",
    mode: "የመማሪያ ሁኔታ",
    modes: {
      learn: "ተማር",
      homework_help: "የቤት ሥራ እገዛ",
      hint: "ፍንጭ",
      example: "ሌላ ምሳሌ",
    },
    citation: "የትምህርት ምንጭ",
    noQuota: "የዛሬን የአስተማሪ መልዕክቶች ተጠቅመዋል። ነገ ይቀጥሉ።",
    blocked: "መልዕክቱን መላክ አልተቻለም። እንደገና ይሞክሩ።",
    back: "ወደ ዳሽቦርድ ተመለስ",
    newTitle: "አዲስ የትምህርት ጥያቄ",
  },
} as const;

export function TutorPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [searchParams] = useSearchParams();
  const text = copy[lang];
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [mode, setMode] = useState<TutorMode>("learn");
  const [draft, setDraft] = useState(() => searchParams.get("q") ?? "");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const [history, dailyQuota] = await Promise.all([
      apiFetch<{ conversations: ConversationSummary[] }>(
        "/tutor/conversations",
      ),
      apiFetch<Quota>("/tutor/quota"),
    ]);
    setConversations(history.conversations);
    setQuota(dailyQuota);
  }, []);

  useEffect(() => {
    refresh()
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : text.blocked),
      )
      .finally(() => setLoading(false));
  }, [refresh, text.blocked]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, sending]);

  async function openConversation(id: string) {
    setError("");
    try {
      const result = await apiFetch<{
        conversation: { id: string; messages: TutorMessage[] };
      }>(`/tutor/conversations/${id}`);
      setConversationId(result.conversation.id);
      setMessages(result.conversation.messages);
      setBlocked(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : text.blocked);
    }
  }

  function startNewChat() {
    setConversationId(null);
    setMessages([]);
    setDraft("");
    setError("");
    setBlocked(false);
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending || !quota?.remaining) return;

    setSending(true);
    setError("");
    setBlocked(false);
    setDraft("");
    setMessages((current) => [
      ...current,
      { role: "student", content: message },
    ]);
    try {
      const result = await apiFetch<{
        conversationId?: string;
        reply: string;
        citations: Citation[];
        blocked?: boolean;
      }>("/tutor/chat", {
        method: "POST",
        body: JSON.stringify({
          message,
          mode,
          ...(searchParams.get("subjectId") ? { subjectId: searchParams.get("subjectId") } : {}),
          ...(searchParams.get("documentId") ? { documentId: searchParams.get("documentId") } : {}),
          ...(conversationId ? { conversationId } : {}),
        }),
      });
      setMessages((current) => [
        ...current,
        { role: "tutor", content: result.reply, citations: result.citations },
      ]);
      setBlocked(Boolean(result.blocked));
      if (result.conversationId) setConversationId(result.conversationId);
      await refresh();
    } catch (err) {
      setMessages((current) => current.slice(0, -1));
      setDraft(message);
      setError(err instanceof Error ? err.message : text.blocked);
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl p-8 text-center text-slate-600">
        Loading tutor…
      </div>
    );
  }

  const usedPercent = quota?.limit
    ? Math.min(100, Math.round((quota.used / quota.limit) * 100))
    : 0;

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="text-sm font-semibold text-brand hover:underline"
          >
            ← {text.back}
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {text.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{text.subtitle}</p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-brand/15 bg-white px-4 py-3 shadow-sm">
          <div
            className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-lg"
            aria-hidden="true"
          >
            ✦
          </div>
          <div className="min-w-36">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-slate-800">{text.quota}</span>
              <span className="font-bold text-brand">
                {quota?.remaining ?? 0}/{quota?.limit ?? 0}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {quota?.remaining ?? 0} {text.left}
            </p>
          </div>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="grid min-h-[68vh] gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <Button className="w-full" onClick={startNewChat}>
            ＋ {text.newChat}
          </Button>
          <Card className="!p-3">
            <h2 className="px-2 pb-3 pt-1 text-xs font-bold uppercase tracking-wider text-slate-500">
              {text.history}
            </h2>
            <div className="max-h-[54vh] space-y-1 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="px-2 py-3 text-sm text-slate-500">
                  {text.emptyHistory}
                </p>
              ) : (
                conversations.map((conversation) => (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => void openConversation(conversation.id)}
                    className={`w-full rounded-lg px-3 py-2.5 text-left transition hover:bg-brand-soft ${conversation.id === conversationId ? "bg-brand-soft" : ""}`}
                  >
                    <span className="block truncate text-sm font-semibold text-slate-800">
                      {conversation.title}
                    </span>
                    <span className="mt-1 block truncate text-xs text-slate-500">
                      {conversation.messages[0]?.content ??
                        `${conversation._count.messages} messages`}
                    </span>
                  </button>
                ))
              )}
            </div>
          </Card>
          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {text.mode}
            </p>
            <select
              aria-label={text.mode}
              value={mode}
              onChange={(event) => setMode(event.target.value as TutorMode)}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              {(Object.keys(text.modes) as TutorMode[]).map((key) => (
                <option key={key} value={key}>
                  {text.modes[key]}
                </option>
              ))}
            </select>
          </Card>
        </aside>

        <Card className="flex min-h-[68vh] flex-col !p-0">
          <div
            ref={scrollRef}
            className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-7"
          >
            {messages.length === 0 ? (
              <div className="grid min-h-[48vh] place-items-center text-center">
                <div className="max-w-md">
                  <div
                    className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-soft text-3xl text-brand"
                    aria-hidden="true"
                  >
                    ✦
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {text.welcome}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {text.welcomeHint}
                  </p>
                  {user?.profile?.grade && (
                    <p className="mt-4 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                      Grade {user.profile.grade}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <article
                  key={message.id ?? `${message.role}-${index}`}
                  className={`flex ${message.role === "student" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[78%] ${message.role === "student" ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-slate-50 text-slate-800 ring-1 ring-slate-200"}`}
                  >
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {message.content}
                    </p>
                    {message.role === "tutor" &&
                      message.citations &&
                      message.citations.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                          {message.citations.map((citation, citationIndex) => (
                            <div
                              key={`${citation.documentId}-${citationIndex}`}
                              className="rounded-lg bg-white/80 px-3 py-2 text-xs"
                            >
                              <p className="font-semibold text-brand">
                                {text.citation}: {citation.title}
                              </p>
                              <p className="mt-0.5 text-slate-500">
                                {citation.headingPath &&
                                  `${citation.headingPath} · `}
                                {citation.pageOrSlide
                                  ? `Page / slide ${citation.pageOrSlide} · `
                                  : ""}
                                {citation.verificationStatus === "CURRICULUM"
                                  ? "Verified curriculum"
                                  : "Your material"}
                              </p>
                              <p className="mt-1 line-clamp-3 text-slate-600">
                                {citation.excerpt}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                  </div>
                </article>
              ))
            )}
            {sending && (
              <p className="text-sm text-slate-500">{text.sending}</p>
            )}
            {blocked && (
              <p className="text-xs text-amber-700">
                Your message was redirected to a safe learning topic.
              </p>
            )}
          </div>

          <form
            onSubmit={sendMessage}
            className="border-t border-slate-200 bg-white p-4 sm:p-5"
          >
            {!quota?.remaining && (
              <p className="mb-3 text-sm text-amber-800">{text.noQuota}</p>
            )}
            <div className="flex items-end gap-3">
              <label htmlFor="tutor-message" className="sr-only">
                {text.input}
              </label>
              <textarea
                id="tutor-message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={text.input}
                maxLength={4000}
                rows={2}
                disabled={!quota?.remaining || sending}
                className="max-h-36 min-h-12 flex-1 resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm leading-relaxed focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-60"
              />
              <Button
                type="submit"
                disabled={!draft.trim() || sending || !quota?.remaining}
                className="min-h-12 px-5"
              >
                {sending ? text.sending : text.send}
              </Button>
            </div>
            <p className="mt-2 text-right text-[11px] text-slate-400">
              {draft.length}/4000 · Grade {user?.profile?.grade ?? "—"}
            </p>
          </form>
        </Card>
      </div>
    </main>
  );
}
