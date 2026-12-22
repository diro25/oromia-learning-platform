// apps/web/src/features/auth/RegisterPage.tsx
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Input } from "../../components/Input";
import { useI18n, type LangCode } from "../../i18n/I18nContext";
import { useAuth } from "./AuthContext";

export function RegisterPage() {
  const { t, lang, setLang } = useI18n();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [grade, setGrade] = useState(5);
  const [preferredLanguage, setPreferredLanguage] = useState<LangCode>(lang);
  const [guardianEmail, setGuardianEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register({
        username,
        password,
        grade,
        preferredLanguage,
        guardianEmail: grade <= 6 ? guardianEmail : undefined,
      });
      setLang(preferredLanguage);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <Card>
        <h1 className="text-2xl font-bold text-brand">{t.registerTitle}</h1>
        <p className="mb-6 text-sm text-slate-600">{t.tagline}</p>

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
            minLength={3}
            required
          />
          <Input
            id="password"
            type="password"
            label={t.password}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />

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
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LangCode)}
              className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-2"
            >
              <option value="OM">Afaan Oromoo</option>
              <option value="EN">English</option>
              <option value="AM">አማርኛ</option>
            </select>
          </label>

          {grade <= 6 && (
            <Input
              id="guardianEmail"
              type="email"
              label={t.guardianEmail}
              value={guardianEmail}
              onChange={(e) => setGuardianEmail(e.target.value)}
              required
            />
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {t.registerTitle}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          {t.hasAccount}{" "}
          <Link to="/login" className="font-semibold text-brand underline">
            {t.loginTitle}
          </Link>
        </p>
      </Card>
    </div>
  );
}
