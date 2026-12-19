// billemax intents: topic chips, "where is X" navigation, follow-up
// suggestions and a useful fallback. Pure local logic, no AI API.
// Chatbot.tsx renders these; scripts/test-chatbot.mjs tests them.

import { matchesAny, tokenize } from "./chatMatch.ts";

export type BillemaxLang = "fr" | "en" | "ar";

export interface BillemaxSuggest {
  label_en: string;
  label_fr: string;
  label_ar: string;
  query: string;
  /** When set, tapping navigates to this site path instead of asking. */
  path?: string;
}

/** Persistent topic chips shown above the input. */
export const TOPIC_CHIPS: BillemaxSuggest[] = [
  { label_fr: "Incoterms", label_en: "Incoterms", label_ar: "إنكوترمز", query: "incoterms 2020" },
  { label_fr: "Calculer un trajet", label_en: "Plan a trip", label_ar: "حساب رحلة", query: "calculer un trajet", path: "/transport?section=trajet" },
  { label_fr: "ADR", label_en: "ADR", label_ar: "ADR", query: "adr marchandises dangereuses" },
  { label_fr: "Documents", label_en: "Documents", label_ar: "الوثائق", query: "documents requis cmr" },
  { label_fr: "Quiz", label_en: "Quiz", label_ar: "اختبار", query: "quiz" },
  { label_fr: "Contact", label_en: "Contact", label_ar: "اتصل بنا", query: "contact", path: "/contact" },
];

interface SectionTarget {
  id: string;
  path: string;
  label: Record<BillemaxLang, string>;
  keywords: string[];
}

const SECTIONS: SectionTarget[] = [
  { id: "quiz", path: "/logistique?section=quiz", label: { fr: "le quiz Bac Pro", en: "the Bac Pro quiz", ar: "اختبار البكالوريا" },
    keywords: ["quiz", "اختبار", "كويز", "test", "exercice", "entrainement"] },
  { id: "incoterms", path: "/transport?section=incoterms#transport-incoterms", label: { fr: "les Incoterms", en: "the Incoterms", ar: "الإنكوترمز" },
    keywords: ["incoterms", "incoterm", "انكوترمز", "إنكوترمز", "exw", "fob", "cif", "ddp"] },
  { id: "adr", path: "/logistique?section=adr", label: { fr: "la section ADR", en: "the ADR section", ar: "قسم ADR" },
    keywords: ["adr", "dangereuses", "hazardous", "خطرة", "الخطرة"] },
  { id: "documents", path: "/logistique?section=documents", label: { fr: "les documents", en: "the documents", ar: "الوثائق" },
    keywords: ["documents", "document", "cmr", "وثائق", "الوثائق", "papiers"] },
  { id: "trajet", path: "/transport?section=trajet", label: { fr: "le calculateur de trajet", en: "the trip calculator", ar: "حاسبة الرحلة" },
    keywords: ["trajet", "calculateur", "calculator", "رحلة", "حاسبة", "distance", "cout", "prix"] },
  { id: "glossaire", path: "/logistique?section=definitions", label: { fr: "le glossaire", en: "the glossary", ar: "المسرد" },
    keywords: ["glossaire", "glossary", "definitions", "مسرد", "تعريفات", "المصطلحات"] },
  { id: "contact", path: "/contact", label: { fr: "la page Contact", en: "the Contact page", ar: "صفحة الاتصال" },
    keywords: ["contact", "contacter", "اتصال", "تواصل", "email", "telephone"] },
  { id: "chauffeur", path: "/transport?section=chauffeur", label: { fr: "les règles chauffeur", en: "the driver rules", ar: "قواعد السائق" },
    keywords: ["chauffeur", "driver", "سائق", "السائق", "conduite", "repos"] },
];

const WHERE_WORDS = [
  "ou est", "ou se trouve", "ou je trouve", "ou trouver", "comment aller",
  "where is", "where can i find", "how do i get to", "take me to", "go to",
  "وين", "أين", "اين", "وين الاقي", "وين ألقى", "كيف اوصل", "خذني",
];

/**
 * "Où est le quiz ?" / "وين الكويز؟" / "where is ADR" ->
 * short bossy answer + a button that navigates there.
 */
export function navigationIntent(
  message: string,
  lang: BillemaxLang,
): { text: string; suggests: BillemaxSuggest[] } | null {
  if (!matchesAny(message, WHERE_WORDS)) return null;
  const section = SECTIONS.find((s) => matchesAny(message, s.keywords));
  if (!section) return null;
  const label = section.label[lang];
  const text =
    lang === "fr"
      ? `Le chef sait où tout se trouve. **${label}**, c'est par ici — appuie sur le bouton et je t'y emmène.`
      : lang === "ar"
        ? `المدير يعرف وين كل شي. **${label}** من هنا — اضغط الزر وأوديك بنفسي.`
        : `The boss knows where everything is. **${label}** is this way — tap the button and I'll take you there.`;
  return {
    text,
    suggests: [{
      label_fr: `Ouvrir ${section.label.fr}`,
      label_en: `Open ${section.label.en}`,
      label_ar: `افتح ${section.label.ar}`,
      query: section.id,
      path: section.path,
    }],
  };
}

const FOLLOW_UPS: { keywords: string[]; suggests: BillemaxSuggest[] }[] = [
  {
    keywords: ["incoterm", "incoterms", "exw", "fca", "fob", "cif", "cfr", "ddp", "dap", "انكوترمز"],
    suggests: [
      { label_fr: "EXW ou DDP ?", label_en: "EXW or DDP?", label_ar: "EXW لو DDP؟", query: "difference exw ddp" },
      { label_fr: "Voir le tableau", label_en: "See the table", label_ar: "شوف الجدول", query: "incoterms", path: "/transport?section=incoterms#transport-incoterms" },
      { label_fr: "Quiz", label_en: "Quiz", label_ar: "اختبار", query: "quiz" },
    ],
  },
  {
    keywords: ["adr", "dangereuses", "hazardous", "خطرة"],
    suggests: [
      { label_fr: "Les 9 classes ADR", label_en: "The 9 ADR classes", label_ar: "فئات ADR التسع", query: "adr classes danger" },
      { label_fr: "Section ADR", label_en: "ADR section", label_ar: "قسم ADR", query: "adr", path: "/logistique?section=adr" },
    ],
  },
  {
    keywords: ["cmr", "document", "documents", "وثائق", "bl", "awb"],
    suggests: [
      { label_fr: "Assistant documents", label_en: "Document assistant", label_ar: "مساعد الوثائق", query: "document assistant" },
      { label_fr: "Section documents", label_en: "Documents section", label_ar: "قسم الوثائق", query: "documents", path: "/logistique?section=documents" },
    ],
  },
  {
    keywords: ["chauffeur", "driver", "conduite", "repos", "pause", "سائق", "قيادة", "راحة"],
    suggests: [
      { label_fr: "4h30 et pause 45 min", label_en: "4h30 and 45-min break", label_ar: "4:30 واستراحة 45", query: "conduite continue 4h30 pause 45" },
      { label_fr: "Règles chauffeur", label_en: "Driver rules", label_ar: "قواعد السائق", query: "chauffeur", path: "/transport?section=chauffeur" },
    ],
  },
  {
    keywords: ["palette", "palettes", "pallet", "منصة", "منصات", "ldm"],
    suggests: [
      { label_fr: "33 palettes en semi", label_en: "33 pallets in a semi", label_ar: "33 منصة بالمقطورة", query: "combien de palettes semi remorque" },
      { label_fr: "Outils logistiques", label_en: "Logistics tools", label_ar: "أدوات اللوجستيك", query: "outils", path: "/logistique?section=outils" },
    ],
  },
  {
    keywords: ["prix", "cout", "tarif", "price", "cost", "سعر", "تكلفة", "trajet", "distance"],
    suggests: [
      { label_fr: "Calculer un trajet", label_en: "Plan a trip", label_ar: "حساب رحلة", query: "trajet", path: "/transport?section=trajet" },
      { label_fr: "Prix au km", label_en: "Price per km", label_ar: "السعر بالكيلومتر", query: "prix transport km" },
    ],
  },
];

/** Follow-up chips matched from the user's message + the answer given. */
export function followUpSuggests(message: string, answer: string): BillemaxSuggest[] | undefined {
  const haystack = `${message} ${answer}`;
  const hit = FOLLOW_UPS.find((f) => matchesAny(haystack, f.keywords));
  return hit?.suggests;
}

/** Closest-topic fallback instead of a dead end. */
export function fallbackSuggests(lang: BillemaxLang): { text: string; suggests: BillemaxSuggest[] } {
  const text =
    lang === "fr"
      ? "Le chef n'a pas ce dossier sous la main, mais il connaît très bien ceux-ci. Choisis un sujet, ou reformule avec un mot-clé comme **PTAC**, **CMR**, **ADR** ou **Incoterms** :"
      : lang === "ar"
        ? "المدير ما عنده هذا الملف هسه، بس يعرف هذول زين. اختر موضوع، أو اكتب كلمة مفتاحية مثل **PTAC** أو **CMR** أو **ADR** أو **إنكوترمز**:"
        : "The boss doesn't have that file handy, but he knows these ones very well. Pick a topic, or try a keyword like **PTAC**, **CMR**, **ADR** or **Incoterms**:";
  return { text, suggests: TOPIC_CHIPS.slice(0, 4) };
}

/** True for very short messages that are probably typos of a topic. */
export function looksLikeTopicTypo(message: string): boolean {
  const tokens = tokenize(message);
  return tokens.length > 0 && tokens.length <= 3;
}
