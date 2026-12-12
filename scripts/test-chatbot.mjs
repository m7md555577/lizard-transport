// Tests for billemax (virtual assistant) + glossary.
// Run: node scripts/test-chatbot.mjs
// Imports the real TypeScript libs (Node type stripping), so the token
// matching, glossary data and Bac Pro knowledge tested here are exactly
// what Chatbot.tsx / Glossary.tsx use at runtime.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { GLOSSARY, findGlossaryEntry, glossaryAnswer, searchGlossary } from "../src/lib/glossary.ts";
import { matchesAny, phraseMatches, tokenize } from "../src/lib/chatMatch.ts";
import {
  BAC_PRO_KB,
  findBacProKnowledge,
  findBacProKnowledgeWithScore,
  getBacProCalculation,
} from "../src/lib/bacProKnowledge.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
let cases = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed++;
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// ── Glossary coverage ────────────────────────────────────────────────────
const REQUIRED_IDS = [
  "charge-utile", "masse-a-vide", "ptac", "ptra", "mma", "ldm", "palette-eur",
  "groupage", "affretement", "cmr", "lettre-de-voiture", "connaissement-bl",
  "lta-awb", "incoterms", "adr", "cabotage", "tachygraphe",
  "temps-conduite-repos", "repos-journalier-reduit", "baf", "caf", "thc",
  "dedouanement", "eori", "hs-code", "cross-docking", "picking", "wms",
  "tms", "dernier-kilometre", "multimodal", "intermodal", "evp-teu",
  "reefer", "ftl", "ltl", "hub", "surestaries", "eta-etd", "fret-taxable",
  "chronologie-chauffeur",
];
check("glossary has 35+ entries", GLOSSARY.length >= 35, `got ${GLOSSARY.length}`);
for (const id of REQUIRED_IDS) {
  check(`glossary contains ${id}`, GLOSSARY.some((entry) => entry.id === id));
}
for (const entry of GLOSSARY) {
  for (const lang of ["fr", "en", "ar"]) {
    check(
      `${entry.id} has term/definition/aliases in ${lang}`,
      Boolean(entry.term[lang]?.trim()) &&
        Boolean(entry.definition[lang]?.trim()) &&
        entry.aliases[lang].length > 0,
    );
  }
  check(`${entry.id} answer renders in ar`, glossaryAnswer(entry, "ar").includes(entry.term.ar));
}

// All 11 Incoterms 2020, grouped any-mode vs maritime
const INCOTERMS = ["exw", "fca", "cpt", "cip", "dap", "dpu", "ddp", "fas", "fob", "cfr", "cif"];
for (const code of INCOTERMS) {
  check(`incoterm entry ${code}`, GLOSSARY.some((entry) => entry.id === `incoterm-${code}`));
}
const overview = GLOSSARY.find((entry) => entry.id === "incoterms");
for (const code of ["EXW", "FCA", "CPT", "CIP", "DAP", "DPU", "DDP", "FAS", "FOB", "CFR", "CIF"]) {
  check(`overview lists ${code}`, overview.definition.fr.includes(code) && overview.definition.en.includes(code));
}
check("overview groups any-mode vs maritime (fr)",
  overview.definition.fr.includes("Tous modes") && overview.definition.fr.includes("Maritime"));
check("overview groups any-mode vs maritime (en)",
  overview.definition.en.includes("Any mode") && overview.definition.en.includes("Sea"));

// Corrected facts: PTRA and reduced daily rest
const ptra = GLOSSARY.find((entry) => entry.id === "ptra");
check("PTRA = whole combination", /ensemble complet/.test(ptra.definition.fr));
check("PTRA is not PTAC+PTAC automatically", /pas automatiquement/.test(ptra.mistake.fr));
const reduced = GLOSSARY.find((entry) => entry.id === "repos-journalier-reduit");
check("reduced daily rest 9h / max 3x / no compensation (fr)",
  reduced.definition.fr.includes("9 h") &&
  reduced.definition.fr.includes("3 fois") &&
  reduced.definition.fr.includes("ne se compense pas"));
check("reduced daily rest correct (en)",
  reduced.definition.en.includes("9 h") && reduced.definition.en.includes("3 times"));

// Driver timeline inputs are explained
const timeline = GLOSSARY.find((entry) => entry.id === "chronologie-chauffeur");
for (const needle of ["départ", "vitesse moyenne", "4 h 30", "45 minutes", "9 h", "11 h", "arrivée"]) {
  check(`timeline mentions ${needle}`, timeline.definition.fr.toLowerCase().includes(needle));
}

// ── Token matching: no substring false positives ─────────────────────────
check('"hi" does not match inside "shipping"', !phraseMatches("shipping containers", "hi"));
check('"hi" matches as a word', phraseMatches("hi there", "hi"));
check('"hi" does not match "this"', !phraseMatches("this is fine", "hi"));
check('"up" does not match inside "groupage"', !phraseMatches("groupage routier", "up"));
check('"test" trigger does not fire on "latest"', !matchesAny("latest news please", ["quiz", "test de connaissances"]));
check('plural tolerance incoterm/incoterms', phraseMatches("les incoterms 2020", "incoterm"));
check('accent-insensitive', phraseMatches("le dédouanement", "dedouanement"));
check('arabic tokenize', tokenize("ما هو التاكوغراف؟").length >= 3);
check('"shipping" finds no glossary entry', findGlossaryEntry("shipping") === null);
check('"groupage" does not resolve to UP in Bac KB',
  !(findBacProKnowledge("groupage")?.answer ?? "").includes("Unité Payante"));

// ── Question → expected glossary term (mapping cases) ────────────────────
const GLOSSARY_CASES = [
  ["C'est quoi la charge utile ?", "charge-utile"],
  ["cu", "charge-utile"],
  ["what is payload", "charge-utile"],
  ["الحمولة المفيدة", "charge-utile"],
  ["masse à vide", "masse-a-vide"],
  ["pv", "masse-a-vide"],
  ["empty weight", "masse-a-vide"],
  ["C'est quoi le PTAC ?", "ptac"],
  ["C'est quoi le PTRA ?", "ptra"],
  ["gross combination weight", "ptra"],
  ["mma", "mma"],
  ["mètre linéaire", "ldm"],
  ["loading metre", "ldm"],
  ["palette EUR", "palette-eur"],
  ["groupage", "groupage"],
  ["affrètement", "affretement"],
  ["cmr", "cmr"],
  ["lettre de voiture", "lettre-de-voiture"],
  ["connaissement", "connaissement-bl"],
  ["b/l", "connaissement-bl"],
  ["سند الشحن البحري", "connaissement-bl"],
  ["lta", "lta-awb"],
  ["awb", "lta-awb"],
  ["incoterms", "incoterms"],
  ["إنكوترمز", "incoterms"],
  ["exw", "incoterm-exw"],
  ["fca", "incoterm-fca"],
  ["cpt", "incoterm-cpt"],
  ["what is CIP", "incoterm-cip"],
  ["dap", "incoterm-dap"],
  ["dpu", "incoterm-dpu"],
  ["ddp", "incoterm-ddp"],
  ["fas", "incoterm-fas"],
  ["fob", "incoterm-fob"],
  ["cfr", "incoterm-cfr"],
  ["cif", "incoterm-cif"],
  ["adr", "adr"],
  ["marchandises dangereuses", "adr"],
  ["cabotage", "cabotage"],
  ["tachygraphe", "tachygraphe"],
  ["ما هو التاكوغراف؟", "tachygraphe"],
  ["temps de conduite", "temps-conduite-repos"],
  ["repos journalier réduit", "repos-journalier-reduit"],
  ["reduced daily rest", "repos-journalier-reduit"],
  ["chronologie chauffeur", "chronologie-chauffeur"],
  ["driver timeline", "chronologie-chauffeur"],
  ["heure de départ", "chronologie-chauffeur"],
  ["baf", "baf"],
  ["caf", "caf"],
  ["thc", "thc"],
  ["dédouanement", "dedouanement"],
  ["customs clearance", "dedouanement"],
  ["التخليص الجمركي", "dedouanement"],
  ["eori", "eori"],
  ["code hs", "hs-code"],
  ["cross-docking", "cross-docking"],
  ["picking", "picking"],
  ["wms", "wms"],
  ["tms", "tms"],
  ["dernier kilomètre", "dernier-kilometre"],
  ["last mile", "dernier-kilometre"],
  ["الميل الأخير", "dernier-kilometre"],
  ["multimodal", "multimodal"],
  ["intermodal", "intermodal"],
  ["evp", "evp-teu"],
  ["teu", "evp-teu"],
  ["reefer", "reefer"],
  ["ftl", "ftl"],
  ["ltl", "ltl"],
  ["hub", "hub"],
  ["surestaries", "surestaries"],
  ["demurrage", "surestaries"],
  ["eta", "eta-etd"],
  ["etd", "eta-etd"],
  ["fret taxable", "fret-taxable"],
  ["poids taxable", "fret-taxable"],
  ["chargeable weight", "fret-taxable"],
];
for (const [question, expectedId] of GLOSSARY_CASES) {
  cases++;
  const found = findGlossaryEntry(question);
  check(`glossary case "${question}" -> ${expectedId}`, found?.entry.id === expectedId,
    `got ${found?.entry.id ?? "null"}`);
}

// ── Question → expected Bac Pro topic ────────────────────────────────────
const BAC_CASES = [
  ["canal de suez", "Suez"],
  ["canal de panama", "Panama"],
  ["détroit de malacca", "Malacca"],
  ["gibraltar", "Gibraltar"],
  ["ormuz", "Ormuz"],
  ["bab el-mandeb", "Bab el-Mandeb"],
  ["route de la soie", "Route de la Soie"],
  ["transsibérien", "Transsibérien"],
  ["fret maritime", "Fret maritime"],
  ["unité payante", "Unité Payante"],
  ["conteneur 40 pieds", "40 pieds"],
  ["pré-acheminement", "Pré-acheminement"],
  ["port de transbordement", "transbordement"],
  ["poids réel", "Poids réel"],
  ["tarif aérien", "Tarif aérien"],
  ["itinéraire", "Itinéraire"],
  ["enlèvement", "Enlèvement"],
  ["péage", "Péage"],
  ["coût kilométrique", "Coût kilométrique"],
  ["facture commerciale", "Facture commerciale"],
  ["packing list", "Packing list"],
  ["transit", "Transit"],
  ["droits de douane", "Droits de douane"],
  ["repos journalier réduit", "3 fois"],
  ["ptra", "ensemble complet"],
  ["chronologie chauffeur", "Chronologie chauffeur"],
  ["incoterms", "FAS"],
];
for (const [question, expectedText] of BAC_CASES) {
  cases++;
  const found = findBacProKnowledgeWithScore(question);
  check(`bac case "${question}" contains "${expectedText}"`,
    Boolean(found?.answer.includes(expectedText)),
    `got ${found ? found.answer.slice(0, 60) : "null"}`);
}

// ── Calculations ─────────────────────────────────────────────────────────
const CALC_CASES = [
  ["calcule la charge utile avec un PTAC de 19 et une masse à vide de 7", "12"],
  ["PTRA 44, poids de l'ensemble 46, calcule si c'est conforme", "NON conforme"],
  ["PTRA 44, poids de l'ensemble 40, calcule si c'est conforme", "conforme au PTRA"],
  ["calcule le BAF : fret de base 800, taux 10 %", "80"],
  ["calcule le volume 2 x 1 x 0,5", "1"],
];
for (const [question, expectedText] of CALC_CASES) {
  cases++;
  const result = getBacProCalculation(question);
  check(`calc case "${question}" contains "${expectedText}"`,
    Boolean(result?.includes(expectedText)), `got ${result?.slice(0, 80) ?? "null"}`);
}

// ── No orphan Bac Pro knowledge: every entry reachable by a keyword ─────
const unreachable = [];
for (const entry of BAC_PRO_KB) {
  const reachable = entry.keywords.some((keyword) => {
    const found = findBacProKnowledge(keyword);
    return found && found.answer.includes(entry.answer.slice(0, 60));
  });
  if (!reachable) unreachable.push(entry.keywords.join("/"));
}
check(`all ${BAC_PRO_KB.length} Bac Pro entries reachable`, unreachable.length === 0,
  unreachable.join(" | "));

// Glossary UI search
check("searchGlossary finds PTRA", searchGlossary("ptra", "fr").some((e) => e.id === "ptra"));
check("searchGlossary finds by arabic", searchGlossary("جمارك", "ar").length > 0);
check("searchGlossary empty query returns all", searchGlossary("").length === GLOSSARY.length);

// ── Source checks: Chatbot.tsx + Glossary.tsx wiring ─────────────────────
const chatbot = readFileSync(join(root, "src/components/Chatbot.tsx"), "utf8");
const glossaryUi = readFileSync(join(root, "src/components/Glossary.tsx"), "utf8");
const bacSource = readFileSync(join(root, "src/lib/bacProKnowledge.ts"), "utf8");

const arabicAnswers = (chatbot.match(/answer_ar:/g) ?? []).length;
check("at least 28 Arabic KB answers", arabicAnswers >= 28, `got ${arabicAnswers}`);
for (const casual of ["how are you", "ça va", "شلونك", "merci", "شكرا", "bonne chance", "بالتوفيق", "je suis fatigué", "تعبان"]) {
  check(`casual phrase present: ${casual}`, chatbot.includes(casual));
}
for (const claim of ["Assistant IA", "Logistics AI", "AI assistant", "AI connected", "ذكاء لازار", "المساعد الذكي"]) {
  check(`no AI claim in UI: ${claim}`, !chatbot.includes(claim) && !glossaryUi.includes(claim));
}
check("billemax described as virtual assistant (fr)", chatbot.includes("assistant virtuel"));
check("billemax described as virtual assistant (en)", chatbot.includes("virtual assistant"));
check("billemax described as virtual assistant (ar)", chatbot.includes("المساعد الافتراضي"));
check("chatbot listens for lazard:ask-chatbot",
  chatbot.includes('addEventListener("lazard:ask-chatbot"'));
check("glossary dispatches lazard:ask-chatbot",
  glossaryUi.includes('new CustomEvent("lazard:ask-chatbot"'));
check("nav actions use /transport", chatbot.includes('path: "/transport"'));
check("nav actions use /logistique", chatbot.includes('path: "/logistique"'));
for (const oldPath of ['"/calculator"', '"/tracking"', '"/incoterms"', '"/driver"', '"/documents"', '"/tools"', '"/distance"']) {
  check(`old nav path removed: ${oldPath}`, !chatbot.includes(`path: ${oldPath}`));
}
for (const wrong of ["9h reduced twice", "réduit 2×/semaine", "reduced to 24h maximum twice"]) {
  check(`wrong rest rule removed: ${wrong}`, !chatbot.includes(wrong) && !bacSource.includes(wrong));
}
check("chatbot wires glossary into answers",
  chatbot.includes("findGlossaryEntry") && chatbot.includes("glossaryAnswer"));
check("chatbot wires Bac Pro KB with score",
  chatbot.includes("findBacProKnowledgeWithScore"));

// ── Report ───────────────────────────────────────────────────────────────
console.log(`glossary entries: ${GLOSSARY.length}`);
console.log(`bac pro entries: ${BAC_PRO_KB.length}`);
console.log(`arabic KB answers (source count): ${arabicAnswers}`);
console.log(`question mapping cases: ${cases}`);
check("at least 77 question cases", cases >= 77, `got ${cases}`);
console.log(`checks passed: ${passed}, failed: ${failures.length}`);
if (failures.length > 0) {
  console.error("\nFAILURES:");
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}
console.log("All chatbot/glossary tests passed.");
