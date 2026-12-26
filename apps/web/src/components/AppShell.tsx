import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { useI18n, type LangCode } from "../i18n/I18nContext";

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const navItems = [
    { to: "/", label: t.navDashboard, match: (path: string) => path === "/" || path.startsWith("/subjects") },
    { to: "/materials", label: t.navBooks, match: (path: string) => path.startsWith("/materials") },
    { to: "/tutor", label: t.navTutor, match: (path: string) => path.startsWith("/tutor") },
    { to: "/quizzes", label: t.navQuizzes, match: (path: string) => path.startsWith("/quizzes") },
    { to: "/flashcards", label: t.navFlashcards, match: (path: string) => path.startsWith("/flashcards") },
    { to: "/analytics", label: t.navAnalytics, match: (path: string) => path.startsWith("/analytics") || path.startsWith("/planner") },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAF8] pb-20 md:pb-8">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-6">
            <Link to="/" className="truncate text-lg font-bold tracking-tight text-brand">{t.appName}</Link>
            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const active = item.match(pathname);
                return <Link key={item.to} to={item.to} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${active ? "bg-brand-soft text-brand" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>{item.label}</Link>;
              })}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {(["OM", "EN", "AM"] as LangCode[]).map((code) => (
              <button key={code} type="button" onClick={() => setLang(code)} className={`cursor-pointer rounded-md px-2 py-1 text-xs font-semibold ${lang === code ? "bg-brand text-white" : "border border-slate-200 bg-white text-slate-700"}`}>{code}</button>
            ))}
            <button type="button" onClick={() => void logout()} className="cursor-pointer rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">{t.logout}</button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-5">{children}</div>
      <nav aria-label={t.navDashboard} className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-slate-200 bg-white md:hidden">
        {navItems.map((item) => {
          const active = item.match(pathname);
          return <Link key={item.to} to={item.to} className={`flex min-h-[56px] items-center justify-center px-1 text-center text-xs font-semibold ${active ? "border-t-2 border-brand bg-brand-soft/50 text-brand" : "text-slate-600"}`}>{item.label}</Link>;
        })}
      </nav>
    </div>
  );
}
