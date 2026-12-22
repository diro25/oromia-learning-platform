import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { useI18n } from "../../i18n/I18nContext";
import { useAuth } from "../auth/AuthContext";

export function Phase1HomePage() {
  const { t } = useI18n();
  const { user, devConsentToken, verifyDevConsent, logout } = useAuth();

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-10">
      <Card>
        <h1 className="text-2xl font-bold text-brand">{t.appName}</h1>
        <p className="mt-2 text-slate-600">{t.tagline}</p>

        {user && (
          <div className="mt-6 space-y-4">
            <p className="text-slate-800">
              {t.username}: <strong>{user.username}</strong>
            </p>

            {devConsentToken && (
              <Button type="button" onClick={verifyDevConsent}>
                Verify guardian consent
              </Button>
            )}

            <Button type="button" variant="secondary" onClick={logout}>
              {t.logout}
            </Button>
          </div>
        )}
      </Card>
    </main>
  );
}
