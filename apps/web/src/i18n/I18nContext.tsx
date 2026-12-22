import { createContext, useContext, useState, type ReactNode } from "react";

export type LangCode = "OM" | "EN" | "AM";

const translations = {
  OM: {
    appName: "Barnoota Oromiyaa",
    tagline: "Gargaaraa barnootaa kutaa 1–8",
    welcome: "Baga nagaan dhuftan",
    loginTitle: "Seeni",
    registerTitle: "Galmaa’i",
    username: "Maqaa fayyadamaa",
    password: "Jecha iccitii",
    grade: "Kutaa",
    language: "Afaan barnootaa",
    guardianEmail: "Imeelii maatii ykn guddiftuu (Kutaa 1–6)",
    noAccount: "Akkaawuntii hin qabduu?",
    hasAccount: "Dursee galmoofteettaa?",
    logout: "Ba’i",
    statusActive: "Akkaawuntiin mirkanaa’eera",
    consentPending: "Mirkaneessi maatii/guddiftuu eegamaa jira.",
    verifyConsentDev: "Mirkaneessa Maatii Mirkaneessi (Qormaata Dev)",
    phaseReady: "Boqonnaan 1 xumurameera — Boqonnaa 2 (Dashboard fi Barnoota) itti aanee dhufa.",
    loading: "Fe’amaa jira...",
  },
  EN: {
    appName: "Oromia Learning",
    tagline: "Learning companion for Grades 1–8",
    welcome: "Welcome",
    loginTitle: "Sign In",
    registerTitle: "Create Account",
    username: "Username",
    password: "Password",
    grade: "Grade",
    language: "Learning language",
    guardianEmail: "Parent or guardian email (Grades 1–6)",
    noAccount: "Need an account?",
    hasAccount: "Already registered?",
    logout: "Log out",
    statusActive: "Account active",
    consentPending: "Waiting for parent/guardian consent verification.",
    verifyConsentDev: "Verify Guardian Consent (Dev Test)",
    phaseReady: "Phase 1 foundation is complete — ready for Phase 2 (Dashboard & Subjects).",
    loading: "Loading...",
  },
  AM: {
    appName: "የኦሮሚያ ትምህርት",
    tagline: "ከ1ኛ–8ኛ ክፍል የትምህርት ረዳት",
    welcome: "እንኳን ደህና መጡ",
    loginTitle: "ግባ",
    registerTitle: "ተመዝገብ",
    username: "የተጠቃሚ ስም",
    password: "የይለፍ ቃል",
    grade: "ክፍል",
    language: "የትምህርት ቋንቋ",
    guardianEmail: "የወላጅ ወይም የአሳዳጊ ኢሜይል (ከ1ኛ–6ኛ ክፍል)",
    noAccount: "መለያ የለዎትም?",
    hasAccount: "ቀደም ብለው ተመዝግበዋል?",
    logout: "ውጣ",
    statusActive: "መለያው ተረጋግጧል",
    consentPending: "የወላጅ/አሳዳጊ ፈቃድ ማረጋገጫ በመጠባበቅ ላይ ነው።",
    verifyConsentDev: "የወላጅ ፈቃድ አረጋግጥ (Dev Test)",
    phaseReady: "ምዕራፍ 1 ተጠናቋል — ለምዕራፍ 2 (ዳሽቦርድ እና ትምህርቶች) ዝግጁ ነው።",
    loading: "በመጫን ላይ...",
  },
} as const;

interface I18nValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  t: (typeof translations)[LangCode];
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => {
    const saved = localStorage.getItem("bariisaa_lang");
    return saved === "EN" || saved === "AM" ? saved : "OM";
  });

  const setLang = (next: LangCode) => {
    localStorage.setItem("bariisaa_lang", next);
    setLangState(next);
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}