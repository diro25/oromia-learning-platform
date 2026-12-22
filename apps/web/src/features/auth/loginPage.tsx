// apps/web/src/features/auth/LoginPage.tsx
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Input } from "../../components/Input";
import { useI18n, type LangCode } from "../../i18n/I18nContext";
import { useAuth } from "./AuthContext";

export function LoginPage() {
  const { t, lang, setLang } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <div className="mb-4 flex justify-end gap-2">
        {(["OM", "EN", "AM"] as LangCode[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${
              lang === code
                ? "bg-brand text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {code === "OM"
              ? "Afaan Oromoo"
              : code === "AM"
                ? "አማርኛ"
                : "English"}
          </button>
        ))}
      </div>

      <Card>
        <h1 className="text-2xl font-bold text-brand">{t.appName}</h1>
        <p className="mb-6 text-sm text-slate-600">{t.tagline}</p>
        <h2 className="mb-4 text-lg font-semibold">{t.loginTitle}</h2>

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            id="username"
            label={t.username}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <Input
            id="password"
            type="password"
            label={t.password}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" className="w-full" disabled={submitting}>
            {t.loginTitle}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          {t.noAccount}{" "}
          <Link to="/register" className="font-semibold text-brand underline">
            {t.registerTitle}
          </Link>
        </p>
      </Card>
    </div>
  );
}
