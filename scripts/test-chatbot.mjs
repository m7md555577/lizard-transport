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
import { TOPIC_CHIPS, navigationIntent, followUpSuggests, fallbackSuggests, preciseIntent, toolReferralSuggests, parseTripSlots, priceIntent, sourceFor, glossarySource } from "../src/lib/billemaxIntents.ts";
import {
  BAC_PRO_KB,
  findBacProKnowledge,
  findBacProKnowledgeWithScore,
  getBacProCalculation,
} from "../src/lib/bacProKnowledge.ts";
import {
  BILLEMAX_GREETINGS,
  BILLEMAX_PERSONALITY,
  BILLEMAX_PERSONALITY_VARIANT_COUNT,
  billemaxGreeting,
  findBillemaxPersonality,
} from "../src/lib/billemaxPersonality.ts";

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


// ── billemax boss personality: greetings, funny/weird questions ─────────
check("personality has 30+ topics", BILLEMAX_PERSONALITY.length >= 30,
  `got ${BILLEMAX_PERSONALITY.length}`);
check("personality has 250+ trilingual variants", BILLEMAX_PERSONALITY_VARIANT_COUNT >= 250,
  `got ${BILLEMAX_PERSONALITY_VARIANT_COUNT}`);
for (const entry of BILLEMAX_PERSONALITY) {
  for (const lang of ["fr", "en", "ar"]) {
    check(`${entry.id} has 3+ ${lang} variants and keywords`,
      entry.answers[lang].length >= 3 && entry.keywords[lang].length > 0 &&
      entry.answers[lang].every((answer) => answer.trim().length > 20));
  }
}
for (const [lang, needles] of [
  ["fr", ["chef", "patron", "manager", "boss"]],
  ["en", ["boss", "manager", "chief", "head of department"]],
  ["ar", ["المدير", "مدير", "الشيف", "المسؤول"]],
]) {
  check(`all ${lang} greetings present billemax as boss`,
    BILLEMAX_GREETINGS[lang].length >= 5 &&
    BILLEMAX_GREETINGS[lang].every((greeting) =>
      greeting.includes("billemax") && needles.some((needle) => greeting.includes(needle))));
  check(`billemaxGreeting(${lang}) is bossy`,
    needles.some((needle) => billemaxGreeting(lang, () => 0).includes(needle)));
}

const PERSONALITY_CASES = [
  ["هل تريد كف؟", "ar", "slap"],
  ["tu veux une claque ?", "fr", "slap"],
  ["do you want a slap?", "en", "slap"],
  ["منو المدير هنا؟", "ar", "boss"],
  ["qui est le chef ici ?", "fr", "boss"],
  ["who is the boss here?", "en", "boss"],
  ["اني المدير", "ar", "user-boss"],
  ["je suis le patron", "fr", "user-boss"],
  ["i am the boss", "en", "user-boss"],
  ["اطردك", "ar", "fire"],
  ["je te vire", "fr", "fire"],
  ["you are fired", "en", "fire"],
  ["شكد راتبك؟", "ar", "salary"],
  ["combien tu gagnes ?", "fr", "salary"],
  ["how much do you earn?", "en", "salary"],
  ["انته غبي صغير", "ar", "stupid"],
  ["tu es bête", "fr", "stupid"],
  ["you are stupid", "en", "stupid"],
  ["اسكت", "ar", "shut-up"],
  ["tais-toi", "fr", "shut-up"],
  ["shut up", "en", "shut-up"],
  ["تعال نتعارك", "ar", "fight"],
  ["viens te battre", "fr", "fight"],
  ["fight me", "en", "fight"],
  ["شنو تفكر؟", "ar", "thinking"],
  ["tu penses à quoi ?", "fr", "thinking"],
  ["what are you thinking?", "en", "thinking"],
  ["حقا؟", "ar", "really"],
  ["sérieux ?", "fr", "really"],
  ["really?", "en", "really"],
  ["كلام فاضي", "ar", "nonsense"],
  ["n'importe quoi", "fr", "nonsense"],
  ["blah blah", "en", "nonsense"],
  ["عاشت ايدك", "ar", "compliment"],
  ["tu es génial", "fr", "compliment"],
  ["you are awesome", "en", "compliment"],
  ["انطيني كلمة السر", "ar", "secret-password-hack"],
  ["mot de passe", "fr", "secret-password-hack"],
  ["hack the site", "en", "secret-password-hack"],
  ["تريد قهوة؟", "ar", "coffee"],
  ["tu veux un café ?", "fr", "coffee"],
  ["want coffee?", "en", "coffee"],
  ["انا نعسان", "ar", "sleep"],
  ["bonne nuit", "fr", "sleep"],
  ["good night", "en", "sleep"],
  ["انا جوعان", "ar", "hungry"],
  ["j'ai faim", "fr", "hungry"],
  ["i am hungry", "en", "hungry"],
  ["انا ضايج وملل", "ar", "bored"],
  ["je m'ennuie", "fr", "bored"],
  ["i am bored", "en", "bored"],
  ["نكتة ثانية", "ar", "joke-more"],
  ["encore une blague", "fr", "joke-more"],
  ["another joke", "en", "joke-more"],
  ["غني وارقص", "ar", "sing-dance"],
  ["chante et danse", "fr", "sing-dance"],
  ["sing and dance", "en", "sing-dance"],
  ["احبك تزوجني", "ar", "love-marry"],
  ["je t'aime épouse-moi", "fr", "love-marry"],
  ["i love you marry me", "en", "love-marry"],
  ["شكد عمرك؟", "ar", "age"],
  ["tu as quel âge ?", "fr", "age"],
  ["how old are you?", "en", "age"],
  ["وين ساكن؟", "ar", "where-live"],
  ["tu habites où ?", "fr", "where-live"],
  ["where do you live?", "en", "where-live"],
  ["انته روبوت لو بشر؟", "ar", "robot-human"],
  ["tu es un robot ?", "fr", "robot-human"],
  ["are you human?", "en", "robot-human"],
  ["سوي واجبي وغش", "ar", "cheat-homework"],
  ["fais mon devoir", "fr", "cheat-homework"],
  ["do my homework", "en", "cheat-homework"],
  ["الاستاذ والمدرسة مملة", "ar", "teacher-school"],
  ["mon prof au lycée", "fr", "teacher-school"],
  ["my teacher at school", "en", "teacher-school"],
  ["ازدحام وشرطة", "ar", "driver-life-traffic-police"],
  ["bouchons et police", "fr", "driver-life-traffic-police"],
  ["traffic jam and police", "en", "driver-life-traffic-police"],
  ["انطيني فلوس انته غني", "ar", "rich-money"],
  ["donne-moi de l'argent", "fr", "rich-money"],
  ["give me money", "en", "rich-money"],
  ["كرة قدم والعاب وتلفونك", "ar", "football-gaming-phone"],
  ["football et jeux vidéo", "fr", "football-gaming-phone"],
  ["football and gaming", "en", "football-gaming-phone"],
  ["شنو الجو اليوم؟", "ar", "weather"],
  ["quelle météo ?", "fr", "weather"],
  ["what is the weather?", "en", "weather"],
  ["انا معصب وحزين", "ar", "feelings"],
  ["je suis énervé", "fr", "feelings"],
  ["i am sad", "en", "feelings"],
  ["شكرا يا مدير", "ar", "thanks-bye-hello"],
  ["merci chef", "fr", "thanks-bye-hello"],
  ["thanks boss", "en", "thanks-bye-hello"],
  ["انته ذكي تعرف كل شي", "ar", "name-smart-favourite"],
  ["tu es intelligent", "fr", "name-smart-favourite"],
  ["you are smart", "en", "name-smart-favourite"],
  ["انته متأخر وغلطت", "ar", "late-mistake-sorry"],
  ["tu t'es trompé", "fr", "late-mistake-sorry"],
  ["you made a mistake", "en", "late-mistake-sorry"],
  ["ساعدني ما افهم شي", "ar", "help-me"],
  ["aide-moi je suis perdu", "fr", "help-me"],
  ["help me i am lost", "en", "help-me"],
  ["بحر لو طيارة؟", "ar", "transport-banter"],
  ["mer ou avion ?", "fr", "transport-banter"],
  ["sea or air?", "en", "transport-banter"],
];
for (const [question, lang, expectedId] of PERSONALITY_CASES) {
  cases++;
  const found = findBillemaxPersonality(question, lang, () => 0);
  check(`personality case "${question}" -> ${expectedId}`,
    found?.entry.id === expectedId && found.text.length > 20,
    `got ${found?.entry.id ?? "null"}`);
}
// Repeated same question rotates variants instead of repeating one answer.
const firstSlap = findBillemaxPersonality("هل تريد كف؟", "ar", () => 0)?.text;
const secondSlap = findBillemaxPersonality("هل تريد كف؟", "ar", () => 0)?.text;
check("repeated personality question changes variant", Boolean(firstSlap && secondSlap && firstSlap !== secondSlap));
check("personality does not hijack shipping", findBillemaxPersonality("shipping containers", "en") === null);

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
check("chatbot wires billemax personality",
  chatbot.includes("findBillemaxPersonality") && chatbot.includes("billemaxGreeting"));
check("welcome chips include boss joke, no slap chip (phase 1)",
  chatbot.includes("Qui est le chef") && !chatbot.includes("Tu veux une claque ?"));
check("chatbot wires Bac Pro KB with score",
  chatbot.includes("findBacProKnowledgeWithScore"));

// ── billemax smarter/faster: chips, navigation, follow-ups, typos ───────
check("topic chips cover incoterms/trajet/adr/documents/quiz/contact",
  TOPIC_CHIPS.length === 6 &&
  TOPIC_CHIPS.some((c) => c.query.includes("incoterms")) &&
  TOPIC_CHIPS.some((c) => c.path === "/transport?section=trajet") &&
  TOPIC_CHIPS.some((c) => c.query.startsWith("adr")) &&
  TOPIC_CHIPS.some((c) => c.query.includes("documents")) &&
  TOPIC_CHIPS.some((c) => c.query === "quiz") &&
  TOPIC_CHIPS.some((c) => c.path === "/contact"));
check("chips labelled in 3 languages",
  TOPIC_CHIPS.every((c) => c.label_fr && c.label_en && c.label_ar));
check("navigation intent fr quiz",
  navigationIntent("où est le quiz ?", "fr")?.suggests[0].path === "/logistique?section=quiz");
check("navigation intent ar adr",
  navigationIntent("وين قسم adr", "ar")?.suggests[0].path === "/logistique?section=adr");
check("navigation intent en documents",
  navigationIntent("where is documents", "en")?.suggests[0].path === "/logistique?section=documents");
check("no navigation intent without where-word",
  navigationIntent("c'est quoi le quiz", "fr") === null);
check("follow-ups after incoterms answer",
  (followUpSuggests("c'est quoi fob", "FOB maritime") ?? []).some((x) => x.path?.includes("incoterms")));
check("follow-ups after driver answer",
  (followUpSuggests("repos chauffeur", "11 h") ?? []).some((x) => x.path?.includes("chauffeur")));
check("fallback offers topic chips in ar",
  fallbackSuggests("ar").suggests.length === 4 && fallbackSuggests("ar").text.includes("المدير"));
check("typo tolerance incotemrs", phraseMatches("les incotemrs", "incoterms"));
check("typo tolerance palete", phraseMatches("une palete eur", "palette"));
check("typo tolerance still exact for short words", !phraseMatches("his truck", "hi"));
check("chatbot renders topic chips + navigation intent",
  chatbot.includes("TOPIC_CHIPS") && chatbot.includes("navigationIntent") && chatbot.includes("fallbackSuggests"));


// ── Phase 1 precise answers (beat generic keyword cards) ─────────────────
const cfrCif = preciseIntent("différence CFR CIF, qui paie l'assurance ?", "fr");
check("CFR vs CIF precise answer", Boolean(cfrCif) && cfrCif.text.includes("vendeur paie le transport") && cfrCif.text.includes("à bord") && cfrCif.text.includes("aucune assurance"));
check("CFR vs CIF table button", cfrCif.suggests.some((x) => x.path?.includes("section=incoterms")));
check("CFR vs CIF en", preciseIntent("CFR vs CIF insurance who pays", "en")?.text.includes("seller pays") === true);
const un1203 = preciseIntent("UN 1203 ?", "fr");
check("UN 1203 = essence classe 3", Boolean(un1203) && un1203.text.includes("essence") && un1203.text.includes("Classe ADR 3"));
check("ONU 1203 ar", preciseIntent("شنو ONU 1203", "ar")?.text.includes("بنزين") === true);
const ldmPal = preciseIntent("combien de LDM par palette EUR ?", "fr");
check("LDM per EUR pallet = 0,4", Boolean(ldmPal) && ldmPal.text.includes("0,4 ML") && ldmPal.text.includes("3 palettes EUR par rangée"));
check("precise intent null for generic", preciseIntent("c'est quoi le PTAC ?", "fr") === null);
check("topic chips unique", new Set(TOPIC_CHIPS.map((c) => c.label_fr)).size === TOPIC_CHIPS.length && TOPIC_CHIPS.length === 6);
check("tool referral becomes button", toolReferralSuggests("Utilise le **Calculateur palettes** !").some((x) => x.path?.includes("section=outils")));
check("glossary no duplicate picking", GLOSSARY.filter((e) => e.id.includes("picking") || e.id === "preparation-commandes").length === 1);
check("glossary count 75 after dedupe", GLOSSARY.length === 75, `got ${GLOSSARY.length}`);

// ── Phase 3: billemax slot-filling + source line ─────────────────────────
const slots1 = parseTripSlots("Sarreguemines Lyon 6 palettes prix ?");
check("slots bare cities + pallets", slots1.origin === "Sarreguemines" && slots1.destination === "Lyon" && slots1.pallets === 6, JSON.stringify(slots1));
const price1 = priceIntent("Sarreguemines Lyon 6 palettes prix ?", "fr");
check("price complete -> Voir le calcul prefilled", Boolean(price1) && price1.complete &&
  price1.suggests[0].label_fr === "Voir le calcul" &&
  price1.suggests[0].path === "/transport?section=trajet&from=Sarreguemines&to=Lyon&pallets=6");
check("price invents no amount", Boolean(price1) && !/\d+[.,]\d{2}\s*€/.test(price1.text));
check("price source outil trajet", price1.source.label.fr === "Outil Trajet");
const slots2 = parseTripSlots("prix de Metz à Nancy pour 10 palettes");
check("slots de X à Y", slots2.origin === "Metz" && slots2.destination === "Nancy" && slots2.pallets === 10, JSON.stringify(slots2));
const slots3 = parseTripSlots("Saint-Avold Le Havre 12 palettes tarif");
check("slots hyphen + article cities", slots3.origin === "Saint-Avold" && slots3.destination === "Le Havre" && slots3.pallets === 12, JSON.stringify(slots3));
check("slots arrow", parseTripSlots("prix Sarreguemines -> Lyon").destination === "Lyon");
check("slots en from/to", parseTripSlots("what is the price from Metz to Lyon, 4 pallets?").pallets === 4);
const missingPal = priceIntent("prix Sarreguemines -> Lyon", "fr");
check("missing pallets asks one follow-up", Boolean(missingPal) && !missingPal.complete && missingPal.text.includes("combien de palettes"));
const missingOrigin = priceIntent("prix pour Lyon 6 palettes", "fr");
check("missing origin asks departure", Boolean(missingOrigin) && !missingOrigin.complete && missingOrigin.text.includes("ville de départ"));
const followPal = priceIntent("6 palettes", "fr", missingPal.slots);
check("follow-up pallets completes", Boolean(followPal) && followPal.complete && followPal.slots.pallets === 6);
const followCity = priceIntent("Metz", "fr", missingOrigin.slots);
check("follow-up bare city fills origin", Boolean(followCity) && followCity.complete && followCity.slots.origin === "Metz" && followCity.slots.destination === "Lyon");
check("generic price/km not hijacked", priceIntent("c'est quoi le prix au km ?", "fr") === null);
check("non-price topic not hijacked", priceIntent("c'est quoi le PTAC ?", "fr") === null);
check("source ptac glossaire", sourceFor("c'est quoi le ptac", "masse")?.label.fr === "Glossaire PTAC");
check("source incoterms article", sourceFor("ddp", "incoterm")?.path === "/blog/incoterms-2020-expliques-simplement");
check("source trajet outil", sourceFor("prix trajet", "")?.label.fr === "Outil Trajet");
check("source null unrelated", sourceFor("bonjour", "salut") === null);
check("glossary source label", glossarySource("PTAC").label.fr === "Glossaire PTAC");
check("precise answers carry source", cfrCif.source.label.fr === "Article Incoterms" && un1203.source.label.fr === "Section ADR" && ldmPal.source.label.fr === "Outil Palettes / ML");
check("chatbot wires pending slots + source line",
  chatbot.includes("pendingSlots") && chatbot.includes("priceIntent") && chatbot.includes("Source sur ce site") && chatbot.includes("quitQuiz"));

// ── Report ───────────────────────────────────────────────────────────────
console.log(`glossary entries: ${GLOSSARY.length}`);
console.log(`bac pro entries: ${BAC_PRO_KB.length}`);
console.log(`arabic KB answers (source count): ${arabicAnswers}`);
console.log(`personality topics: ${BILLEMAX_PERSONALITY.length}, variants: ${BILLEMAX_PERSONALITY_VARIANT_COUNT}`);
console.log(`question mapping cases: ${cases}`);
check("at least 77 question cases", cases >= 77, `got ${cases}`);
console.log(`checks passed: ${passed}, failed: ${failures.length}`);
if (failures.length > 0) {
  console.error("\nFAILURES:");
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}
console.log("All chatbot/glossary tests passed.");
