// Unified site search (Phase 5, item 27): one index over the glossary,
// the blog articles and the tools/sections. Pure logic, no backend —
// the header search (Ctrl+K) renders grouped, keyboard-navigable results.
import { GLOSSARY, GLOSSARY_CATEGORY_LABELS, type Localized } from "./glossary.ts";
import { BLOG_ARTICLES } from "./blog.ts";
import { normalizeText } from "./chatMatch.ts";

export type SearchGroup = "outils" | "glossaire" | "blog";
export type SearchLang = "fr" | "en" | "ar";

export interface SearchEntry {
  id: string;
  group: SearchGroup;
  title: Localized;
  subtitle: Localized;
  href: string;
  keywords: string; // extra searchable text (all languages)
}

const tri = (fr: string, en: string, ar: string): Localized => ({ fr, en, ar });

const TOOLS: SearchEntry[] = [
  { id: "tool-trajet", group: "outils", href: "/transport?section=trajet#transport-trajet",
    title: tri("Trajet, distance et prix", "Trip, distance & price", "الرحلة والمسافة والسعر"),
    subtitle: tri("Calculer un trajet routier", "Calculate a road trip", "حساب رحلة برية"),
    keywords: "trajet distance prix itineraire palettes trip route price" },
  { id: "tool-cnr", group: "outils", href: "/outils/cout-de-revient-cnr",
    title: tri("Coût de revient CNR (CK + CC + CJ)", "CNR cost of revenue (CK + CC + CJ)", "تكلفة الإنتاج CNR"),
    subtitle: tri("Rentabilité d'un transport routier", "Road transport profitability", "ربحية النقل البري"),
    keywords: "cnr cout de revient rentabilite trinome ck cc cj marge prix de vente" },
  { id: "tool-poids-taxable", group: "outils", href: "/outils/poids-taxable",
    title: tri("Poids taxable (volumétrique)", "Chargeable (volumetric) weight", "الوزن الخاضع للفوترة"),
    subtitle: tri("Poids réel contre poids volumétrique", "Actual vs volumetric weight", "الوزن الفعلي مقابل الحجمي"),
    keywords: "poids taxable volumetrique chargeable weight diviseur 6000 5000 aerien" },
  { id: "tool-incoterms", group: "outils", href: "/outils/incoterms",
    title: tri("Incoterms 2020", "Incoterms 2020", "إنكوترمز 2020"),
    subtitle: tri("Les 11 règles, qui paie quoi", "The 11 rules, who pays what", "القواعد الـ11، من يدفع ماذا"),
    keywords: "incoterms exw fca cpt cip dap dpu ddp fas fob cfr cif risque" },
  { id: "tool-chauffeur", group: "outils", href: "/transport?section=chauffeur",
    title: tri("Planning chauffeur", "Driver schedule", "جدول السائق"),
    subtitle: tri("Conduite, pauses et repos", "Driving, breaks and rest", "القيادة والاستراحات والراحة"),
    keywords: "chauffeur conduite repos pause 4h30 9h planning tournees flotte" },
  { id: "tool-suivi", group: "outils", href: "/transport?section=suivi#transport-suivi",
    title: tri("Carte et suivi d'expédition", "Map & shipment tracking", "الخريطة وتتبع الشحنات"),
    subtitle: tri("Étapes du trajet sur la carte", "Trip milestones on the map", "مراحل الرحلة على الخريطة"),
    keywords: "suivi tracking carte expedition etapes" },
  { id: "tool-monde", group: "outils", href: "/transport?section=monde#transport-monde",
    title: tri("Carte mondiale maritime", "World shipping map", "خريطة الشحن العالمية"),
    subtitle: tri("Ports, canaux et routes maritimes", "Ports, canals and sea routes", "الموانئ والقنوات والطرق البحرية"),
    keywords: "ports maritime suez panama routes conteneurs monde" },
  { id: "tool-outils-logistique", group: "outils", href: "/logistique?section=outils#logistique-outils",
    title: tri("Outils logistiques (palettes, LDM, CO₂)", "Logistics tools (pallets, LDM, CO₂)", "أدوات اللوجستيك"),
    subtitle: tri("Palettes, volume, mètres linéaires, dispatch", "Pallets, volume, loading metres, dispatch", "المنصات والحجم والمتر الطولي"),
    keywords: "palettes ldm metre lineaire volume co2 dispatch chargement stock" },
  { id: "tool-documents", group: "outils", href: "/logistique?section=documents#logistique-documents",
    title: tri("Documents CMR et ADR", "CMR & ADR documents", "وثائق CMR وADR"),
    subtitle: tri("CMR, devis, classes de danger", "CMR, quotations, danger classes", "CMR وعروض الأسعار وفئات الخطر"),
    keywords: "cmr document adr marchandises dangereuses devis facture lettre de voiture" },
  { id: "tool-glossaire", group: "outils", href: "/logistique?section=definitions#logistique-definitions",
    title: tri("Glossaire transport & logistique", "Transport & logistics glossary", "معجم النقل واللوجستيك"),
    subtitle: tri("Définitions en français, anglais et arabe", "Definitions in French, English and Arabic", "تعريفات بثلاث لغات"),
    keywords: "glossaire definitions termes vocabulaire flashcards" },
  { id: "tool-quiz", group: "outils", href: "/logistique?section=quiz#logistique-quiz",
    title: tri("Quiz et entraînement Bac Pro", "Bac Pro quiz & practice", "اختبار وتدريب البكالوريا"),
    subtitle: tri("Quiz, jeu de chargement, défi géo", "Quiz, loading game, geo challenge", "اختبار ولعبة تحميل وتحدي جغرافيا"),
    keywords: "quiz revision entrainement jeu chargement geographie" },
  { id: "tool-sauvegardes", group: "outils", href: "/transport?section=sauvegardes#transport-sauvegardes",
    title: tri("Trajets sauvegardés et comparaison", "Saved trips & comparison", "الرحلات المحفوظة والمقارنة"),
    subtitle: tri("Comparer deux trajets sauvegardés", "Compare two saved trips", "مقارنة رحلتين محفوظتين"),
    keywords: "sauvegardes comparer trajets saved compare" },
  { id: "tool-blog", group: "outils", href: "/blog",
    title: tri("Blog transport et logistique", "Transport & logistics blog", "مدونة النقل واللوجستيك"),
    subtitle: tri("Articles courts de révision et du monde du transport", "Short revision and transport-world articles", "مقالات قصيرة"),
    keywords: "blog articles revision" },
  { id: "tool-contact", group: "outils", href: "/contact",
    title: tri("Contact", "Contact", "اتصل بنا"),
    subtitle: tri("Question, correction ou suggestion", "Question, correction or suggestion", "سؤال أو تصحيح أو اقتراح"),
    keywords: "contact message question" },
];

export const SEARCH_INDEX: SearchEntry[] = [
  ...TOOLS,
  ...GLOSSARY.map((g): SearchEntry => ({
    id: `glossaire-${g.id}`,
    group: "glossaire",
    title: g.term,
    subtitle: {
      fr: `${GLOSSARY_CATEGORY_LABELS[g.category].fr} — ${g.definition.fr}`,
      en: `${GLOSSARY_CATEGORY_LABELS[g.category].en} — ${g.definition.en}`,
      ar: `${GLOSSARY_CATEGORY_LABELS[g.category].ar} — ${g.definition.ar}`,
    },
    href: `/logistique?section=definitions&terme=${g.id}#terme-${g.id}`,
    keywords: [g.term.fr, g.term.en, g.term.ar,
      ...g.aliases.fr, ...g.aliases.en, ...g.aliases.ar,
      g.definition.fr, g.definition.en].join(" "),
  })),
  ...BLOG_ARTICLES.map((a): SearchEntry => ({
    id: `blog-${a.slug}`,
    group: "blog",
    title: tri(a.title, a.title, a.title),
    subtitle: tri(a.description, a.description, a.description),
    href: `/blog/${a.slug}`,
    keywords: `${a.title} ${a.description} ${a.category}`,
  })),
];

export interface SearchResults {
  outils: SearchEntry[];
  glossaire: SearchEntry[];
  blog: SearchEntry[];
  flat: SearchEntry[]; // grouped order, for keyboard navigation
}

const GROUP_ORDER: SearchGroup[] = ["outils", "glossaire", "blog"];
const PER_GROUP = 6;

export function searchSite(query: string): SearchResults {
  const q = normalizeText(query).trim();
  const empty: SearchResults = { outils: [], glossaire: [], blog: [], flat: [] };
  if (q.length < 2) return empty;
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: { entry: SearchEntry; score: number }[] = [];
  for (const entry of SEARCH_INDEX) {
    const title = normalizeText(`${entry.title.fr} ${entry.title.en} ${entry.title.ar}`);
    const hay = normalizeText(`${title} ${entry.keywords}`);
    if (!tokens.every(t => hay.includes(t))) continue;
    let score = 0;
    if (title === q) score += 100;
    else if (title.startsWith(q)) score += 60;
    else if (title.includes(q)) score += 40;
    for (const t of tokens) if (title.split(/\s+/).some(w => w.startsWith(t))) score += 10;
    if (entry.group === "outils") score += 5;
    scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score);

  const out: SearchResults = { outils: [], glossaire: [], blog: [], flat: [] };
  for (const group of GROUP_ORDER) {
    out[group] = scored.filter(s => s.entry.group === group).slice(0, PER_GROUP).map(s => s.entry);
  }
  out.flat = GROUP_ORDER.flatMap(g => out[g]);
  return out;
}
