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
    loading: "Fe’amaa jira...",
    dailyGoal: "Kaayyoo Guyyaa",
    minutesToday: "daqiiqaa har’aa",
    continueLearning: "Barnoota Itti Fufi",
    resumeTopic: "Mata-duree Bani",
    mySubjects: "Gosa Barnootaa Koo",
    units: "Boqonnaa",
    topicsDone: "mata-duree xumurame",
    recentActivity: "Sochii Dhihoo",
    noActivityYet:
      "Sochiin barnootaa har’aa hin jiru. Gosa barnootaa tokko filadhu!",
    backToDashboard: "Gara Dashboard Deebi’i",
    noUnitsYet:
      "Boqonnaawwan gosa barnootaa kanaa Boqonnaa 3 (PDF/Syllabus) irratti dabalamu.",
    markInProgress: "Barachaa Jira (+10 daq)",
    markCompleted: "Xumurameera",
    completed: "Xumurame",
    inProgress: "Adeemsa Irra",
    notStarted: "Hin Jalqabamne",
    verifiedOeb: "Sirna Barnootaa Oromiyaa (OEB)",
    examPrepTag: "Qophii Qorumsa Kutaa 8ffaa",
    materialsTitle: "Kitaabota fi Barruulee",
    materialsDesc: "Kitaaba ykn barruu PDF, DOCX, ykn PPTX olkaa’ii dubbisi.",
    uploadDoc: "Barruu Olkaa’i",
    docTitle: "Mata-duree barruu",
    selectSubject: "Gosa barnootaa (filannoo)",
    chooseFile: "Faayila filadhu (PDF, DOCX, PPTX — hanga 10 MB)",
    uploading: "Olkaa’amaa jira...",
    searchDocs: "Barbaadi...",
    noDocsYet: "Barruun olkaa’ame hin jiru.",
    openReader: "Dubbisi",
    deleteDoc: "Haqi",
    pages: "fuula",
    chunks: "kutaalee",
    statusReady: "Qophaa’eera",
    statusFailed: "Hin milkoofne",
    statusProcessing: "Qopheessaa jira...",
    searchInsideDoc: "Barruu keessaa barbaadi...",
    prevPage: "Duubatti",
    nextPage: "Itti aanu",
    pageLabel: "Fuula / Slide",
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
    loading: "Loading...",
    dailyGoal: "Daily Learning Goal",
    minutesToday: "min today",
    continueLearning: "Continue Learning",
    resumeTopic: "Open Topic",
    mySubjects: "My Subjects",
    units: "Units",
    topicsDone: "topics completed",
    recentActivity: "Recent Activity",
    noActivityYet:
      "No study activity yet today. Pick a subject below to begin!",
    backToDashboard: "Back to Dashboard",
    noUnitsYet:
      "Chapters for this subject will be added in Phase 3 via verified PDF/syllabus ingestion.",
    markInProgress: "Study (+10 min)",
    markCompleted: "Mark Completed",
    completed: "Completed",
    inProgress: "In Progress",
    notStarted: "Not Started",
    verifiedOeb: "Verified Oromia Curriculum (OEB)",
    examPrepTag: "Grade 8 Regional Exam Track",
    materialsTitle: "Learning Materials",
    materialsDesc:
      "Upload PDF, DOCX, or PPTX study materials for low-data reading.",
    uploadDoc: "Upload Material",
    docTitle: "Document title",
    selectSubject: "Subject (optional)",
    chooseFile: "Choose file (PDF, DOCX, PPTX — max 10 MB)",
    uploading: "Uploading...",
    searchDocs: "Search materials...",
    noDocsYet: "No study materials uploaded yet.",
    openReader: "Read",
    deleteDoc: "Delete",
    pages: "pages",
    chunks: "sections",
    statusReady: "Ready",
    statusFailed: "Failed",
    statusProcessing: "Processing...",
    searchInsideDoc: "Search inside document...",
    prevPage: "Previous",
    nextPage: "Next",
    pageLabel: "Page / Slide",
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
    loading: "በመጫን ላይ...",
    dailyGoal: "የዕለት ትምህርት ግብ",
    minutesToday: "ደቂቃ ዛሬ",
    continueLearning: "ትምህርትዎን ይቀጥሉ",
    resumeTopic: "ርዕሱን ክፈት",
    mySubjects: "የትምህርት ዓይነቶቼ",
    units: "ምዕራፎች",
    topicsDone: "ርዕሶች ተጠናቀዋል",
    recentActivity: "የቅርብ ጊዜ እንቅስቃሴ",
    noActivityYet: "ዛሬ ምንም እንቅስቃሴ የለም። ለመጀመር ከታች አንድ ትምህርት ይምረጡ!",
    backToDashboard: "ወደ ዳሽቦርድ ተመለስ",
    noUnitsYet: "የዚህ ትምህርት ምዕራፎች በምዕራፍ 3 (PDF/Syllabus) ይጨመራሉ።",
    markInProgress: "አጥና (+10 ደቂቃ)",
    markCompleted: "ተጠናቋል",
    completed: "ተጠናቋል",
    inProgress: "በሂደት ላይ",
    notStarted: "አልተጀመረም",
    verifiedOeb: "የኦሮሚያ ትምህርት ቢሮ ሥርዓተ ትምህርት",
    examPrepTag: "የ8ኛ ክፍል ክልላዊ ፈተና ዝግጅት",
    materialsTitle: "የመማሪያ መጻሕፍት እና ሰነዶች",
    materialsDesc: "PDF፣ DOCX ወይም PPTX የጥናት ሰነዶችን ይጫኑ እና ያንብቡ።",
    uploadDoc: "ሰነድ ጫን",
    docTitle: "የሰነዱ ርዕስ",
    selectSubject: "የትምህርት ዓይነት (አማራጭ)",
    chooseFile: "ፋይል ይምረጡ (PDF, DOCX, PPTX — እስከ 10 MB)",
    uploading: "በመጫን ላይ...",
    searchDocs: "ፈልግ...",
    noDocsYet: "ገና ምንም የመማሪያ ሰነድ አልተጫነም።",
    openReader: "አንብብ",
    deleteDoc: "ሰርዝ",
    pages: "ገጾች",
    chunks: "ክፍሎች",
    statusReady: "ዝግጁ",
    statusFailed: "አልተሳካም",
    statusProcessing: "በማዘጋጀት ላይ...",
    searchInsideDoc: "በሰነዱ ውስጥ ፈልግ...",
    prevPage: "ቀዳሚ",
    nextPage: "ቀጣይ",
    pageLabel: "ገጽ / Slide",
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

export function pickLocalized(
  lang: LangCode,
  item: {
    nameOm?: string;
    nameEn?: string;
    nameAm?: string;
    titleOm?: string;
    titleEn?: string;
    titleAm?: string;
  },
) {
  if (lang === "AM")
    return item.nameAm ?? item.titleAm ?? item.nameEn ?? item.titleEn ?? "";
  if (lang === "EN")
    return item.nameEn ?? item.titleEn ?? item.nameOm ?? item.titleOm ?? "";
  return item.nameOm ?? item.titleOm ?? item.nameEn ?? item.titleEn ?? "";
}
