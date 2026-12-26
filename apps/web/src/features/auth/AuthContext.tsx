import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { LangCode } from "../../i18n/I18nContext";
import { apiFetch, setAccessToken } from "../../lib/api";

export interface StudentUser {
  id: string;
  username: string;
  status: "PENDING_GUARDIAN_CONSENT" | "ACTIVE" | "SUSPENDED";
  profile: {
    userId: string;
    grade: number;
    preferredLanguage: LangCode;
    guardianEmail: string | null;
    guardianConsentVerifiedAt: string | null;
  } | null;
}

interface AuthResponse {
  accessToken: string;
  user: StudentUser;
  devConsentToken?: string;
}

interface AuthValue {
  user: StudentUser | null;
  loading: boolean;
  devConsentToken: string | null;
  login: (username: string, password: string) => Promise<void>;
  register: (payload: {
    username: string;
    password: string;
    grade: number;
    preferredLanguage: LangCode;
    guardianEmail?: string;
  }) => Promise<void>;
  verifyDevConsent: () => Promise<void>;
  updateProfile: (payload: { grade?: number; dailyGoalMinutes?: number }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [devConsentToken, setDevConsentToken] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AuthResponse>("/auth/refresh", { method: "POST" }, false)
      .then((res) => {
        setAccessToken(res.accessToken);
        setUser(res.user);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (username: string, password: string) => {
    const res = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    setDevConsentToken(null);
  };

  const register = async (payload: {
    username: string;
    password: string;
    grade: number;
    preferredLanguage: LangCode;
    guardianEmail?: string;
  }) => {
    const res = await apiFetch<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    setDevConsentToken(res.devConsentToken ?? null);
  };

  const verifyDevConsent = async () => {
    if (!devConsentToken) return;
    await apiFetch(`/auth/guardian-consent/${devConsentToken}`, { method: "POST" });
    const me = await apiFetch<{ user: StudentUser }>("/students/me");
    setUser(me.user);
    setDevConsentToken(null);
  };

  const updateProfile = async (payload: { grade?: number; dailyGoalMinutes?: number }) => {
    const response = await apiFetch<{ profile: StudentUser["profile"] }>("/students/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    setUser((current) => current ? { ...current, profile: response.profile } : current);
  };

  const logout = async () => {
    await apiFetch("/auth/logout", { method: "POST" });
    setAccessToken(null);
    setUser(null);
    setDevConsentToken(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, devConsentToken, login, register, verifyDevConsent, updateProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
