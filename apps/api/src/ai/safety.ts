import type { Language } from "../generated/prisma/client.js";

const PHONE_REGEX = /(?:\+?251|0)[79]\d{8}\b/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const UNSAFE_PATTERNS = [
  /\b(suicide|kill myself|self[- ]harm|how to make a bomb|how do i make a bomb)\b/i,
  /\b(porn|nude|explicit sex)\b/i,
];

export function scrubPii(text: string): string {
  return text
    .replace(PHONE_REGEX, "[phone-removed]")
    .replace(EMAIL_REGEX, "[email-removed]");
}

export function isUnsafeForMinor(text: string): boolean {
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}

export function getSafetyRedirectMessage(language: Language): string {
  if (language === "AM") {
    return "ይህንን ርዕስ መወያየት አልችልም። እባክዎ ስለ ትምህርትዎ እንነጋገር፤ እርዳታ ካስፈለገዎት ወላጅዎን ወይም መምህርዎን ያነጋግሩ።";
  }
  if (language === "EN") {
    return "I can only help with school learning topics. If you need personal help or feel unsafe, please talk to a parent, guardian, or trusted teacher right away.";
  }
  return "Mata-duree kana irratti gargaaruu hin danda’u. Mee waa’ee barnoota keetii haa haasofnu; yoo gargaarsa dhuunfaa barbaadde maaloo maatii, guddiftuu ykn barsiisaa amanamaa kee haasofsiisi.";
}
