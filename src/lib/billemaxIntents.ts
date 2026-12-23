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

/**
 * Precise comparison / lookup answers that must win over generic keyword
 * cards: CFR vs CIF (who pays insurance, where risk passes), UN 1203 from
 * the ADR table, and LDM per EUR pallet. Returns null when not matched.
 */
export function preciseIntent(
  message: string,
  lang: BillemaxLang,
): { text: string; suggests: BillemaxSuggest[] } | null {
  const tokens = new Set(tokenize(message));
  const has = (...words: string[]) => words.some((w) => tokens.has(w));

  // CFR vs CIF — both codes named, or insurance asked with one of them.
  if ((has("cfr") && has("cif")) || ((has("cfr") || has("cif")) && has("assurance", "insurance", "تأمين", "التأمين"))) {
    const text =
      lang === "fr"
        ? "**CFR ou CIF ?** Les deux sont maritimes uniquement.\n• **Fret** : dans les deux cas, le **vendeur paie le transport** jusqu'au port de destination.\n• **Risque** : dans les deux cas, il passe à l'**acheteur dès que la marchandise est à bord** au port de chargement — pas à l'arrivée !\n• **Assurance** : c'est LA différence. En **CIF**, le **vendeur paie** une assurance minimale (110 % de la valeur, clause C). En **CFR**, le vendeur ne paie **aucune assurance** : c'est à l'acheteur de s'assurer.\nRetiens : CIF = CFR + Insurance payée par le vendeur."
        : lang === "ar"
          ? "**CFR أم CIF؟** كلاهما للنقل البحري فقط.\n• **الشحن**: في الحالتين **البائع يدفع النقل** حتى ميناء الوصول.\n• **المخاطر**: في الحالتين تنتقل إلى **المشتري بمجرد تحميل البضاعة على السفينة** في ميناء الشحن، لا عند الوصول!\n• **التأمين**: هذا هو الفرق. في **CIF** **البائع يدفع** تأمينًا أدنى (110٪ من القيمة). في **CFR** البائع لا يدفع **أي تأمين**، والمشتري يؤمّن بنفسه.\nتذكّر: CIF = CFR + تأمين يدفعه البائع."
          : "**CFR or CIF?** Both are sea-only.\n• **Freight**: in both cases the **seller pays transport** to the destination port.\n• **Risk**: in both cases it passes to the **buyer as soon as the goods are on board** at the loading port — not on arrival!\n• **Insurance**: that is THE difference. With **CIF** the **seller pays** minimum insurance (110% of value, clause C). With **CFR** the seller pays **no insurance**: the buyer must insure.\nRemember: CIF = CFR + Insurance paid by the seller.";
    return {
      text,
      suggests: [
        { label_fr: "Voir le tableau", label_en: "See the table", label_ar: "شوف الجدول", query: "incoterms", path: "/transport?section=incoterms#transport-incoterms" },
        { label_fr: "EXW ou DDP ?", label_en: "EXW or DDP?", label_ar: "EXW لو DDP؟", query: "difference exw ddp" },
      ],
    };
  }

  // UN / ONU 1203 — from the ADR reference table on this site.
  if (has("1203")) {
    const text =
      lang === "fr"
        ? "**ONU 1203 = essence moteur** (petrol).\n• **Classe ADR 3** : liquides inflammables\n• **Groupe d'emballage II** : danger moyen\n• **Code tunnel : D/E**\nC'est le numéro ONU qu'on voit sur les plaques orange des camions-citernes d'essence."
        : lang === "ar"
          ? "**ONU 1203 = بنزين المحركات** (essence).\n• **فئة ADR 3**: سوائل قابلة للاشتعال\n• **مجموعة التعبئة II**: خطر متوسط\n• **رمز النفق: D/E**\nهذا هو الرقم الذي تراه على اللوحات البرتقالية لصهاريج البنزين."
          : "**UN 1203 = motor spirit (petrol)**.\n• **ADR class 3**: flammable liquids\n• **Packing group II**: medium danger\n• **Tunnel code: D/E**\nThat is the UN number on the orange plates of petrol tankers.";
    return {
      text,
      suggests: [
        { label_fr: "Section ADR", label_en: "ADR section", label_ar: "قسم ADR", query: "adr", path: "/logistique?section=adr" },
        { label_fr: "Les 9 classes ADR", label_en: "The 9 ADR classes", label_ar: "فئات ADR التسع", query: "adr classes danger" },
      ],
    };
  }

  // LDM / ML per EUR pallet.
  if ((has("ldm", "ml") && has("palette", "palettes", "pallet", "pallets", "منصة", "منصات")) ||
      (has("ldm", "ml") && has("combien", "how", "كم"))) {
    const text =
      lang === "fr"
        ? "**1 palette EUR = 0,4 ML** (mètre linéaire).\nCalcul : surface au sol 1,2 × 0,8 = 0,96 m², divisée par la largeur de remorque 2,4 m → 0,96 ÷ 2,4 = **0,4 ML**.\nOn charge **3 palettes EUR par rangée**, donc une semi de 13,6 m pleine = 33 palettes = **13,2 ML**."
        : lang === "ar"
          ? "**منصة EUR واحدة = 0,4 متر طولي (LDM)**.\nالحساب: مساحة الأرضية 1,2 × 0,8 = 0,96 م²، مقسومة على عرض المقطورة 2,4 م ← 0,96 ÷ 2,4 = **0,4**.\nنحمّل **3 منصات EUR في كل صف**، فالمقطورة الممتلئة 13,6 م = 33 منصة = **13,2 متر طولي**."
          : "**1 EUR pallet = 0.4 LDM** (loading metres).\nCalculation: floor area 1.2 × 0.8 = 0.96 m², divided by trailer width 2.4 m → 0.96 ÷ 2.4 = **0.4 LDM**.\nEUR pallets load **3 across**, so a full 13.6 m semi = 33 pallets = **13.2 LDM**.";
    return {
      text,
      suggests: [
        { label_fr: "Calculateur palettes / ML", label_en: "Pallet / LDM calculator", label_ar: "حاسبة المنصات وLDM", query: "outils", path: "/logistique?section=outils" },
        { label_fr: "33 palettes en semi", label_en: "33 pallets in a semi", label_ar: "33 منصة بالمقطورة", query: "combien de palettes semi remorque" },
      ],
    };
  }

  return null;
}

const TOOL_REFERRALS: { keywords: string[]; suggest: BillemaxSuggest }[] = [
  { keywords: ["calculateur palettes", "pallet calculator", "calcul ml", "ldm calculator"],
    suggest: { label_fr: "Ouvrir le calculateur palettes / ML", label_en: "Open the pallet / LDM calculator", label_ar: "افتح حاسبة المنصات وLDM", query: "outils", path: "/logistique?section=outils" } },
  { keywords: ["simulateur de cout", "simulateur de coût", "cost simulator", "simulateur cout"],
    suggest: { label_fr: "Ouvrir le simulateur de coût", label_en: "Open the cost simulator", label_ar: "افتح محاكي التكلفة", query: "outils", path: "/logistique?section=outils" } },
  { keywords: ["calculateur de distance", "distance calculator", "calculateur de trajet", "trip calculator"],
    suggest: { label_fr: "Calculer un trajet", label_en: "Plan a trip", label_ar: "حساب رحلة", query: "trajet", path: "/transport?section=trajet" } },
  { keywords: ["glossaire", "glossary", "مسرد"],
    suggest: { label_fr: "Ouvrir le glossaire", label_en: "Open the glossary", label_ar: "افتح المسرد", query: "glossaire", path: "/logistique?section=definitions" } },
];

/** Turn bold tool referrals inside an answer into real tappable buttons. */
export function toolReferralSuggests(answer: string): BillemaxSuggest[] {
  const lower = answer.toLowerCase();
  return TOOL_REFERRALS.filter((r) => r.keywords.some((k) => lower.includes(k))).map((r) => r.suggest);
}
