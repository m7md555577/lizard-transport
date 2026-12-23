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
): { text: string; suggests: BillemaxSuggest[]; source: BillemaxSource } | null {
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
      source: { label: { fr: "Article Incoterms", en: "Incoterms article", ar: "مقال الإنكوترمز" }, path: "/blog/incoterms-2020-expliques-simplement" },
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
      source: { label: { fr: "Section ADR", en: "ADR section", ar: "قسم ADR" }, path: "/logistique?section=documents#logistique-documents" },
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
      source: { label: { fr: "Outil Palettes / ML", en: "Pallet / LDM tool", ar: "أداة المنصات وLDM" }, path: "/logistique?section=outils" },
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

/* ------------------------------------------------------------------ */
/* Source line per answer (Phase 3, item 23): where on this site the  */
/* answer comes from, as a clickable chip under the bubble.           */
/* ------------------------------------------------------------------ */

export interface BillemaxSource {
  label: Record<BillemaxLang, string>;
  path: string;
}

const SOURCES: { keywords: string[]; source: BillemaxSource }[] = [
  { keywords: ["incoterm", "incoterms", "exw", "fca", "fob", "cif", "cfr", "ddp", "dap", "dpu", "fas", "cpt", "cip", "انكوترمز", "إنكوترمز"],
    source: { label: { fr: "Article Incoterms", en: "Incoterms article", ar: "مقال الإنكوترمز" }, path: "/blog/incoterms-2020-expliques-simplement" } },
  { keywords: ["adr", "onu", "dangereuses", "hazardous", "خطرة", "الخطرة"],
    source: { label: { fr: "Section ADR", en: "ADR section", ar: "قسم ADR" }, path: "/logistique?section=documents#logistique-documents" } },
  { keywords: ["cmr", "lettre de voiture", "document", "documents", "وثائق", "الوثائق"],
    source: { label: { fr: "Article CMR", en: "CMR article", ar: "مقال CMR" }, path: "/blog/document-cmr-transport-routier" } },
  { keywords: ["palette", "palettes", "pallet", "pallets", "ldm", "منصة", "منصات"],
    source: { label: { fr: "Outil Palettes / ML", en: "Pallet / LDM tool", ar: "أداة المنصات وLDM" }, path: "/logistique?section=outils" } },
  { keywords: ["prix", "cout", "tarif", "price", "cost", "سعر", "تكلفة", "trajet", "distance"],
    source: { label: { fr: "Outil Trajet", en: "Trip tool", ar: "أداة الرحلة" }, path: "/transport?section=trajet" } },
  { keywords: ["chauffeur", "driver", "conduite", "repos", "pause", "سائق", "قيادة", "راحة"],
    source: { label: { fr: "Article temps de conduite", en: "Driving-time article", ar: "مقال أوقات القيادة" }, path: "/blog/temps-de-conduite-et-repos-chauffeur" } },
  { keywords: ["ptac", "ptra", "charge utile", "masse a vide", "mma"],
    source: { label: { fr: "Glossaire PTAC", en: "Glossary PTAC", ar: "المسرد PTAC" }, path: "/logistique?section=definitions" } },
];

/** On-site source for an answer, matched from question + answer, or null. */
export function sourceFor(message: string, answer: string): BillemaxSource | null {
  const haystack = `${message} ${answer}`;
  return SOURCES.find((s) => matchesAny(haystack, s.keywords))?.source ?? null;
}

/** Source chip for a glossary answer: "Glossaire PTAC", clickable. */
export function glossarySource(term: string): BillemaxSource {
  return {
    label: { fr: `Glossaire ${term}`, en: `Glossary ${term}`, ar: `المسرد ${term}` },
    path: "/logistique?section=definitions",
  };
}

/* ------------------------------------------------------------------ */
/* Slot-filling price questions (Phase 3, item 23):                   */
/* "Sarreguemines Lyon 6 palettes prix ?" -> pre-fill the trip        */
/* calculator instead of a generic tariff card. No price is invented: */
/* the user lands on the form and presses "Calculer".                 */
/* ------------------------------------------------------------------ */

export interface TripSlots {
  origin?: string;
  destination?: string;
  pallets?: number;
}

export interface PriceIntentResult {
  text: string;
  suggests: BillemaxSuggest[];
  source: BillemaxSource;
  /** Slots still missing after this message (empty = ready to calculate). */
  slots: TripSlots;
  complete: boolean;
}

const PRICE_WORDS = [
  "prix", "cout", "tarif", "devis", "combien", "price", "cost", "quote",
  "how much", "سعر", "تكلفة", "كم يكلف", "بكم",
];

// Words that are never a city name in these short questions.
const NOT_CITY = new Set([
  "prix", "cout", "tarif", "devis", "combien", "price", "cost", "quote",
  "palette", "palettes", "pallet", "pallets", "transport", "trajet",
  "livraison", "delivery", "bonjour", "salut", "merci", "hello", "please",
  "pour", "avec", "sans", "entre", "vers", "depuis", "from", "to", "for",
  "the", "une", "des", "les", "est", "quel", "quelle", "cest", "quoi",
]);

const cleanCity = (raw: string): string | undefined => {
  const words = raw
    .replace(/[?!.,;:()"]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !/^\d+$/.test(w) && !NOT_CITY.has(w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
  if (!words.length || words.length > 4) return undefined;
  return words.join(" ");
};

/** Capitalised words = city candidates. Adjacent capitals are two cities
 * ("Sarreguemines Lyon"), except articles/saints and particles that belong
 * to one name ("Le Havre", "Saint Avold", "Vitry-le-François" is one token,
 * "Châlons en Champagne"). */
function capitalisedCities(message: string): string[] {
  const words = message.replace(/[?!.,;:()"]/g, " ").split(/\s+/).filter(Boolean);
  const cities: string[] = [];
  let current: string[] = [];
  const flush = () => { if (current.length) cities.push(current.join(" ")); current = []; };
  const bare = (w: string) => w.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ'-]/g, "");
  const isCap = (w: string) => {
    const b = bare(w);
    const lower = b.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /^[A-ZÀ-ÖØ-Þ]/.test(b) && !NOT_CITY.has(lower);
  };
  const isParticle = (w: string) =>
    ["de", "la", "le", "du", "des", "en", "sur", "lès"].includes(bare(w).toLowerCase());
  for (let i = 0; i < words.length; i++) {
    const word = bare(words[i]);
    if (isCap(words[i])) {
      const prev = current[current.length - 1]?.toLowerCase();
      const joinsPrevious =
        current.length > 0 &&
        (isParticle(current[current.length - 1]) ||
          ["le", "la", "les", "saint", "sainte"].includes(prev ?? ""));
      if (current.length && !joinsPrevious) flush();
      current.push(word);
    } else if (isParticle(words[i]) && current.length && i + 1 < words.length && isCap(words[i + 1])) {
      current.push(word);
    } else {
      flush();
    }
  }
  flush();
  return cities.filter((c) => c.length >= 2);
}

/** Parse origin / destination / pallet count out of a free-text question. */
export function parseTripSlots(message: string): TripSlots {
  const slots: TripSlots = {};
  const palletMatch =
    message.match(/(\d{1,3})\s*(?:palettes?|pallets?|منصات|منصة)/i) ??
    message.match(/(?:palettes?|pallets?)\s*[:x]?\s*(\d{1,3})/i);
  if (palletMatch) {
    const n = parseInt(palletMatch[1], 10);
    if (n > 0 && n <= 999) slots.pallets = n;
  }

  // "X -> Y" / "X → Y"
  const arrow = message.split(/\s*(?:->|→|=>|➜)\s*/);
  if (arrow.length === 2) {
    slots.origin = cleanCity(arrow[0].replace(/.*\b(?:de|from|depuis)\s+/i, ""));
    slots.destination = cleanCity(arrow[1]);
    return slots;
  }
  // "de X à/vers/pour Y", "from X to Y", "entre X et Y"
  const deA = message.match(/\b(?:de|from|depuis)\s+(.+?)\s+(?:à|a|vers|pour|to)\s+(.+)/i)
    ?? message.match(/\bentre\s+(.+?)\s+et\s+(.+)/i);
  if (deA) {
    slots.origin = cleanCity(deA[1]);
    slots.destination = cleanCity(deA[2]);
    if (slots.origin && slots.destination) return slots;
    slots.origin = undefined;
    slots.destination = undefined;
  }
  // Bare city names: "Sarreguemines Lyon 6 palettes prix ?"
  const cities = capitalisedCities(message);
  if (cities.length >= 2) {
    slots.origin = cities[0];
    slots.destination = cities[1];
  } else if (cities.length === 1) {
    // One city only: "prix pour Lyon" / "depuis Lyon" tells us its role.
    if (/\b(?:depuis|de|from)\s+$/i.test(message.slice(0, message.indexOf(cities[0])))) {
      slots.origin = cities[0];
    } else {
      slots.destination = cities[0];
    }
  }
  return slots;
}

/**
 * A price question with trip slots. Merges with `pending` slots from the
 * previous billemax question (slot-filling): when something is missing it
 * asks ONE short follow-up; when complete it offers "Voir le calcul",
 * which opens the trip calculator pre-filled. Returns null when the
 * message is not a price question with at least one slot.
 */
export function priceIntent(
  message: string,
  lang: BillemaxLang,
  pending?: TripSlots,
): PriceIntentResult | null {
  const parsed = parseTripSlots(message);
  const hasSlot = Boolean(parsed.origin || parsed.destination || parsed.pallets);
  const isPrice = matchesAny(message, PRICE_WORDS);
  // Follow-up turn: pending slots + a reply that fills at least one slot
  // (a bare city, "6 palettes", …) continues the same question.
  const isFollowUp = Boolean(pending && hasSlot);
  if (!isFollowUp && !(isPrice && hasSlot)) return null;

  const slots: TripSlots = { ...pending };
  if (parsed.origin) slots.origin = parsed.origin;
  if (parsed.destination) slots.destination = parsed.destination;
  if (parsed.pallets) slots.pallets = parsed.pallets;
  // A single bare city in a follow-up fills whichever city slot is empty.
  if (isFollowUp && !parsed.origin && parsed.destination && pending?.destination && !pending.origin) {
    slots.origin = parsed.destination;
    slots.destination = pending.destination;
  }

  const source: BillemaxSource = {
    label: { fr: "Outil Trajet", en: "Trip tool", ar: "أداة الرحلة" },
    path: "/transport?section=trajet",
  };
  const known = [
    slots.origin && slots.destination ? `${slots.origin} → ${slots.destination}` : slots.origin ?? slots.destination,
    slots.pallets ? `${slots.pallets} palettes` : null,
  ].filter(Boolean).join(" · ");

  const missing: ("origin" | "destination" | "pallets")[] = [];
  if (!slots.origin) missing.push("origin");
  if (!slots.destination) missing.push("destination");
  if (!slots.pallets) missing.push("pallets");

  if (missing.length) {
    const ask = missing[0];
    const question =
      ask === "origin"
        ? { fr: "Il me manque la ville de départ : d'où part le camion ?", en: "I still need the departure city: where does the truck leave from?", ar: "ينقصني مدينة الانطلاق: من وين تنطلق الشاحنة؟" }
        : ask === "destination"
          ? { fr: "Il me manque la destination : où va le camion ?", en: "I still need the destination: where is the truck going?", ar: "ينقصني الوجهة: لوين رايحة الشاحنة؟" }
          : { fr: "Et combien de palettes, chef ?", en: "And how many pallets, boss?", ar: "وكم منصة يا مدير؟" };
    const intro = known
      ? { fr: `Noté, chef : **${known}**. `, en: `Noted, boss: **${known}**. `, ar: `تمام يا مدير: **${known}**. ` }[lang]
      : "";
    return {
      text: intro + question[lang],
      suggests: [],
      source,
      slots,
      complete: false,
    };
  }

  const path = `/transport?section=trajet&from=${encodeURIComponent(slots.origin!)}&to=${encodeURIComponent(slots.destination!)}&pallets=${slots.pallets}`;
  const text =
    lang === "fr"
      ? `Le chef ne sort pas un prix du chapeau, mais il te prépare le calcul : **${slots.origin} → ${slots.destination}**, **${slots.pallets} palettes**. J'ai rempli le calculateur de trajet avec tes villes et tes palettes — appuie sur « Voir le calcul », vérifie la date de départ, puis lance le calcul pour la distance, le prix estimé et le détail des coûts.`
      : lang === "ar"
        ? `المدير ما يخترع سعر من عنده، بس يجهّز لك الحساب: **${slots.origin} ← ${slots.destination}**، **${slots.pallets} منصة**. ملأت حاسبة الرحلة بمدنك ومنصاتك — اضغط «شوف الحساب»، تأكد من تاريخ الانطلاق، ثم احسب لترى المسافة والسعر التقديري وتفاصيل التكاليف.`
        : `The boss doesn't invent a price, but he sets up the calculation for you: **${slots.origin} → ${slots.destination}**, **${slots.pallets} pallets**. I pre-filled the trip calculator with your cities and pallets — tap "See the calculation", check the departure date, then run it for the distance, estimated price and cost breakdown.`;
  return {
    text,
    suggests: [{
      label_fr: "Voir le calcul",
      label_en: "See the calculation",
      label_ar: "شوف الحساب",
      query: "voir le calcul trajet",
      path,
    }],
    source,
    slots,
    complete: true,
  };
}
