import { useState, useRef, useEffect, useCallback } from "react";
import { X, Send, HelpCircle, FileText, ChevronDown, ChevronUp } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useLocation } from "wouter";
import type { Lang } from "@/context/AppContext";
import { BAC_PRO_KB, findBacProKnowledgeWithScore, getBacProCalculation } from "@/lib/bacProKnowledge";
import { GLOSSARY, findGlossaryEntry, glossaryAnswer } from "@/lib/glossary";
import { bestMatch, matchesAny, tokenize } from "@/lib/chatMatch";
import { BILLEMAX_PERSONALITY, billemaxGreeting, findBillemaxPersonality } from "@/lib/billemaxPersonality";
import { TOPIC_CHIPS, navigationIntent, followUpSuggests, fallbackSuggests, preciseIntent, toolReferralSuggests, priceIntent, sourceFor, glossarySource, type BillemaxSource, type TripSlots } from "@/lib/billemaxIntents";

// ═══════════════════════════════════════════════════════════════════════════
// FUTURE PROVIDER HOOK (not connected, not advertised in the UI)
// billemax is a virtual assistant running on the built-in knowledge base
// and glossary below. A provider URL could be wired here later, in a
// separately-scoped change; until then callAI is never used for answers.
// ═══════════════════════════════════════════════════════════════════════════
async function callAI(message: string, lang: Lang): Promise<string | null> {
  const url = import.meta.env.VITE_AI_PROVIDER_URL as string | undefined;
  if (!url) return null;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, lang, context: "lazard-transport-logistics" }),
    });
    if (!res.ok) return null;
    const data = await res.json() as { reply?: string };
    return data.reply ?? null;
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// LANGUAGE AUTO-DETECTION
// ═══════════════════════════════════════════════════════════════════════════
function detectLang(text: string, current: Lang): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  const tokens = new Set(tokenize(text));
  const count = (words: string[]) => words.filter((w) => tokens.has(w)).length;
  const fr = count(["bonjour", "salut", "merci", "comment", "quoi", "palette", "camion", "devis", "chauffeur", "livraison", "combien", "quel", "quelle", "fret", "poids", "calculer", "douane", "est", "les", "des", "une", "pour"]);
  const en = count(["hello", "hi", "thanks", "thank", "what", "how", "price", "pallet", "truck", "driver", "delivery", "customs", "please", "the", "is", "for"]);
  if (fr >= 2 && fr > en) return "fr";
  if (en >= 2 && en > fr) return "en";
  if (tokens.has("bonjour") || tokens.has("merci")) return "fr";
  if (tokens.has("hello") || tokens.has("thanks")) return "en";
  return current;
}

// ═══════════════════════════════════════════════════════════════════════════
// RANDOM GREETINGS POOL
// ═══════════════════════════════════════════════════════════════════════════
const WELCOMES: Record<Lang, string> = {
  en: "\n\nI can help you with:\n• 💰 Prices & quotes · 📍 Tracking\n• 🚛 Driver regulations · 📦 Pallets\n• 📋 Incoterms 2020 · 📄 Documents\n• 🔧 Logistics calculators · ❓ Quiz mode\n\nType a question or use the quick actions!",
  fr: "\n\nJe peux vous aider avec les bases du Bac Pro Transport :\n• Glossaire : PTAC, PTRA, charge utile, BAF, CAF, LDM…\n• Fret maritime, aérien et routier, UP et poids taxable\n• Incoterms 2020, CMR, BL, AWB et documents\n• Douane, EORI, temps de conduite et de repos\n\nPour un calcul, envoyez les données et la formule de votre exercice.",
  ar: "\n\nيمكنني مساعدتك في:\n• 💰 الأسعار والعروض · 📍 تتبع الشحنات\n• 🚛 لوائح السائقين · 📦 المنصات\n• 📋 إنكوترمز 2020 · 📄 الوثائق\n• 🔧 الحاسبات · ❓ وضع الاختبار\n\nاكتب سؤالاً أو استخدم الأزرار السريعة!",
};

function randomGreeting(lang: Lang): string {
  return billemaxGreeting(lang) + WELCOMES[lang];
}

// Welcome chips only: the six topic chips (Incoterms, trajet, ADR,
// documents, quiz, contact) live permanently above the input, so they are
// not repeated here.
const WELCOME_SUGGESTS: SuggestItem[] = [
  { label_en: "👑 Who is the boss?", label_fr: "👑 Qui est le chef ?", label_ar: "👑 منو المدير؟", query: "qui est le chef" },
  { label_en: "😄 Tell a joke", label_fr: "😄 Une blague", label_ar: "😄 نكتة", query: "encore une blague" },
  { label_en: "⚖️ What is PTAC?", label_fr: "⚖️ C'est quoi le PTAC ?", label_ar: "⚖️ شنو PTAC؟", query: "c'est quoi le ptac" },
];

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════
interface SuggestItem {
  label_en: string;
  label_fr: string;
  label_ar?: string;
  query: string;
  path?: string;
}

interface NavAction {
  label_en: string;
  label_fr: string;
  label_ar?: string;
  path: string;
  emoji: string;
}

interface KBEntry {
  keywords_en: string[];
  keywords_fr: string[];
  keywords_ar?: string[];
  answer_en: string;
  answer_fr: string;
  answer_ar?: string;
  casual?: boolean;
  suggests?: SuggestItem[];
}

interface QuizQuestion {
  q_en: string;
  q_fr: string;
  options_en: string[];
  options_fr: string[];
  correct: number;
  explain_en: string;
  explain_fr: string;
}

interface DocStep {
  q_en: string;
  q_fr: string;
  q_ar?: string;
  yes_ar?: string;
  no_ar?: string;
  yes_en: string;
  yes_fr: string;
  no_en: string;
  no_fr: string;
  yes_next: number | "result";
  no_next: number | "result";
  yes_docs?: string[];
  no_docs?: string[];
}

interface Message {
  role: "bot" | "user";
  text: string;
  id: number;
  suggests?: SuggestItem[];
  quizOptions?: { en: string[]; fr: string[] };
  docOptions?: boolean;
  /** "Source sur ce site : …" clickable line under the answer. */
  source?: BillemaxSource;
  isResult?: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// NAVIGATION QUICK ACTIONS
// ═══════════════════════════════════════════════════════════════════════════
const NAV_ACTIONS: NavAction[] = [
  { emoji: "🚛", label_en: "Transport",          label_fr: "Transport",            label_ar: "النقل",            path: "/transport"                },
  { emoji: "📍", label_en: "Track Shipment",     label_fr: "Suivre un envoi",      label_ar: "تتبع الشحنة",      path: "/transport?section=suivi"      },
  { emoji: "🧑‍✈️", label_en: "Driver Rules",       label_fr: "Règles chauffeur",     label_ar: "قواعد السائق",     path: "/transport?section=chauffeur"  },
  { emoji: "📦", label_en: "Logistics",          label_fr: "Logistique",           label_ar: "اللوجستيك",        path: "/logistique"               },
  { emoji: "🔧", label_en: "Logistics Tools",    label_fr: "Outils logistiques",   label_ar: "أدوات لوجستية",    path: "/logistique?section=outils"    },
  { emoji: "📋", label_en: "Incoterms",          label_fr: "Incoterms",            label_ar: "إنكوترمز",         path: "/transport?section=incoterms#transport-incoterms" },
  { emoji: "📄", label_en: "Documents",          label_fr: "Documents",            label_ar: "الوثائق",          path: "/logistique?section=documents" },
  { emoji: "📞", label_en: "Contact",            label_fr: "Contact",              label_ar: "اتصل بنا",         path: "/contact"                  },
];

// ═══════════════════════════════════════════════════════════════════════════
// QUIZ QUESTIONS DATABASE
// ═══════════════════════════════════════════════════════════════════════════
const LEGACY_QUIZ: QuizQuestion[] = [
  {
    q_en: "🚛 What is the maximum **continuous driving time** under EU Reg. 561/2006?",
    q_fr: "🚛 Quelle est la durée maximale de **conduite continue** selon le règl. UE 561/2006 ?",
    options_en: ["3 hours", "4 hours 30 min", "5 hours", "6 hours"],
    options_fr: ["3 heures", "4 heures 30 min", "5 heures", "6 heures"],
    correct: 1,
    explain_en: "✅ Correct! Maximum continuous driving is **4h30**. After that, a **45-minute break** is mandatory (can be split: 15 + 30 min).",
    explain_fr: "✅ Correct ! La conduite continue max est **4h30**. Une pause de **45 min** est alors obligatoire (peut être fractionnée : 15 + 30 min).",
  },
  {
    q_en: "📦 How many **EUR pallets** fit in a standard semi-trailer (13.6m)?",
    q_fr: "📦 Combien de **palettes EUR** rentrent dans une semi-remorque standard (13,6m) ?",
    options_en: ["24 pallets", "28 pallets", "33 pallets", "40 pallets"],
    options_fr: ["24 palettes", "28 palettes", "33 palettes", "40 palettes"],
    correct: 2,
    explain_en: "✅ Correct! A standard 13.6m trailer fits **33 EUR pallets** (120×80cm). Floor dimensions: 13.6m × 2.4m.",
    explain_fr: "✅ Correct ! Une remorque standard de 13,6m contient **33 palettes EUR** (120×80cm). Dimensions : 13,6m × 2,4m.",
  },
  {
    q_en: "📋 Which Incoterm gives the **buyer maximum obligation** (buyer does everything)?",
    q_fr: "📋 Quel Incoterm donne **le maximum d'obligations à l'acheteur** ?",
    options_en: ["DDP", "DAP", "EXW", "FCA"],
    options_fr: ["DDP", "DAP", "EXW", "FCA"],
    correct: 2,
    explain_en: "✅ Correct! **EXW (Ex Works)** — the seller only makes goods available at their premises. The buyer handles everything: loading, export customs, freight, import customs.",
    explain_fr: "✅ Correct ! **EXW (À l'usine)** — le vendeur met seulement les marchandises à disposition dans ses locaux. L'acheteur gère tout : chargement, douane export, fret, douane import.",
  },
  {
    q_en: "📐 What is the standard **EUR pallet size**?",
    q_fr: "📐 Quelle est la taille standard d'une **palette EUR** ?",
    options_en: ["100 × 80 cm", "120 × 80 cm", "120 × 100 cm", "140 × 80 cm"],
    options_fr: ["100 × 80 cm", "120 × 80 cm", "120 × 100 cm", "140 × 80 cm"],
    correct: 1,
    explain_en: "✅ Correct! The **EUR/EPAL pallet** is **120 × 80 cm**, max load 1,500 kg static, 1,000 kg dynamic.",
    explain_fr: "✅ Correct ! La **palette EUR/EPAL** mesure **120 × 80 cm**, charge max 1 500 kg statique, 1 000 kg dynamique.",
  },
  {
    q_en: "🚢 Which Incoterms are **maritime only** (cannot be used for road transport)?",
    q_fr: "🚢 Quels Incoterms sont **maritime uniquement** (ne s'utilisent pas pour le transport routier) ?",
    options_en: ["EXW and DDP", "FCA and DAP", "FOB and CIF", "CPT and CIP"],
    options_fr: ["EXW et DDP", "FCA et DAP", "FOB et CIF", "CPT et CIP"],
    correct: 2,
    explain_en: "✅ Correct! **FOB** and **CIF** are for maritime transport only. For road freight, use **FCA** (instead of FOB) and **CIP** (instead of CIF).",
    explain_fr: "✅ Correct ! **FOB** et **CIF** sont uniquement pour le maritime. Pour la route, utilisez **FCA** (au lieu de FOB) et **CIP** (au lieu de CIF).",
  },
  {
    q_en: "📜 What is the **CMR** in road transport?",
    q_fr: "📜 Qu'est-ce que le **CMR** dans le transport routier ?",
    options_en: ["A truck model", "International consignment note", "A customs form", "A driver licence type"],
    options_fr: ["Un modèle de camion", "Lettre de voiture internationale", "Un formulaire douanier", "Un type de permis de conduire"],
    correct: 1,
    explain_en: "✅ Correct! The **CMR** is the International Consignment Note for road freight, based on the Geneva Convention (1956). Mandatory for cross-border transport in 55+ countries.",
    explain_fr: "✅ Correct ! Le **CMR** est la lettre de voiture internationale pour le transport routier, basée sur la Convention de Genève (1956). Obligatoire pour le transfrontalier dans 55+ pays.",
  },
  {
    q_en: "⚖️ What is the **maximum GVW** for a standard articulated truck (semi) in the EU?",
    q_fr: "⚖️ Quelle est la **masse maximale de l'ensemble** articulé (tracteur + semi) en UE ?",
    options_en: ["32 tonnes", "36 tonnes", "40 tonnes", "44 tonnes"],
    options_fr: ["32 tonnes", "36 tonnes", "40 tonnes", "44 tonnes"],
    correct: 2,
    explain_en: "✅ Correct! **40 tonnes** maximum combination mass (GCW/PTRA) for a standard articulated truck, up to **44t** in combined transport with an ISO container.",
    explain_fr: "✅ Correct ! **40 tonnes** de masse maximale d'ensemble (PTRA/MMA ensemble) pour un articulé standard, jusqu'à **44t** en transport combiné avec conteneur ISO.",
  },
  {
    q_en: "⏰ What is the **minimum weekly rest** for EU truck drivers?",
    q_fr: "⏰ Quel est le **repos hebdomadaire minimum** pour les chauffeurs poids lourds UE ?",
    options_en: ["24 hours", "36 hours", "45 hours", "56 hours"],
    options_fr: ["24 heures", "36 heures", "45 heures", "56 heures"],
    correct: 2,
    explain_en: "✅ Correct! Normal weekly rest is **45 hours**. In two consecutive weeks you need two regular 45h rests, or one regular plus one reduced rest of at least 24h; the reduction must be compensated before the end of the third following week.",
    explain_fr: "✅ Correct ! Le repos hebdomadaire normal est **45 heures**. Sur deux semaines consécutives : deux repos de 45h, ou un repos normal + un repos réduit d'au moins 24h ; la réduction doit être compensée avant la fin de la 3e semaine suivante.",
  },
];

const CURRENT_QUIZ: QuizQuestion[] = [
  {
    q_en: "What does **BAF** mean in maritime transport?",
    q_fr: "Que signifie **BAF** dans le transport maritime ?",
    options_en: ["A port document", "A fuel-related surcharge", "A container type", "An air freight document"],
    options_fr: ["Un document portuaire", "Un supplément lié au carburant", "Un type de conteneur", "Un document aérien"],
    correct: 1,
    explain_en: "Correct! BAF means Bunker Adjustment Factor. It is linked to the ship's fuel cost.",
    explain_fr: "Correct ! Le BAF est un supplément lié au prix du carburant du navire.",
  },
  {
    q_en: "What is **1 EVP / TEU**?",
    q_fr: "À quoi correspond **1 EVP / TEU** ?",
    options_en: ["A 20-foot container", "A 40-foot container", "A pallet", "A truck"],
    options_fr: ["Un conteneur de 20 pieds", "Un conteneur de 40 pieds", "Une palette", "Un camion"],
    correct: 0,
    explain_en: "Correct! One 20-foot container equals 1 EVP. A 40-foot container is generally 2 EVP.",
    explain_fr: "Correct ! Un conteneur de 20 pieds vaut 1 EVP. Un conteneur de 40 pieds vaut généralement 2 EVP.",
  },
  {
    q_en: "How do you calculate air cargo volume?",
    q_fr: "Comment calcule-t-on le volume en fret aérien ?",
    options_en: ["Length × width × height", "Weight × price", "Distance ÷ time", "PTAC − empty weight"],
    options_fr: ["Longueur × largeur × hauteur", "Poids × prix", "Distance ÷ temps", "PTAC − poids à vide"],
    correct: 0,
    explain_en: "Correct! Volume = length × width × height, with the same unit for all dimensions.",
    explain_fr: "Correct ! Volume = longueur × largeur × hauteur, avec la même unité pour toutes les dimensions.",
  },
  {
    q_en: "What is the **taxable weight** in air freight?",
    q_fr: "Qu'est-ce que le **poids taxable** en fret aérien ?",
    options_en: ["Always the real weight", "The weight used for the tariff, following the exercise rule", "The vehicle PTAC", "The net weight only"],
    options_fr: ["Toujours le poids réel", "Le poids utilisé pour le tarif selon la règle de l'exercice", "Le PTAC du véhicule", "Seulement le poids net"],
    correct: 1,
    explain_en: "Correct! Compare real and volumetric weight according to the rule given in the exercise.",
    explain_fr: "Correct ! On compare le poids réel et le poids volumétrique selon la règle donnée dans l'exercice.",
  },
  {
    q_en: "What is a **CMR**?",
    q_fr: "Qu'est-ce qu'une **CMR** ?",
    options_en: ["A road consignment note", "A maritime container", "An airport fee", "A customs tax"],
    options_fr: ["Une lettre de voiture routière", "Un conteneur maritime", "Un frais d'aéroport", "Une taxe douanière"],
    correct: 0,
    explain_en: "Correct! The CMR is the road transport consignment note.",
    explain_fr: "Correct ! La CMR est la lettre de voiture du transport routier.",
  },
  {
    q_en: "Which document is used for maritime transport?",
    q_fr: "Quel document est utilisé pour le transport maritime ?",
    options_en: ["AWB", "BL / Bill of Lading", "CMR only", "EORI"],
    options_fr: ["AWB", "BL / connaissement maritime", "Seulement la CMR", "EORI"],
    correct: 1,
    explain_en: "Correct! The BL is the maritime transport document. AWB is used for air freight.",
    explain_fr: "Correct ! Le BL est le document du transport maritime. L'AWB est utilisé pour le fret aérien.",
  },
  {
    q_en: "Which Incoterm gives the seller the greatest responsibility?",
    q_fr: "Quel Incoterm donne la plus grande responsabilité au vendeur ?",
    options_en: ["EXW", "FCA", "DAP", "DDP"],
    options_fr: ["EXW", "FCA", "DAP", "DDP"],
    correct: 3,
    explain_en: "Correct! With DDP, the seller takes care of transport and the agreed import responsibilities.",
    explain_fr: "Correct ! Avec DDP, le vendeur prend en charge le transport et les responsabilités d'import prévues.",
  },
  {
    q_en: "What is the **charge utile**?",
    q_fr: "Qu'est-ce que la **charge utile** ?",
    options_en: ["The maximum goods weight the vehicle can carry", "The empty vehicle weight", "The road distance", "The toll price"],
    options_fr: ["Le poids maximum de marchandises transportables", "Le poids à vide", "La distance routière", "Le prix du péage"],
    correct: 0,
    explain_en: "Correct! Charge utile is the goods payload. A common formula is PTAC − empty weight.",
    explain_fr: "Correct ! La charge utile est le poids de marchandises transportables. Une formule fréquente est PTAC − poids à vide.",
  },
];

// Legacy + current questions merged (duplicate CMR question dropped),
// so no quiz knowledge is orphaned.
const QUIZ: QuizQuestion[] = [
  ...LEGACY_QUIZ.filter((q) => !q.q_en.includes("What is the **CMR**")),
  ...CURRENT_QUIZ,
];

// ═══════════════════════════════════════════════════════════════════════════
// DOCUMENT ASSISTANT FLOW
// ═══════════════════════════════════════════════════════════════════════════
const DOC_FLOW: DocStep[] = [
  // Step 0
  {
    q_en: "📄 **Document Assistant** — Let's find the right documents for your shipment.\n\nIs this an **international shipment** (crossing a border)?",
    q_fr: "📄 **Assistant documentaire** — Trouvons les bons documents pour votre envoi.\n\nS'agit-il d'un **envoi international** (franchissement de frontière) ?",
    yes_en: "Yes, international", no_en: "No, domestic (France only)",
    yes_fr: "Oui, international", no_fr: "Non, national (France uniquement)",
    q_ar: "📄 **مساعد الوثائق** — لنجد الوثائق المناسبة لشحنتك.\n\nهل هي **شحنة دولية** تعبر حدوداً؟",
    yes_ar: "نعم، دولية", no_ar: "لا، داخل فرنسا فقط",
    yes_next: 1, no_next: "result",
    no_docs: ["Commercial invoice / Bon de livraison", "Packing list", "Driver's licence", "Vehicle registration (carte grise)"],
  },
  // Step 1
  {
    q_en: "Is the destination **within the EU** (single market)?",
    q_fr: "La destination est-elle **dans l'UE** (marché unique) ?",
    yes_en: "Yes, EU country", no_en: "No, outside EU (UK, CH, TR…)",
    yes_fr: "Oui, pays UE", no_fr: "Non, hors UE (UK, CH, TR…)",
    q_ar: "هل الوجهة **داخل الاتحاد الأوروبي**؟",
    yes_ar: "نعم، دولة أوروبية", no_ar: "لا، خارج الاتحاد الأوروبي",
    yes_next: 2, no_next: "result",
    no_docs: ["CMR consignment note ⭐ MANDATORY", "Commercial invoice", "Packing list", "Export customs declaration (DAU/SAD)", "EUR 1 certificate (if applicable)", "EORI number", "Driver CPC certificate", "Community licence"],
  },
  // Step 2
  {
    q_en: "Are you carrying **high-value or fragile goods** (electronics, pharmaceuticals, fine art)?",
    q_fr: "Transportez-vous des **marchandises de valeur ou fragiles** (électronique, pharma, art) ?",
    yes_en: "Yes, sensitive goods", no_en: "No, standard goods",
    yes_fr: "Oui, marchandises sensibles", no_fr: "Non, marchandises standard",
    q_ar: "هل تنقل **بضائع ثمينة أو هشة** (إلكترونيات، أدوية، أعمال فنية)؟",
    yes_ar: "نعم، بضائع حساسة", no_ar: "لا، بضائع عادية",
    yes_next: "result", no_next: "result",
    yes_docs: ["CMR consignment note ⭐ MANDATORY", "Commercial invoice", "Packing list", "All-risks cargo insurance certificate", "Driver CPC certificate", "Community licence", "Tachograph records"],
    no_docs: ["CMR consignment note ⭐ MANDATORY", "Commercial invoice", "Packing list", "Driver CPC certificate", "Community licence", "Tachograph records"],
  },
];


// ═══════════════════════════════════════════════════════════════════════════
// KNOWLEDGE BASE
// ═══════════════════════════════════════════════════════════════════════════
const KB: KBEntry[] = [
  {
    keywords_en: ["how are you","how're you","how you doing","you good","you ok","how is it going"],
    keywords_fr: ["ça va","comment vas-tu","comment allez-vous","tu vas bien","vous allez bien"],
    keywords_ar: ["شلونك","كيفك","شلونج","شخبارك","كيف حالك","كيفكم","شلونكم","اخبارك","وش اخبارك"],
    answer_en: "😊 I'm doing great, thanks for asking! Just here ready to help with anything transport & logistics related. How about you — what can I help you with today?",
    answer_fr: "😊 Ça va très bien, merci de demander ! Je suis là pour vous aider sur tout ce qui touche au transport et à la logistique. Et vous, qu'est-ce que je peux faire pour vous ?",
    answer_ar: "😊 الحمدلله تمام، شكراً على سؤالك! أنا هنا جاهز أساعدك بأي شي يخص النقل واللوجستيك. وانته شلونك؟ وش تحتاج اليوم؟",
    casual: true,
  },
  {
    keywords_en: ["thank you","thanks","thx","appreciate","much appreciated","great job","well done"],
    keywords_fr: ["merci","merci beaucoup","je vous remercie","super merci","bravo"],
    keywords_ar: ["شكرا","شكراً","يعطيك العافية","مشكور","تسلم","يسلمو","ثانكس","الله يعطيك العافية","تسلم ايدك"],
    answer_en: "🙏 You're very welcome! Happy to help anytime. Let me know if you have any other question about transport, logistics, or anything on the site!",
    answer_fr: "🙏 Avec plaisir ! N'hésitez pas si vous avez d'autres questions sur le transport, la logistique ou le site.",
    answer_ar: "🙏 العفو، أي وقت تحتاج فيه! لا تتردد تسألني عن أي شي يخص النقل أو اللوجستيك أو أي صفحة بالموقع.",
    casual: true,
  },
  {
    keywords_en: ["bye","goodbye","see you","see ya","gotta go","take care"],
    keywords_fr: ["au revoir","à bientôt","à plus","je m'en vais","bonne journée","bonne soirée"],
    keywords_ar: ["مع السلامة","باي","تصبح على خير","الله وياك","إلى اللقاء","خلاص باي","سلامات","اشوفك بعدين"],
    answer_en: "👋 Take care! Come back anytime you need help with transport or logistics — I'll be right here.",
    answer_fr: "👋 Prenez soin de vous ! Revenez quand vous voulez pour toute question de transport ou logistique.",
    answer_ar: "👋 مع السلامة! ارجعلي أي وقت تحتاج مساعدة بالنقل أو اللوجستيك، راح أكون هنا.",
    casual: true,
  },
  {
    keywords_en: ["who are you","what is your name","your name","are you a robot","are you ai","are you an ai","are you human","virtual assistant"],
    keywords_fr: ["qui es-tu","quel est ton nom","comment tu t'appelles","es-tu un robot","es-tu une ia","assistant virtuel"],
    keywords_ar: ["مين انته","شو اسمك","ما اسمك","انته روبوت","انته ذكاء اصطناعي","مين حضرتك","منو انته"],
    answer_en: "🤖 I'm **billemax**, the virtual assistant for Lazard Transport — not an AI model. I answer from a built-in knowledge base and glossary about transport, logistics, documents and school exercises, instantly and for free.",
    answer_fr: "🤖 Je suis **billemax**, l'assistant virtuel de Lazard Transport — pas un modèle d'IA. Je réponds à partir d'une base de connaissances et d'un glossaire intégrés : transport, logistique, documents et exercices de Bac Pro, instantanément et gratuitement.",
    answer_ar: "🤖 أنا **billemax**، المساعد الافتراضي لشركة Lazard Transport! أشتغل بقاعدة معرفة مدمجة أجاوبك فيها على أسئلتك عن النقل واللوجستيك والأسعار والوثائق وغيرها — بشكل فوري ومجاني.",
    casual: true,
  },
  {
    keywords_en: ["joke","make me laugh","tell me something funny"],
    keywords_fr: ["blague","fais-moi rire","raconte une blague"],
    keywords_ar: ["نكتة","ضحكني","قول نكتة","شي مضحك"],
    answer_en: "😄 Why did the truck driver bring a ladder to work? Because he heard the delivery was **going up** in the world! 🚛📈\n\nOkay, back to business — need help with anything transport-related?",
    answer_fr: "😄 Pourquoi le camionneur a-t-il apporté une échelle au travail ? Parce qu'il avait entendu que la livraison allait **monter** en flèche ! 🚛📈\n\nBon, revenons au sérieux — besoin d'aide sur un sujet transport ?",
    answer_ar: "😄 ليش السائق حط سلم بالشاحنة؟ لأنه سمع إن التوصيل رايح **يطلع** فوق! 🚛📈\n\nطيب نرجع للجد، تحتاج مساعدة بشي يخص النقل؟",
    casual: true,
  },
  {
    keywords_en: ["how old are you","when were you created","who made you","who built you","who created you"],
    keywords_fr: ["quel âge as-tu","quand as-tu été créé","qui t'a créé","qui t'a fait"],
    keywords_ar: ["كم عمرك","متى انسويت","منو سواك","منو صنعك","شكد عمرك"],
    answer_en: "🛠️ I was built as part of the Lazard Transport project to help visitors quickly with logistics questions. I don't have an age, but I'm always ready to help!",
    answer_fr: "🛠️ J'ai été créé dans le cadre du projet Lazard Transport pour aider rapidement les visiteurs sur les questions de logistique. Je n'ai pas d'âge, mais je suis toujours prêt à aider !",
    answer_ar: "🛠️ أنا اتسويت كجزء من مشروع Lazard Transport عشان أساعد الزوار بسرعة بأسئلة اللوجستيك. ماعندي عمر، بس دايماً جاهز أساعد!",
    casual: true,
  },
  {
    keywords_en: ["hello","hi","hey","good morning","good afternoon","good evening"],
    keywords_fr: ["bonjour","salut","coucou","bonsoir"],
    keywords_ar: ["مرحبا","هلا","السلام عليكم","صباح الخير","مساء الخير","اهلين","هاي","سلام"],
    answer_en: "👋 Hello! I'm **billemax**, your logistics assistant.\n\nAsk me about pricing, tracking, Incoterms, driver rules, pallets, documents, or type **quiz** to test your logistics knowledge!",
    answer_fr: "👋 Bonjour ! Je suis **billemax**, votre assistant logistique.\n\nPosez-moi des questions sur les tarifs, le suivi, les Incoterms, les règles chauffeur, les palettes, les documents, ou tapez **quiz** pour tester vos connaissances !",
    answer_ar: "👋 مرحباً! أنا **billemax**، المساعد الافتراضي للوجستيك.\n\nاسألني عن الأسعار أو التتبع أو إنكوترمز أو قواعد السائق أو المنصات أو الوثائق، أو اكتب **اختبار** لتجربة معلوماتك!",
    suggests: [
      { label_en: "💰 Prices", label_fr: "💰 Tarifs", label_ar: "💰 الأسعار", query: "price cost rate" },
      { label_en: "📍 Track", label_fr: "📍 Suivi", label_ar: "📍 تتبع", query: "track shipment" },
      { label_en: "❓ Quiz", label_fr: "❓ Quiz", label_ar: "❓ اختبار", query: "quiz" },
    ],
  },
  {
    keywords_en: ["price","cost","rate","how much","pricing","quote","estimate","transport price"],
    keywords_fr: ["prix","coût","tarif","combien","frais","tarification","devis","estimation"],
    keywords_ar: ["السعر","الأسعار","كم يكلف","التكلفة","عرض سعر","التسعيرة"],
    answer_en: "📊 **Our transport rates:**\n• Base rate: **1.20 €/km**\n• Pallet surcharge: **5.00 €/pallet**\n• Fuel surcharge: ~28–36 L/100km (truck)\n• Tolls: 0.12–0.22 €/km depending on vehicle\n\n**Formula:** (distance × 1.20) + (pallets × 5.00)\n\n💡 Use the **Cost Simulator** for a full breakdown!",
    answer_fr: "📊 **Nos tarifs de transport :**\n• Tarif de base : **1,20 €/km**\n• Supplément palette : **5,00 €/palette**\n• Surcharge carburant : ~28–36 L/100km (camion)\n• Péages : 0,12–0,22 €/km selon le véhicule\n\n**Formule :** (distance × 1,20) + (palettes × 5,00)\n\n💡 Utilisez le **Simulateur de coût** pour le détail complet !",
    answer_ar: "📊 **أسعار النقل عندنا:**\n• السعر الأساسي: **1.20 يورو/كم**\n• إضافة المنصة: **5.00 يورو/منصة**\n• الوقود: حوالي 28–36 لتر/100كم (شاحنة)\n• رسوم الطرق: 0.12–0.22 يورو/كم حسب المركبة\n\n**الصيغة:** (المسافة × 1.20) + (المنصات × 5.00)",
    suggests: [
      { label_en: "📏 Calc distance", label_fr: "📏 Calculer km", query: "distance km" },
      { label_en: "📦 Pallet specs", label_fr: "📦 Palettes", query: "pallet eur size" },
      { label_en: "⛽ Fuel cost", label_fr: "⛽ Carburant", query: "fuel consumption diesel" },
    ],
  },
  {
    keywords_en: ["delivery","delivery time","how long","transit time","delivery deadline"],
    keywords_fr: ["livraison","délai","délai de livraison","combien de temps"],
    keywords_ar: ["التوصيل","مدة التوصيل","كم يستغرق","وقت التسليم","التسليم"],
    answer_en: "⏱️ **Estimated delivery times:**\n• Within France: **1–2 business days**\n• Neighbouring EU (BE, DE, ES, IT): **2–3 days**\n• EU cross-border (PL, RO, PT): **3–5 days**\n• UK (post-Brexit + customs): **4–6 days**\n\n⚠️ Times depend on route, traffic, and customs clearance.",
    answer_fr: "⏱️ **Délais de livraison estimés :**\n• En France : **1–2 jours ouvrés**\n• UE limitrophe (BE, DE, ES, IT) : **2–3 jours**\n• UE transfrontalier (PL, RO, PT) : **3–5 jours**\n• Royaume-Uni (Brexit + douanes) : **4–6 jours**",
    answer_ar: "⏱️ **أوقات التوصيل التقديرية:**\n• داخل فرنسا: **1–2 يوم عمل**\n• دول أوروبية مجاورة: **2–3 أيام**\n• عبر أوروبا: **3–5 أيام**\n• بريطانيا (مع الجمارك): **4–6 أيام**\n\n⚠️ تعتمد الأوقات على الطريق والازدحام والتخليص الجمركي.",
    suggests: [
      { label_en: "📍 Track shipment", label_fr: "📍 Suivre envoi", query: "track shipment" },
      { label_en: "🌍 International", label_fr: "🌍 International", query: "international transport europe" },
    ],
  },
  {
    keywords_en: ["tracking","track shipment","shipment status","tracking number","where is my shipment"],
    keywords_fr: ["suivi","suivre un envoi","suivi colis","numéro de suivi","où est mon colis"],
    keywords_ar: ["تتبع الشحنة","التتبع","أين شحنتي","رقم التتبع","تتبع"],
    answer_en: "📍 **Track your shipment:**\n1. Click **Tracking** in the navigation\n2. Enter your tracking number (e.g. LT2025001)\n3. Watch the **live animated map**!\n\nDemo numbers: **LT2025001** to **LT2025005**",
    answer_fr: "📍 **Suivre votre expédition :**\n1. Cliquez sur **Suivi** dans la navigation\n2. Entrez votre numéro de suivi (ex. LT2025001)\n3. Regardez la **carte animée en direct** !\n\nNuméros de démo : **LT2025001** à **LT2025005**",
    answer_ar: "📍 **تتبع شحنتك:**\n1. اضغط **النقل** ثم قسم التتبع\n2. أدخل رقم التتبع (مثال LT2025001)\n3. شاهد **الخريطة المتحركة مباشرة**!\n\nأرقام تجريبية: **LT2025001** إلى **LT2025005**",
    suggests: [
      { label_en: "💰 Estimate cost", label_fr: "💰 Estimer coût", query: "price cost rate" },
      { label_en: "📄 CMR doc", label_fr: "📄 Document CMR", query: "cmr document" },
    ],
  },
  {
    keywords_en: ["driver","driver rules","driving hours","continuous driving","rest rules","eu regulation 561","561"],
    keywords_fr: ["chauffeur","règles chauffeur","réglementation chauffeur","conduite continue","temps de conduite","temps de repos","561"],
    keywords_ar: ["السائق","قواعد السائق","أوقات القيادة","الراحة اليومية","استراحة السائق"],
    answer_en: "🚛 **EU Driving Regulations (Reg. 561/2006):**\n\n**Daily limits:**\n• Max **4h30** continuous driving → mandatory **45 min break**\n• Max **9h/day** (10h twice per week)\n• Min **11h daily rest** (reduced to **9h max 3 times between two weekly rests**, no compensation)\n\n**Weekly:**\n• Max **56h** per week / **90h** per 2 weeks\n• Normal weekly rest **45h** (reduced ≥24h only with compensation)\n\n🚛 Use the **Driver Panel** for a full schedule!",
    answer_fr: "🚛 **Réglementation UE conduite (Rég. 561/2006) :**\n\n**Limites journalières :**\n• Max **4h30** de conduite continue → pause **45 min** obligatoire\n• Max **9h/jour** (10h 2×/semaine)\n• Repos journalier normal **11h** (réduit à **9h, 3 fois maximum entre deux repos hebdomadaires**, sans compensation)\n\n**Hebdomadaires :**\n• Max **56h**/semaine · **90h**/2 semaines\n• Repos hebdomadaire normal **45h** (réduit ≥24h seulement avec compensation)\n\n🚛 Utilisez le **Panneau Chauffeur** !",
    answer_ar: "🚛 **قواعد القيادة الأوروبية (561/2006):**\n\n• قيادة متواصلة **4 ساعات و30 دقيقة** كحد أقصى ثم استراحة **45 دقيقة** (أو 15 + 30)\n• قيادة يومية **9 ساعات** كحد أقصى (10 ساعات مرتين أسبوعياً)\n• راحة يومية عادية **11 ساعة** (مخفضة إلى **9 ساعات، 3 مرات كحد أقصى بين راحتين أسبوعيتين**، دون تعويض)\n• راحة أسبوعية عادية **45 ساعة**\n• بحد أقصى **56 ساعة** قيادة أسبوعياً و**90 ساعة** خلال أسبوعين",
    suggests: [
      { label_en: "📟 Tachograph", label_fr: "📟 Tachygraphe", query: "tachograph digital card" },
      { label_en: "❓ Quiz me!", label_fr: "❓ Testez-moi !", query: "quiz" },
    ],
  },
  {
    keywords_en: ["tachograph","tacho","digital","record","card","download","driver card"],
    keywords_fr: ["tachygraphe","chronotachygraphe","numérique","enregistrement","carte chauffeur","téléchargement"],
    keywords_ar: ["التاكوغراف","مسجل القيادة","بطاقة السائق"],
    answer_en: "📟 **Tachograph rules (EU):**\n• All trucks >3.5t: **digital tachograph** mandatory\n• Driver card download: every **28 days** max\n• Vehicle unit download: every **90 days** max\n• Data kept: **1 year** (driver) / **1 year** (company)\n• Since 2019: **Smart tachograph** (2nd gen) on new vehicles",
    answer_fr: "📟 **Règles tachygraphe (UE) :**\n• Tous camions >3,5t : **tachygraphe numérique** obligatoire\n• Téléchargement carte : tous les **28 jours** max\n• Téléchargement appareil : tous les **90 jours** max\n• Données conservées : **1 an** (chauffeur & entreprise)\n• Depuis 2019 : **tachygraphe intelligent** (2e gen) sur nouveaux véhicules",
    answer_ar: "📟 **قواعد التاكوغراف (الاتحاد الأوروبي):**\n• كل شاحنة فوق 3.5 طن: **تاكوغراف رقمي** إلزامي\n• تنزيل بطاقة السائق: كل **28 يوماً** كحد أقصى\n• تنزيل بيانات الجهاز: كل **90 يوماً** كحد أقصى\n• حفظ البيانات: **سنة واحدة**\n• منذ 2019: **تاكوغراف ذكي** في المركبات الجديدة",
    suggests: [
      { label_en: "🚛 Driver rules", label_fr: "🚛 Règles conduite", query: "driver break rest eu regulation" },
      { label_en: "🌍 International", label_fr: "🌍 International", query: "international transport" },
    ],
  },
  {
    keywords_en: ["pallet","eur pallet","epal","pallet size","pallet dimensions","pallet weight"],
    keywords_fr: ["palette","palette eur","epal","taille palette","dimensions palette","poids palette"],
    keywords_ar: ["المنصة الأوروبية","المنصات","مقاس المنصة","منصة يورو"],
    answer_en: "📦 **EUR Pallet (EPAL) specs:**\n• Size: **120 × 80 cm**\n• Max static load: **1,500 kg**\n• Max dynamic load: **1,000 kg**\n• Max stacked height: **220 cm** loaded\n• Pallet weight: ~25 kg\n\n**Other types:** UK (120×100), Half (80×60)\n\n📐 Use the **Pallet Calculator** to check truck fit!",
    answer_fr: "📦 **Spécifications palette EUR (EPAL) :**\n• Taille : **120 × 80 cm**\n• Charge statique max : **1 500 kg**\n• Charge dynamique max : **1 000 kg**\n• Hauteur max chargée : **220 cm**\n• Poids palette : ~25 kg\n\n**Autres :** UK (120×100), Demi (80×60)\n\n📐 Utilisez le **Calculateur palettes** !",
    answer_ar: "📦 **المنصة الأوروبية EUR:**\n• المقاس: **120 × 80 سم**\n• حمولة ثابتة قصوى: **1500 كغ**\n• حمولة متحركة قصوى: **1000 كغ**\n• وزن المنصة: حوالي 25 كغ\n\nالمقطورة القياسية تتسع لـ**33 منصة** على الأرضية.",
    suggests: [
      { label_en: "🚛 Truck capacity", label_fr: "🚛 Capacité camion", query: "truck capacity semi pallets" },
      { label_en: "📐 Volume/LDM", label_fr: "📐 Volume/LDM", query: "volume loading metre ldm" },
    ],
  },
  {
    keywords_en: ["truck","truck capacity","how many pallets","truck types","semi trailer capacity"],
    keywords_fr: ["camion","capacité camion","combien de palettes","types de camions"],
    keywords_ar: ["الشاحنة","سعة الشاحنة","كم منصة","أنواع الشاحنات"],
    answer_en: "🚛 **European truck capacities:**\n\n• **Van (3.5t):** 4 pallets · ~900 kg\n• **Light Truck (7.5t):** 8 pallets · ~4,500 kg\n• **Freight Truck (20t):** 16 pallets · ~12,000 kg\n• **Semi-trailer (24t):** **33 pallets** · ~24,000 kg\n\n📏 Trailer dimensions: **13.6m × 2.4m × 2.7m**",
    answer_fr: "🚛 **Capacités des camions européens :**\n\n• **Camionnette (3,5t) :** 4 palettes · ~900 kg\n• **Porteur léger (7,5t) :** 8 palettes · ~4 500 kg\n• **Camion de fret (20t) :** 16 palettes · ~12 000 kg\n• **Semi-remorque (24t) :** **33 palettes** · ~24 000 kg\n\n📏 Remorque : **13,6m × 2,4m × 2,7m**",
    answer_ar: "🚛 **سعات الشاحنات الأوروبية:**\n• **فان (3.5 طن):** 4 منصات · حوالي 900 كغ\n• **شاحنة خفيفة (7.5 طن):** 8 منصات · حوالي 4500 كغ\n• **شاحنة شحن (20 طناً):** 16 منصة · حوالي 12000 كغ\n• **نصف مقطورة:** **33 منصة** · حوالي 24000 كغ\n\n📏 أبعاد المقطورة: **13.6م × 2.4م × 2.7م**",
    suggests: [
      { label_en: "📦 Pallet specs", label_fr: "📦 Palettes", query: "pallet eur size dimension" },
      { label_en: "📐 Volume", label_fr: "📐 Volume", query: "volume m3 loading metre" },
      { label_en: "⚖️ Weight limits", label_fr: "⚖️ Limites de poids", query: "weight limit max kg ton" },
    ],
  },
  {
    keywords_en: ["volume","m3","loading metre","ldm","cubic metres"],
    keywords_fr: ["volume","m3","mètre linéaire","ldm"],
    keywords_ar: ["الحجم","المتر الطولي","حساب الحجم"],
    answer_en: "📐 **Volume & Loading Metres:**\n\n**Volume:** L × W × H (metres) = m³\n\n**Loading metres (ldm):** floor area ÷ 2.4m\n• 1 EUR pallet = **0.4 ldm**\n• Full trailer = 33 pallets = **13.2 ldm**\n• 1 m² floor = **0.417 ldm**\n\n💡 Use the **Volume Calculator** in Logistics Tools!",
    answer_fr: "📐 **Volume et mètres linéaires :**\n\n**Volume :** L × l × H (mètres) = m³\n\n**Mètres linéaires (ldm) :** surface au sol ÷ 2,4m\n• 1 palette EUR = **0,4 ldm**\n• Remorque complète = **13,2 ldm**\n• 1 m² = **0,417 ldm**\n\n💡 Utilisez le **Calculateur de volume** !",
    answer_ar: "📐 **الحجم والمتر الطولي:**\n\n**الحجم:** الطول × العرض × الارتفاع (بالمتر) = م³\n\n**المتر الطولي LDM:** مساحة الأرضية ÷ 2.4م\n• منصة أوروبية واحدة = حوالي **0.4 LDM**\n• مقطورة كاملة = حوالي **13.6 LDM**",
    suggests: [
      { label_en: "🚛 Truck capacity", label_fr: "🚛 Capacité camion", query: "truck vehicle capacity semi" },
    ],
  },
  {
    keywords_en: ["weight limit","weight limits","max weight","gross weight","axle load"],
    keywords_fr: ["limite de poids","limites de poids","poids maximum","poids total","essieu"],
    keywords_ar: ["حد الوزن","الوزن الأقصى","حدود الوزن","وزن المحور"],
    answer_en: "⚖️ **EU Weight limits:**\n• **Semi (articulated):** 40 t GVW (44t with ISO container)\n• **Rigid truck:** 18 t GVW\n• **Van:** 3.5 t GVW\n• **Max axle load:** 11.5 t\n\n⚠️ Overloading is penalized at roadside inspections!",
    answer_fr: "⚖️ **Limites de poids UE :**\n• **Semi articulé :** 40 t PTAC (44t avec conteneur ISO)\n• **Porteur rigide :** 18 t PTAC\n• **Camionnette :** 3,5 t PTAC\n• **Essieu moteur max :** 11,5 t\n\n⚠️ Surcharges sanctionnées aux contrôles routiers !",
    answer_ar: "⚖️ **حدود الوزن في الاتحاد الأوروبي:**\n• **مجموعة جرار + نصف مقطورة:** 40 طناً كحد أقصى (44 طناً في النقل المركب مع حاوية)\n• **شاحنة صلبة:** حتى 18 طناً\n• **فان:** 3.5 طن\n• **محور القيادة:** 11.5 طن كحد أقصى\n\n⚠️ الحمولة الزائدة تُعاقب عند التفتيش على الطريق!",
    suggests: [
      { label_en: "🚛 Truck types", label_fr: "🚛 Types de camions", query: "truck vehicle capacity semi" },
    ],
  },
  {
    keywords_en: ["transport modes","mode of transport","modes of transport","multimodal","intermodal","combined transport"],
    keywords_fr: ["modes de transport","type de transport","multimodal","intermodal","transport combiné","transport multimodal"],
    keywords_ar: ["وسائل النقل","أنواع النقل","النقل متعدد الوسائط"],
    answer_en: "🌍 **Transport modes in Europe:**\n\n• 🚚 **Road (FTL/LTL):** Most common, door-to-door\n• 🚢 **Sea:** Containers, long distances, low cost/kg\n• ✈️ **Air:** Fast, expensive, urgent/high-value goods\n• 🚂 **Rail:** Heavy/bulk, eco-friendly\n• 🔀 **Multimodal:** Combines road + sea/rail\n\nLazard Transport specialises in **EU road freight**.",
    answer_fr: "🌍 **Modes de transport en Europe :**\n\n• 🚚 **Route (FTL/LTL) :** Le plus courant, porte-à-porte\n• 🚢 **Mer :** Conteneurs, longues distances, faible coût/kg\n• ✈️ **Air :** Rapide, coûteux, marchandises urgentes\n• 🚂 **Rail :** Charges lourdes, écologique\n• 🔀 **Multimodal :** Route + mer/rail combinés\n\nLazard Transport se spécialise dans le **fret routier UE**.",
    answer_ar: "🌍 **وسائل النقل في أوروبا:**\n• 🚚 **الطريق:** الأكثر شيوعاً، من الباب إلى الباب\n• 🚢 **البحر:** حاويات ومسافات طويلة وتكلفة منخفضة\n• ✈️ **الجو:** سريع وغالي للبضائع العاجلة\n• 🚂 **السكك الحديدية:** أحمال ثقيلة وصديقة للبيئة\n• 🔀 **متعدد الوسائط:** يجمع الطريق مع البحر أو السكك",
    suggests: [
      { label_en: "📦 FTL vs LTL", label_fr: "📦 FTL vs LTL", query: "ftl ltl full load groupage" },
      { label_en: "🌍 International", label_fr: "🌍 International", query: "international cross border europe" },
    ],
  },
  {
    keywords_en: ["ftl","ltl","full truck load","full load","part load","groupage"],
    keywords_fr: ["ftl","ltl","chargement complet","camion complet","groupage","charge partielle"],
    keywords_ar: ["شاحنة كاملة","حمولة جزئية","الشحن المجمع"],
    answer_en: "📦 **FTL vs LTL:**\n\n**FTL (Full Truck Load):**\n• You fill the entire truck\n• Faster, more secure\n• Best for 18+ pallets\n• Direct delivery, no stops\n\n**LTL (Groupage):**\n• Share space with other shippers\n• More economical for small loads\n• Best for 1–10 pallets",
    answer_fr: "📦 **FTL vs LTL :**\n\n**FTL (Chargement complet) :**\n• Vous remplissez tout le camion\n• Plus rapide, plus sécurisé\n• Idéal pour 18+ palettes\n• Livraison directe\n\n**LTL (Groupage) :**\n• Vous partagez l'espace\n• Plus économique pour petits volumes\n• Idéal pour 1–10 palettes",
    answer_ar: "📦 **شاحنة كاملة FTL مقابل حمولة جزئية LTL:**\n\n**FTL:** الشاحنة كاملة لبضاعتك، توصيل مباشر وأسرع، مناسب لأكثر من 18 منصة.\n\n**LTL / الشحن المجمع:** تتقاسم المساحة مع شاحنين آخرين، اقتصادي من منصة إلى 10 منصات لكنه أبطأ.",
    suggests: [
      { label_en: "💰 Get quote", label_fr: "💰 Obtenir un devis", query: "price cost rate" },
    ],
  },
  {
    keywords_en: ["documents","documents required","required documents","transport documents","packing list","commercial invoice","which documents"],
    keywords_fr: ["documents","documents requis","documents de transport","facture commerciale","liste de colisage","quels documents"],
    keywords_ar: ["الوثائق","الوثائق المطلوبة","وثائق النقل","الفاتورة التجارية"],
    answer_en: "📄 **Common transport documents:**\n\n**Always needed:**\n• Commercial invoice · Packing list\n• Driver licence & CPC card\n• Vehicle registration + insurance\n\n**Cross-border (mandatory):**\n• **CMR** consignment note\n• Tachograph records\n\n**Non-EU shipments:**\n• Export customs declaration · EUR 1 certificate · EORI\n\n💡 Type **document assistant** to find exactly what you need!",
    answer_fr: "📄 **Documents de transport courants :**\n\n**Toujours nécessaires :**\n• Facture commerciale · Liste de colisage\n• Permis + carte CPC chauffeur\n• Carte grise + assurance\n\n**Transfrontalier (obligatoire) :**\n• **CMR** lettre de voiture\n• Enregistrements tachygraphe\n\n**Hors UE :**\n• DAU/SAD · Certificat EUR 1 · EORI\n\n💡 Tapez **assistant documentaire** pour un guide personnalisé !",
    answer_ar: "📄 **وثائق النقل الشائعة:**\n• فاتورة تجارية · قائمة تعبئة\n• رخصة السائق وبطاقة الكفاءة المهنية\n• وثيقة تسجيل المركبة والتأمين\n\n**عبر الحدود:** وثيقة **CMR** إلزامية وسجلات التاكوغراف.\n\n**خارج الاتحاد الأوروبي:** إقرار جمركي وشهادة EUR 1 ورقم EORI.",
    suggests: [
      { label_en: "📜 CMR details", label_fr: "📜 Détails CMR", query: "cmr consignment note waybill" },
      { label_en: "📄 Doc assistant", label_fr: "📄 Assistant docs", query: "document assistant" },
    ],
  },
  {
    keywords_en: ["cmr","consignment note","waybill","cmr form"],
    keywords_fr: ["cmr","lettre de voiture","convention cmr"],
    keywords_ar: ["بوليصة الشحن البري","وثيقة النقل البري"],
    answer_en: "📜 **CMR — International Consignment Note:**\n\nBased on the Geneva Convention (19 May 1956).\n\n**Contains:**\n• Sender & receiver details\n• Carrier information\n• Loading & delivery places\n• Goods: description, pallets, weight\n• Driver name & vehicle registration\n• 3 signature fields (sender, carrier, consignee)\n\n⚠️ Mandatory for all international road transport in 55+ countries.\n\n📋 Generate your CMR on the **Documents** page!",
    answer_fr: "📜 **CMR — Lettre de voiture internationale :**\n\nBasée sur la Convention de Genève (19 mai 1956).\n\n**Contient :**\n• Coordonnées expéditeur & destinataire\n• Informations transporteur\n• Lieux chargement & livraison\n• Marchandises : description, palettes, poids\n• Chauffeur & immatriculation\n• 3 espaces de signature\n\n⚠️ Obligatoire dans 55+ pays.\n\n📋 Générez votre CMR sur la page **Documents** !",
    answer_ar: "📜 **CMR — بوليصة الشحن البري الدولية:**\n\nاتفاقية جنيف لعام 1956. تحتوي على بيانات المرسل والمستلم والناقل ومكاني التحميل والتسليم ووصف البضاعة وعدد المنصات والوزن واسم السائق ولوحة المركبة وثلاثة أماكن للتوقيع.\n\n⚠️ إلزامية في النقل البري الدولي في أكثر من 55 دولة، ووقّع مع تحفظ إذا كانت البضاعة تالفة أو ناقصة.",
    suggests: [
      { label_en: "🛡️ Insurance", label_fr: "🛡️ Assurance", query: "insurance transport cover" },
      { label_en: "📋 Incoterms", label_fr: "📋 Incoterms", query: "incoterm" },
    ],
  },
  {
    keywords_en: ["incoterm","incoterms","incoterms 2020","trade terms"],
    keywords_fr: ["incoterm","incoterms","incoterms 2020","termes commerciaux"],
    keywords_ar: ["إنكوترمز","الإنكوترمز","شروط التجارة الدولية"],
    answer_en: "📋 **Incoterms 2020 — all 11 terms:**\n\n**Any mode of transport (7):**\n• **EXW** Ex Works · **FCA** Free Carrier\n• **CPT** Carriage Paid To · **CIP** + insurance\n• **DAP** Delivered At Place · **DPU** Delivered Unloaded · **DDP** Delivered Duty Paid\n\n**Sea & inland waterway only (4):**\n• **FAS** Free Alongside Ship · **FOB** Free On Board\n• **CFR** Cost and Freight · **CIF** + insurance\n\nEach term says who organises/pays transport, who pays insurance, who does export/import customs, and where risk passes. Always name the place, e.g. **FCA Lyon Incoterms 2020**.\n\n💡 Ask me about any single term, e.g. « what is CIP? »",
    answer_fr: "📋 **Incoterms 2020 — les 11 termes :**\n\n**Tous modes de transport (7) :**\n• **EXW** À l'usine · **FCA** Franco transporteur\n• **CPT** Port payé jusqu'à · **CIP** + assurance\n• **DAP** Rendu au lieu de destination · **DPU** Rendu déchargé · **DDP** Rendu droits acquittés\n\n**Maritime et fluvial uniquement (4) :**\n• **FAS** Franco le long du navire · **FOB** Franco à bord\n• **CFR** Coût et fret · **CIF** Coût, assurance et fret\n\nChaque terme dit qui organise et paie le transport, qui paie l'assurance, qui fait la douane export/import, et où le risque passe du vendeur à l'acheteur. Toujours préciser le lieu nommé, ex. **FCA Lyon Incoterms 2020**.\n\n💡 Demandez-moi un terme précis, ex. « c'est quoi le CIP ? »",
    answer_ar: "📋 **إنكوترمز 2020 — المصطلحات الأحد عشر:**\n\n**لجميع وسائل النقل (7):** EXW · FCA · CPT · CIP · DAP · DPU · DDP\n\n**للنقل البحري والنهري فقط (4):** FAS · FOB · CFR · CIF\n\nكل مصطلح يحدد من ينظم النقل ويدفعه، ومن يدفع التأمين، ومن يقوم بجمارك التصدير والاستيراد، وأين تنتقل المخاطر. اذكر دائماً المكان المحدد، مثل **FCA Lyon Incoterms 2020**.",
    suggests: [
      { label_en: "🏭 EXW", label_fr: "🏭 EXW", query: "exw ex works factory" },
      { label_en: "🚚 FCA", label_fr: "🚚 FCA", query: "fca free carrier" },
      { label_en: "🏠 DAP/DDP", label_fr: "🏠 DAP/DDP", query: "dap delivered at place destination" },
    ],
  },
  {
    keywords_en: ["exw","ex works","seller premises"],
    keywords_fr: ["exw","à l'usine","départ usine","locaux vendeur"],
    keywords_ar: ["التسليم في المصنع","exw"],
    answer_en: "🏭 **EXW — Ex Works:**\n\n• Seller: goods ready **at their premises only**\n• Buyer: responsible for **ALL** — loading, export customs, main freight, insurance, import customs\n• Risk transfers: **at seller's premises**\n\n⚠️ Often impractical for international trade — consider **FCA** instead.",
    answer_fr: "🏭 **EXW — À l'usine :**\n\n• Vendeur : marchandises disponibles dans **ses locaux uniquement**\n• Acheteur : responsable de **TOUT** — chargement, douane export, fret, assurance, douane import\n• Transfert de risque : **dans les locaux du vendeur**\n\n⚠️ Souvent peu pratique — préférez **FCA** pour l'international.",
    answer_ar: "🏭 **EXW — التسليم في مقر البائع:**\n• البائع: يضع البضاعة تحت تصرف المشتري في مقره فقط، دون تحميل\n• المشتري: مسؤول عن **كل شيء**: التحميل وجمارك التصدير والنقل والتأمين وجمارك الاستيراد\n• المخاطر تنتقل في مقر البائع\n\n⚠️ غالباً يسبب مشكلة في إقرار التصدير، لذا يُفضل FCA.",
    suggests: [
      { label_en: "🚚 FCA instead?", label_fr: "🚚 FCA plutôt ?", query: "fca free carrier" },
      { label_en: "📋 All Incoterms", label_fr: "📋 Tous Incoterms", query: "incoterm incoterms trade" },
    ],
  },
  {
    keywords_en: ["fca","free carrier"],
    keywords_fr: ["fca","franco transporteur"],
    keywords_ar: ["التسليم للناقل","fca"],
    answer_en: "🚚 **FCA — Free Carrier:**\n\n• Seller: delivers to **named carrier** at specified place, handles export customs\n• Buyer: pays main freight, insurance, import customs\n• Risk transfers: **when handed to carrier**\n• All transport modes\n\n✅ **Most versatile Incoterm** for EU road freight",
    answer_fr: "🚚 **FCA — Franco transporteur :**\n\n• Vendeur : livre au **transporteur désigné** au lieu convenu, gère la douane export\n• Acheteur : paie fret, assurance, douane import\n• Transfert de risque : **lors de la remise au transporteur**\n• Tous modes de transport\n\n✅ **Incoterm le plus polyvalent** pour le routier UE",
    answer_ar: "🚚 **FCA — التسليم للناقل:**\n• البائع: يسلّم إلى الناقل الذي يعينه المشتري في المكان المحدد ويقوم بجمارك التصدير\n• المشتري: يدفع النقل الرئيسي والتأمين وجمارك الاستيراد\n• المخاطر تنتقل عند التسليم للناقل\n• لجميع وسائل النقل، وهو بديل FOB للحاويات المسلّمة في المحطة.",
    suggests: [
      { label_en: "🏠 DAP", label_fr: "🏠 DAP", query: "dap delivered at place" },
      { label_en: "✅ DDP", label_fr: "✅ DDP", query: "ddp delivered duty paid" },
    ],
  },
  {
    keywords_en: ["dap","delivered at place"],
    keywords_fr: ["dap","rendu au lieu","destination","livraison domicile"],
    keywords_ar: ["التسليم في مكان الوصول","dap"],
    answer_en: "🏠 **DAP — Delivered at Place:**\n\n• Seller: handles everything including main freight to destination\n• Buyer: unloads + import customs & duties\n• Risk transfers: **when goods arrive at destination ready to unload**\n\n💡 Very common for EU B2B deliveries",
    answer_fr: "🏠 **DAP — Rendu au lieu de destination :**\n\n• Vendeur : gère tout y compris le fret jusqu'à destination\n• Acheteur : décharge + douane & droits import\n• Transfert de risque : **à l'arrivée à destination, prêt à décharger**\n\n💡 Très courant pour les livraisons B2B UE",
    answer_ar: "🏠 **DAP — التسليم في مكان الوصول:**\n• البائع: ينظم النقل ويدفعه حتى الوجهة والبضاعة جاهزة للتفريغ\n• المشتري: يفرّغ ويدفع جمارك الاستيراد ورسومها\n• المخاطر تنتقل عند الوصول قبل التفريغ",
    suggests: [
      { label_en: "✅ DDP (go further)", label_fr: "✅ DDP (aller plus loin)", query: "ddp delivered duty paid" },
      { label_en: "🚚 FCA (less)", label_fr: "🚚 FCA (moins)", query: "fca free carrier" },
    ],
  },
  {
    keywords_en: ["ddp","delivered duty paid","all inclusive","customs paid"],
    keywords_fr: ["ddp","rendu droits acquittés","tout inclus","droits payés"],
    keywords_ar: ["التسليم مع دفع الرسوم","ddp"],
    answer_en: "✅ **DDP — Delivered Duty Paid:**\n\nMaximum obligation for the seller.\n\n• Seller: pays **everything** — transport, insurance, export customs, main freight, import customs & duties/taxes\n• Buyer: simply receives the goods\n• Risk transfers: **at destination, import cleared**\n\n⚠️ Seller must have import registration in destination country",
    answer_fr: "✅ **DDP — Rendu droits acquittés :**\n\nObligation maximale pour le vendeur.\n\n• Vendeur : paie **tout** — transport, assurance, douane export, fret, douane import ET droits/taxes\n• Acheteur : reçoit simplement les marchandises\n• Transfert de risque : **à destination, dédouané**\n\n⚠️ Le vendeur doit avoir un enregistrement import dans le pays de destination",
    answer_ar: "✅ **DDP — التسليم مع دفع الرسوم:**\n\nأقصى التزام على البائع: يدفع النقل والتأمين وجمارك التصدير والاستيراد ورسومها وضرائبها، ويستلم المشتري البضاعة في الوجهة ويفرّغها.\n\n⚠️ يجب أن يستطيع البائع الاستيراد في بلد الوجهة، وإلا اختر DAP.",
    suggests: [
      { label_en: "🏠 DAP (less)", label_fr: "🏠 DAP (moins)", query: "dap delivered at place" },
      { label_en: "📋 All Incoterms", label_fr: "📋 Tous Incoterms", query: "incoterm overview" },
    ],
  },
  {
    keywords_en: ["cif","cost insurance freight","cost insurance and freight"],
    keywords_fr: ["cif","coût assurance fret","coût assurance et fret"],
    keywords_ar: ["التكلفة والتأمين والشحن","cif"],
    answer_en: "🚢 **CIF — Cost, Insurance & Freight:**\n\n**Maritime and inland waterway ONLY!**\n\n• Seller: pays freight AND minimum insurance to destination port\n• Buyer: handles destination port costs, import customs\n• Risk transfers: **when goods on board at origin port**\n\n⚠️ For road transport, use **CIP** instead",
    answer_fr: "🚢 **CIF — Coût, assurance et fret :**\n\n**Maritime et fluvial UNIQUEMENT !**\n\n• Vendeur : paie le fret ET l'assurance minimum jusqu'au port destination\n• Acheteur : frais portuaires + douane import\n• Transfert de risque : **lors du chargement sur navire**\n\n⚠️ Pour la route, utilisez **CIP**",
    answer_ar: "🚢 **CIF — التكلفة والتأمين وأجرة الشحن:**\n\n**للنقل البحري والنهري فقط!**\n• البائع: يدفع أجرة الشحن حتى ميناء الوصول وتأميناً بحرياً بالحد الأدنى لصالح المشتري\n• المشتري: رسوم ميناء الوصول وجمارك الاستيراد\n• المخاطر تنتقل على متن السفينة في ميناء الشحن\n\n⚠️ للطريق أو الجو استخدم **CIP**.",
    suggests: [
      { label_en: "⚓ FOB", label_fr: "⚓ FOB", query: "fob free on board vessel" },
      { label_en: "📋 All Incoterms", label_fr: "📋 Tous Incoterms", query: "incoterm overview" },
    ],
  },
  {
    keywords_en: ["fob","free on board"],
    keywords_fr: ["fob","franco à bord"],
    keywords_ar: ["التسليم على متن السفينة","fob"],
    answer_en: "⚓ **FOB — Free On Board:**\n\n**Maritime ONLY!**\n\n• Seller: delivers goods on board the vessel, handles export customs\n• Buyer: pays main freight, insurance, import customs\n• Risk transfers: **when goods are on board vessel**\n\n💡 Very common for sea container from Asia — use **FCA** for EU road",
    answer_fr: "⚓ **FOB — Franco à bord :**\n\n**Maritime UNIQUEMENT !**\n\n• Vendeur : livre à bord du navire, gère la douane export\n• Acheteur : fret, assurance, douane import\n• Transfert de risque : **lors du chargement à bord**\n\n💡 Très courant pour les conteneurs depuis l'Asie — utilisez **FCA** pour la route UE",
    answer_ar: "⚓ **FOB — التسليم على متن السفينة:**\n\n**للنقل البحري فقط!**\n• البائع: يحمّل البضاعة على متن السفينة في ميناء الشحن ويقوم بجمارك التصدير\n• المشتري: يدفع أجرة الشحن البحري والتأمين وجمارك الاستيراد\n• المخاطر تنتقل عندما تصبح البضاعة على متن السفينة\n\n💡 للحاويات المسلّمة في المحطة استخدم **FCA**.",
    suggests: [
      { label_en: "🚢 CIF", label_fr: "🚢 CIF", query: "cif cost insurance freight" },
      { label_en: "🚚 FCA (road)", label_fr: "🚚 FCA (route)", query: "fca free carrier" },
    ],
  },
  {
    keywords_en: ["distance","km","kilometre","how far","itinerary","road distance"],
    keywords_fr: ["distance","km","kilomètre","itinéraire","combien de km"],
    keywords_ar: ["المسافة","كم كيلومتر","حساب المسافة"],
    answer_en: "📏 **Calculate road distance:**\n1. Go to **Distance Calculator**\n2. Enter origin & destination\n3. Get real road distance + travel time!\n\n🗺️ Powered by OSRM + OpenStreetMap.\n\n**Example distances:**\n• Paris → Lyon: ~465 km\n• Paris → Berlin: ~1,050 km\n• Paris → Madrid: ~1,270 km",
    answer_fr: "📏 **Calculer la distance routière :**\n1. Allez sur **Calculateur de distance**\n2. Entrez origine & destination\n3. Obtenez la distance réelle + temps de trajet !\n\n🗺️ Propulsé par OSRM + OpenStreetMap.\n\n**Exemples :**\n• Paris → Lyon : ~465 km\n• Paris → Berlin : ~1 050 km\n• Paris → Madrid : ~1 270 km",
    answer_ar: "📏 **حساب مسافة الطريق:**\nاذهب إلى قسم **اللوجستيك** وأدوات الحساب، أدخل نقطة الانطلاق والوجهة لتحصل على المسافة الحقيقية ووقت الرحلة.\n\n**أمثلة:** باريس ← ليون حوالي 465 كم · باريس ← برلين حوالي 1050 كم · باريس ← مدريد حوالي 1270 كم",
    suggests: [
      { label_en: "💰 Then calculate cost", label_fr: "💰 Puis calculer le coût", query: "price cost rate" },
    ],
  },
  {
    keywords_en: ["services","our services","what do you offer","about lazard","lazard transport services"],
    keywords_fr: ["services","nos services","que proposez-vous","à propos de lazard"],
    keywords_ar: ["خدماتكم","الخدمات","ماذا تقدمون"],
    answer_en: "🌍 **Lazard Transport — Our services:**\n• 🚚 Road freight France & EU\n• 📦 EUR pallet transport\n• 📍 Real-time shipment tracking\n• 📐 Distance & cost calculation\n• 📋 Incoterms guidance\n• 📄 Document generation (CMR, quotes)\n• 🔧 Logistics calculators\n• 🤖 Virtual assistant (billemax)",
    answer_fr: "🌍 **Lazard Transport — Nos services :**\n• 🚚 Transport routier France & UE\n• 📦 Transport palettes EUR\n• 📍 Suivi d'expédition temps réel\n• 📐 Calcul distance & coût\n• 📋 Conseils Incoterms\n• 📄 Génération documents (CMR, devis)\n• 🔧 Calculateurs logistiques\n• 🤖 Assistant virtuel (billemax)",
    answer_ar: "🌍 **لازار للنقل — خدماتنا:**\n• 🚚 نقل بري في فرنسا وأوروبا\n• 📦 نقل المنصات الأوروبية\n• 📍 تتبع الشحنات\n• 📐 حساب المسافة والتكلفة\n• 📋 شرح إنكوترمز والوثائق\n• 🔧 أدوات لوجستية ومعجم مصطلحات\n• 🤖 مساعد افتراضي (billemax)",
    suggests: [
      { label_en: "💰 Get a quote", label_fr: "💰 Obtenir un devis", query: "price cost rate" },
      { label_en: "📞 Contact us", label_fr: "📞 Nous contacter", query: "contact phone email" },
    ],
  },
  {
    keywords_en: ["contact","phone number","email address","contact us"],
    keywords_fr: ["contact","téléphone","adresse email","nous contacter"],
    keywords_ar: ["اتصل بنا","رقم الهاتف","البريد الإلكتروني","التواصل"],
    answer_en: "📞 **Contact Lazard Transport:**\n• No commercial phone or email is published\n\n📅 Use the **Contact** page to book an appointment!",
    answer_fr: "📞 **Contacter Lazard Transport :**\n• Aucun téléphone ni e-mail commercial n’est publié\n\n📅 Utilisez la page **Contact** pour prendre rendez-vous !",
    answer_ar: "📞 **التواصل مع لازار للنقل:**\n• لا يوجد رقم هاتف أو بريد تجاري منشور\n\n📅 استخدم صفحة **اتصل بنا** لحجز موعد!",
    suggests: [
      { label_en: "💰 Request quote", label_fr: "💰 Demander devis", query: "price cost rate" },
    ],
  },
  {
    keywords_en: ["customs","customs duty","customs clearance","import tax","vat","customs tariff"],
    keywords_fr: ["douane","droits de douane","dédouanement","tva","tarif douanier"],
    keywords_ar: ["الجمارك","الرسوم الجمركية","التخليص الجمركي","ضريبة القيمة المضافة"],
    answer_en: "🛃 **EU Customs & Duties:**\n\n**Within EU:** No customs — free movement\n\n**Non-EU imports:**\n• Import duty: 0–20%+ depending on product\n• VAT at destination country rate (~20%)\n• EORI number required\n• Customs declaration (SAD/DAU) mandatory\n\n⚠️ Post-Brexit: UK ↔ EU requires full customs",
    answer_fr: "🛃 **Douanes & droits UE :**\n\n**Au sein de l'UE :** Pas de douane — libre circulation\n\n**Importations hors UE :**\n• Droits d'importation : 0–20%+ selon produit\n• TVA au taux du pays destination (~20%)\n• Numéro EORI requis\n• Déclaration douanière (DAU) obligatoire\n\n⚠️ Post-Brexit : UK ↔ UE = procédures douanières complètes",
    answer_ar: "🛃 **الجمارك والرسوم:**\n\n**داخل الاتحاد الأوروبي:** لا جمارك، حركة حرة.\n\n**الاستيراد من خارج الاتحاد:** رسوم استيراد حسب المنتج، وضريبة قيمة مضافة بنسبة بلد الوجهة، ورقم **EORI** إلزامي، وإقرار جمركي إلزامي.",
    suggests: [
      { label_en: "📋 Incoterms", label_fr: "📋 Incoterms", query: "incoterm" },
      { label_en: "🌍 International", label_fr: "🌍 International", query: "international cross border europe" },
    ],
  },
  {
    keywords_en: ["insurance","transport insurance","cargo insurance","liability","damage claim"],
    keywords_fr: ["assurance","assurance transport","responsabilité","dommage marchandise"],
    keywords_ar: ["التأمين","تأمين النقل","تأمين البضائع"],
    answer_en: "🛡️ **Transport Insurance:**\n\n• **CMR liability:** Limited to 8.33 SDR/kg (~€11/kg) — often insufficient\n• **All-risks insurance:** Covers all loss/damage causes\n• **CIF & CIP:** Seller must provide minimum insurance\n\n💡 Always take all-risks cargo insurance for valuable goods!\n\nRemember: Incoterms define **who arranges** insurance, not who pays.",
    answer_fr: "🛡️ **Assurance transport :**\n\n• **Responsabilité CMR :** Limitée à 8,33 DTS/kg (~11€/kg) — souvent insuffisante\n• **Tous risques :** Couvre toutes causes de perte/dommage\n• **CIF & CIP :** Le vendeur doit fournir l'assurance minimale\n\n💡 Souscrivez toujours une assurance tous risques pour les envois de valeur !\n\nLes Incoterms définissent **qui doit souscrire**, pas qui paie.",
    answer_ar: "🛡️ **تأمين النقل:**\n• مسؤولية الناقل في CMR محدودة بحوالي 8.33 وحدة حقوق سحب خاصة لكل كغ، وغالباً لا تكفي\n• تأمين **جميع المخاطر** يغطي أسباب الفقد والتلف\n• في CIF وCIP يجب على البائع توفير تأمين\n\n💡 أمّن دائماً على البضائع الثمينة بتأمين جميع المخاطر!",
    suggests: [
      { label_en: "📜 CMR document", label_fr: "📜 Document CMR", query: "cmr consignment note" },
    ],
  },
  {
    keywords_en: ["fuel","diesel","fuel consumption","fuel cost"],
    keywords_fr: ["carburant","diesel","gazole","consommation carburant","coût carburant"],
    keywords_ar: ["الوقود","الديزل","استهلاك الوقود","تكلفة الوقود"],
    answer_en: "⛽ **Fuel consumption:**\n• Delivery Van: ~9 L/100km\n• Light Truck (7.5t): ~18 L/100km\n• Freight Truck (20t): ~28 L/100km\n• Semi-trailer (24t): ~36 L/100km\n\n**At 1.65 €/L:**\n• Van: ~14.85 €/100km\n• Semi: ~59.40 €/100km\n\n💰 Use the **Cost Simulator** for exact route estimates!",
    answer_fr: "⛽ **Consommation carburant :**\n• Camionnette : ~9 L/100km\n• Porteur léger (7,5t) : ~18 L/100km\n• Camion de fret (20t) : ~28 L/100km\n• Semi-remorque (24t) : ~36 L/100km\n\n**À 1,65 €/L :**\n• Camionnette : ~14,85 €/100km\n• Semi : ~59,40 €/100km\n\n💰 Utilisez le **Simulateur de coût** !",
    answer_ar: "⛽ **استهلاك الوقود:**\n• فان: حوالي 9 لتر/100كم\n• شاحنة خفيفة (7.5 طن): حوالي 18 لتر/100كم\n• شاحنة شحن (20 طناً): حوالي 28 لتر/100كم\n• نصف مقطورة: حوالي 36 لتر/100كم",
    suggests: [
      { label_en: "💰 Full cost estimate", label_fr: "💰 Estimation complète", query: "price cost rate" },
    ],
  },
  {
    keywords_en: ["international","international transport","cross border","transport in europe","abroad"],
    keywords_fr: ["international","transport international","transfrontalier","transport en europe","à l'étranger"],
    keywords_ar: ["النقل الدولي","عبر الحدود","النقل في أوروبا"],
    answer_en: "🌍 **International EU road transport:**\n\n**Key requirements:**\n• CMR consignment note (mandatory)\n• Community licence for haulier\n• Driver CPC certificate\n• ECMT permit for non-EU countries\n• Cabotage: max 3 operations in 7 days after international delivery\n\n**Lazard covers:** FR, DE, BE, ES, IT, NL and more!",
    answer_fr: "🌍 **Transport routier international UE :**\n\n**Exigences clés :**\n• Lettre de voiture CMR (obligatoire)\n• Licence communautaire transporteur\n• Certificat CPC chauffeur\n• Autorisation CEMT pour pays hors UE\n• Cabotage : max 3 opérations en 7 jours\n\n**Lazard couvre :** FR, DE, BE, ES, IT, NL et plus !",
    answer_ar: "🌍 **النقل البري الدولي في أوروبا:**\n• وثيقة **CMR** إلزامية\n• رخصة نقل أوروبية للناقل\n• شهادة كفاءة مهنية للسائق\n• الكابوتاج محدود: عادة 3 عمليات كحد أقصى خلال 7 أيام بعد تسليم دولي ثم فترة توقف",
    suggests: [
      { label_en: "🛃 Customs", label_fr: "🛃 Douanes", query: "customs duty clearance vat" },
      { label_en: "📜 CMR", label_fr: "📜 CMR", query: "cmr consignment note" },
    ],
  },
  {
    keywords_en: ["eori", "economic operator", "registration number", "customs id"],
    keywords_fr: ["eori", "opérateur économique", "numéro d'enregistrement", "identifiant douane"],
    answer_en: "🆔 **EORI Number (Economic Operators Registration and Identification):**\n• Mandatory for any company importing/exporting outside the EU\n• Format: country code + unique number (e.g. FR12345678900017)\n• Free to obtain via your national customs authority\n• Required on all customs declarations (import/export)\n• Without it: shipment blocked at customs!\n\n💡 One EORI number is valid across the whole EU.",
    answer_fr: "🆔 **Numéro EORI (Economic Operators Registration and Identification) :**\n• Obligatoire pour toute entreprise important/exportant hors UE\n• Format : code pays + numéro unique (ex. FR12345678900017)\n• Gratuit, à demander auprès de la douane nationale\n• Requis sur toutes les déclarations douanières\n• Sans EORI : marchandise bloquée en douane !\n\n💡 Un seul numéro EORI est valable dans toute l'UE.",
    answer_ar: "🆔 **رقم EORI (رقم تسجيل وتعريف المشغل الاقتصادي):**\n• إلزامي لأي شركة تستورد أو تصدّر خارج الاتحاد الأوروبي\n• الصيغة: رمز الدولة + رقم فريد (مثال: FR12345678900017)\n• يُستخرج مجاناً من الجمارك الوطنية\n• مطلوب بكل الإقرارات الجمركية (استيراد/تصدير)\n• بدونه: الشحنة تتوقف بالجمارك!\n\n💡 رقم EORI واحد صالح بكل الاتحاد الأوروبي.",
    suggests: [
      { label_en: "🛃 Customs", label_fr: "🛃 Douanes", label_ar: "🛃 الجمارك", query: "customs duty clearance vat" },
      { label_en: "📦 HS Code", label_fr: "📦 Code SH", label_ar: "📦 الرمز الجمركي", query: "hs code tariff classification" },
    ],
  },
  {
    keywords_en: ["bill of lading", "bl", "maritime document", "ocean bill"],
    keywords_fr: ["connaissement", "bl", "document maritime", "bill of lading"],
    answer_en: "🚢 **Bill of Lading (B/L):**\n• Issued by the shipping line/carrier for sea freight\n• 3 roles: proof of contract, receipt of goods, title of ownership\n• Types: Original (negotiable), Seaway Bill (non-negotiable, faster release), Master B/L vs House B/L\n• Needed to release goods at destination port\n• Consignee must present original (or telex release) to collect cargo",
    answer_fr: "🚢 **Connaissement (Bill of Lading / B/L) :**\n• Émis par la compagnie maritime pour le fret maritime\n• 3 rôles : preuve du contrat, reçu de marchandise, titre de propriété\n• Types : Original (négociable), Seaway Bill (non négociable, remise rapide), Master B/L vs House B/L\n• Nécessaire pour retirer la marchandise au port de destination\n• Le destinataire doit présenter l'original (ou telex release) pour récupérer la cargaison",
    answer_ar: "🚢 **سند الشحن البحري (Bill of Lading / B/L):**\n• تصدره شركة الملاحة للشحن البحري\n• 3 وظائف: إثبات العقد، إيصال استلام البضاعة، سند ملكية\n• الأنواع: أصلي (قابل للتداول)، Seaway Bill (غير قابل للتداول، تسليم أسرع)، Master B/L وHouse B/L\n• ضروري لاستلام البضاعة بميناء الوصول\n• على المستلم تقديم الأصل (أو telex release) لاستلام الحمولة",
    suggests: [
      { label_en: "✈️ AWB", label_fr: "✈️ LTA", label_ar: "✈️ بوليصة الشحن الجوي", query: "awb air waybill" },
      { label_en: "🚢 Containers", label_fr: "🚢 Conteneurs", label_ar: "🚢 الحاويات", query: "container type 20ft 40ft" },
    ],
  },
  {
    keywords_en: ["awb", "air waybill", "air document", "airway bill"],
    keywords_fr: ["lta", "lettre de transport aérien", "document aérien", "air waybill"],
    answer_en: "✈️ **Air Waybill (AWB):**\n• Issued by the airline or freight forwarder for air freight\n• Non-negotiable (unlike a Bill of Lading) — not a title of ownership\n• 3 originals + several copies (for shipper, consignee, carrier)\n• Master AWB (airline→forwarder) vs House AWB (forwarder→shipper)\n• Contains: flight route, weight, dimensions, chargeable weight, Incoterm",
    answer_fr: "✈️ **Lettre de Transport Aérien (LTA / AWB) :**\n• Émise par la compagnie aérienne ou le transitaire pour le fret aérien\n• Non négociable (contrairement au B/L) — pas un titre de propriété\n• 3 originaux + plusieurs copies (expéditeur, destinataire, transporteur)\n• Master AWB (compagnie→transitaire) vs House AWB (transitaire→expéditeur)\n• Contient : route du vol, poids, dimensions, poids taxable, Incoterm",
    answer_ar: "✈️ **بوليصة الشحن الجوي (Air Waybill / AWB):**\n• تصدرها شركة الطيران أو وكيل الشحن للشحن الجوي\n• غير قابلة للتداول (بعكس سند الشحن البحري) — ليست سند ملكية\n• 3 نسخ أصلية + عدة نسخ (للمرسل، المستلم، الناقل)\n• Master AWB (شركة الطيران↔الوكيل) وHouse AWB (الوكيل↔المرسل)\n• تحتوي: مسار الرحلة، الوزن، الأبعاد، الوزن الخاضع للأجرة، الإنكوترمز",
    suggests: [
      { label_en: "🚢 Bill of Lading", label_fr: "🚢 Connaissement", label_ar: "🚢 سند الشحن البحري", query: "bill of lading maritime document" },
      { label_en: "🚛 Transport modes", label_fr: "🚛 Modes transport", label_ar: "🚛 وسائل النقل", query: "transport modes multimodal" },
    ],
  },
  {
    keywords_en: ["adr", "dangerous goods", "hazardous goods", "hazmat"],
    keywords_fr: ["adr", "marchandises dangereuses", "matières dangereuses", "hazmat", "explosif", "transport chimique"],
    answer_en: "☢️ **ADR — Dangerous Goods Transport (Europe):**\n• 9 hazard classes: explosives, gases, flammable liquids/solids, oxidizers, toxic, radioactive, corrosive, misc.\n• Driver needs **ADR certificate** (valid 5 years)\n• Vehicle: orange plates, placards, specific equipment (extinguisher, PPE)\n• Documents: transport document with UN number, safety data sheet\n• Quantities below certain thresholds may qualify for exemptions",
    answer_fr: "☢️ **ADR — Transport de marchandises dangereuses (Europe) :**\n• 9 classes de danger : explosifs, gaz, liquides/solides inflammables, comburants, toxiques, radioactifs, corrosifs, divers\n• Le chauffeur doit avoir le **certificat ADR** (valable 5 ans)\n• Véhicule : plaques oranges, panneaux, équipement spécifique (extincteur, EPI)\n• Documents : document de transport avec numéro ONU, fiche de données de sécurité\n• Certaines quantités limitées peuvent être exemptées",
    answer_ar: "☢️ **ADR — نقل البضائع الخطرة (أوروبا):**\n• 9 فئات خطر: متفجرات، غازات، سوائل/مواد صلبة قابلة للاشتعال، مؤكسدات، سامة، مشعة، أكالة، متنوعة\n• السائق يحتاج **شهادة ADR** (صالحة 5 سنوات)\n• المركبة: لوحات برتقالية، لافتات تحذيرية، معدات خاصة (طفاية، معدات وقاية)\n• الوثائق: مستند نقل برقم UN، وورقة بيانات السلامة\n• كميات معينة صغيرة قد تُعفى من بعض القواعد",
    suggests: [
      { label_en: "🚛 Driver rules", label_fr: "🚛 Règles chauffeur", label_ar: "🚛 قواعد السائق", query: "driver break rest eu regulation" },
      { label_en: "📄 Documents", label_fr: "📄 Documents", label_ar: "📄 الوثائق", query: "documents required" },
    ],
  },
  {
    keywords_en: ["container", "20ft", "40ft", "reefer container", "teu"],
    keywords_fr: ["conteneur", "20 pieds", "40 pieds", "conteneur frigo", "evp"],
    answer_en: "🚢 **Container Types & Sizes:**\n• **20ft (1 TEU):** 33 m³ · ~28,000 kg payload\n• **40ft (2 TEU):** 67 m³ · ~28,600 kg payload\n• **40ft High Cube:** 76 m³ (extra 30cm height)\n• **Reefer:** refrigerated, -25°C to +25°C\n• **Open Top / Flat Rack:** oversized or heavy cargo\n\n💡 TEU = Twenty-foot Equivalent Unit, the standard measure of container capacity.",
    answer_fr: "🚢 **Types et tailles de conteneurs :**\n• **20 pieds (1 EVP) :** 33 m³ · ~28 000 kg de charge\n• **40 pieds (2 EVP) :** 67 m³ · ~28 600 kg de charge\n• **40 pieds High Cube :** 76 m³ (30 cm de hauteur en plus)\n• **Reefer :** réfrigéré, -25°C à +25°C\n• **Open Top / Flat Rack :** marchandises hors gabarit ou lourdes\n\n💡 EVP = Équivalent Vingt Pieds, l'unité standard de capacité conteneur.",
    answer_ar: "🚢 **أنواع وأحجام الحاويات:**\n• **20 قدم (1 TEU):** 33 م³ · حمولة ~28,000 كغ\n• **40 قدم (2 TEU):** 67 م³ · حمولة ~28,600 كغ\n• **40 قدم High Cube:** 76 م³ (ارتفاع إضافي 30 سم)\n• **Reefer (مبردة):** من -25°م إلى +25°م\n• **Open Top / Flat Rack:** للبضائع كبيرة الحجم أو الثقيلة\n\n💡 TEU = وحدة قياس مكافئة لحاوية 20 قدم، المقياس المعياري لسعة الحاويات.",
    suggests: [
      { label_en: "🚢 Bill of Lading", label_fr: "🚢 Connaissement", label_ar: "🚢 سند الشحن", query: "bill of lading maritime document" },
      { label_en: "📐 Volume/LDM", label_fr: "📐 Volume/LDM", label_ar: "📐 الحجم", query: "volume loading metre ldm" },
    ],
  },
  {
    keywords_en: ["warehouse", "warehousing", "storage", "bonded warehouse"],
    keywords_fr: ["entrepôt", "stockage", "entreposage", "entrepôt sous douane"],
    answer_en: "🏭 **Warehousing & Storage:**\n• **Public warehouse:** shared space, pay-per-use\n• **Contract warehouse:** dedicated space, fixed contract\n• **Cross-docking:** goods transferred directly truck-to-truck, minimal storage\n• **Bonded warehouse:** customs duties suspended until goods leave\n• Key metrics: storage cost/pallet/day, pick rate, inventory turnover",
    answer_fr: "🏭 **Entreposage et stockage :**\n• **Entrepôt public :** espace partagé, paiement à l'usage\n• **Entrepôt sous contrat :** espace dédié, contrat fixe\n• **Cross-docking :** marchandise transférée directement camion à camion, stockage minimal\n• **Entrepôt sous douane :** droits de douane suspendus jusqu'à la sortie\n• Indicateurs clés : coût stockage/palette/jour, taux de préparation, rotation des stocks",
    answer_ar: "🏭 **التخزين والمستودعات:**\n• **مستودع عام:** مساحة مشتركة، دفع حسب الاستخدام\n• **مستودع بعقد:** مساحة مخصصة، عقد ثابت\n• **Cross-docking:** نقل البضاعة مباشرة من شاحنة لشاحنة بأقل تخزين ممكن\n• **مستودع جمركي:** الرسوم الجمركية معلقة لحين خروج البضاعة\n• مؤشرات مهمة: تكلفة التخزين لكل منصة/يوم، معدل التجهيز، دوران المخزون",
    suggests: [
      { label_en: "📦 Pallet specs", label_fr: "📦 Palettes", label_ar: "📦 المنصات", query: "pallet eur size dimension" },
      { label_en: "🔧 Logistics tools", label_fr: "🔧 Outils logistiques", label_ar: "🔧 أدوات لوجستية", query: "wms tms" },
    ],
  },
  {
    keywords_en: ["cold chain", "reefer", "refrigerated", "frozen", "temperature controlled", "perishable"],
    keywords_fr: ["chaîne du froid", "frigorifique", "réfrigéré", "surgelé", "température dirigée", "périssable"],
    answer_en: "❄️ **Cold Chain Transport:**\n• Temperature ranges: fresh (0–4°C), frozen (-18°C), deep frozen (-25°C)\n• Reefer trucks/containers maintain continuous temperature control\n• Mandatory temperature logging (data logger) for traceability\n• ATP Agreement: international standard for perishable goods transport\n• Any break in the cold chain risks product safety and can void insurance",
    answer_fr: "❄️ **Transport en chaîne du froid :**\n• Plages de température : frais (0–4°C), surgelé (-18°C), grand froid (-25°C)\n• Camions/conteneurs frigorifiques : contrôle continu de température\n• Enregistrement obligatoire de température (data logger) pour traçabilité\n• Accord ATP : norme internationale pour le transport de denrées périssables\n• Toute rupture de la chaîne du froid met en danger le produit et peut annuler l'assurance",
    answer_ar: "❄️ **نقل سلسلة التبريد (Cold Chain):**\n• نطاقات الحرارة: طازج (0–4°م)، مجمد (-18°م)، تجميد عميق (-25°م)\n• شاحنات/حاويات Reefer تحافظ على تبريد مستمر\n• تسجيل الحرارة إلزامي (data logger) لأغراض التتبع\n• اتفاقية ATP: المعيار الدولي لنقل البضائع القابلة للتلف\n• أي انقطاع بسلسلة التبريد يهدد سلامة المنتج وقد يُبطل التأمين",
    suggests: [
      { label_en: "🚢 Containers", label_fr: "🚢 Conteneurs", label_ar: "🚢 الحاويات", query: "container type 20ft 40ft reefer" },
      { label_en: "🛡️ Insurance", label_fr: "🛡️ Assurance", label_ar: "🛡️ التأمين", query: "insurance assurance cover liability" },
    ],
  },
  {
    keywords_en: ["last mile", "final delivery", "home delivery", "urban delivery", "b2c delivery"],
    keywords_fr: ["dernier kilomètre", "livraison finale", "livraison à domicile", "livraison urbaine", "livraison b2c"],
    answer_en: "🏠 **Last Mile Delivery:**\n• The final leg from local hub to end customer — often the **costliest part** of the supply chain (up to 50% of total cost)\n• Challenges: urban traffic, parking, failed delivery attempts, returns\n• Solutions: parcel lockers, click & collect, micro-hubs, cargo bikes, electric vans\n• KPIs: on-time delivery rate, first-attempt success rate, cost per delivery",
    answer_fr: "🏠 **Livraison du dernier kilomètre :**\n• Le tronçon final du hub local au client — souvent la **partie la plus coûteuse** de la chaîne (jusqu'à 50 % du coût total)\n• Défis : trafic urbain, stationnement, échecs de livraison, retours\n• Solutions : consignes colis, click & collect, micro-hubs, vélos cargo, camionnettes électriques\n• KPI : taux de livraison à l'heure, taux de réussite au 1er passage, coût par livraison",
    answer_ar: "🏠 **توصيل الميل الأخير (Last Mile):**\n• المرحلة الأخيرة من المركز المحلي للعميل — غالباً **الأغلى** بسلسلة التوريد (حتى 50٪ من التكلفة الكلية)\n• التحديات: ازدحام المدن، مواقف السيارات، محاولات التوصيل الفاشلة، الإرجاعات\n• الحلول: خزائن الطرود، الاستلام من المتجر (click & collect)، مراكز صغيرة، دراجات الشحن، شاحنات كهربائية\n• مؤشرات الأداء: نسبة التوصيل بالوقت، نجاح أول محاولة، تكلفة كل توصيلة",
    suggests: [
      { label_en: "⏱️ Delivery times", label_fr: "⏱️ Délais", label_ar: "⏱️ أوقات التوصيل", query: "delivery time long duration" },
      { label_en: "📍 Tracking", label_fr: "📍 Suivi", label_ar: "📍 التتبع", query: "track shipment where" },
    ],
  },
  {
    keywords_en: ["freight forwarder", "forwarder"],
    keywords_fr: ["transitaire", "commissionnaire de transport"],
    answer_en: "🤝 **Freight Forwarder Role:**\n• Acts as intermediary organizing transport on behalf of shipper (does not own vehicles/ships)\n• Handles: booking space, documentation, customs clearance, insurance, multimodal coordination\n• Two contract types: as **agent** (transparent commission) or **principal** (own contract, own liability)\n• Adds value especially for complex multimodal or international shipments",
    answer_fr: "🤝 **Rôle du transitaire :**\n• Intermédiaire qui organise le transport pour l'expéditeur (ne possède pas de véhicules/navires)\n• Gère : réservation d'espace, documentation, dédouanement, assurance, coordination multimodale\n• Deux statuts : en tant qu'**agent** (commission transparente) ou **commissionnaire** (contrat propre, responsabilité propre)\n• Apporte une vraie valeur pour les envois multimodaux ou internationaux complexes",
    answer_ar: "🤝 **دور وكيل الشحن (Freight Forwarder):**\n• وسيط ينظم عملية النقل نيابة عن الشاحن (لا يملك مركبات أو سفن)\n• يتكفل بـ: حجز المساحة، الوثائق، التخليص الجمركي، التأمين، تنسيق النقل متعدد الوسائط\n• نوعان من العقود: كـ**وكيل** (عمولة شفافة) أو كـ**أصيل** (عقد خاص به ومسؤولية خاصة به)\n• يضيف قيمة كبيرة خصوصاً بالشحنات الدولية أو متعددة الوسائط المعقدة",
    suggests: [
      { label_en: "📄 Documents", label_fr: "📄 Documents", label_ar: "📄 الوثائق", query: "document papers required invoice" },
      { label_en: "🛃 Customs", label_fr: "🛃 Douanes", label_ar: "🛃 الجمارك", query: "customs duty clearance vat" },
    ],
  },
  {
    keywords_en: ["demurrage", "detention", "late container return"],
    keywords_fr: ["surestaries", "immobilisation", "frais de stockage", "retard de retour", "frais conteneur"],
    answer_en: "⏳ **Demurrage & Detention:**\n• **Demurrage:** fee for keeping a container at the port/terminal beyond free time\n• **Detention:** fee for keeping the container outside the port beyond free time (during unloading)\n• Free time typically **3–7 days** depending on port/carrier\n• Avoid by: fast unloading, planning customs clearance in advance, returning empty containers on time\n• Can add hundreds of euros/day if delayed!",
    answer_fr: "⏳ **Surestaries (Demurrage) et immobilisation (Detention) :**\n• **Demurrage :** frais pour garder un conteneur au port/terminal au-delà du délai gratuit\n• **Detention :** frais pour garder le conteneur hors du port au-delà du délai gratuit (pendant déchargement)\n• Délai gratuit généralement **3 à 7 jours** selon port/transporteur\n• À éviter en : déchargeant vite, anticipant le dédouanement, retournant les conteneurs vides à temps\n• Peut coûter des centaines d'euros/jour en cas de retard !",
    answer_ar: "⏳ **رسوم التأخير (Demurrage) والاحتجاز (Detention):**\n• **Demurrage:** رسوم إبقاء الحاوية بالميناء/المحطة بعد انتهاء الفترة المجانية\n• **Detention:** رسوم إبقاء الحاوية خارج الميناء بعد انتهاء الفترة المجانية (أثناء التفريغ)\n• الفترة المجانية عادة **3 إلى 7 أيام** حسب الميناء/الناقل\n• لتجنبها: تفريغ سريع، تجهيز التخليص الجمركي مسبقاً، إرجاع الحاويات الفارغة بالوقت\n• قد تكلف مئات اليوروات يومياً عند التأخير!",
    suggests: [
      { label_en: "🚢 Containers", label_fr: "🚢 Conteneurs", label_ar: "🚢 الحاويات", query: "container type 20ft 40ft" },
      { label_en: "🛃 Customs", label_fr: "🛃 Douanes", label_ar: "🛃 الجمارك", query: "customs duty clearance vat" },
    ],
  },
  {
    keywords_en: ["hs code", "tariff code", "customs code", "hs classification"],
    keywords_fr: ["code sh", "code hs", "code tarifaire", "code douanier"],
    answer_en: "📦 **HS Code (Harmonized System):**\n• 6-digit international code classifying every traded product\n• EU extends it to **8 digits (CN code)** / **10 digits (TARIC)** for precise duty rates\n• Determines: customs duty rate, VAT rate, need for licenses/certificates\n• Wrong classification → fines, delays, or shipment seizure\n• Look up codes via the EU TARIC database",
    answer_fr: "📦 **Code SH (Système Harmonisé) :**\n• Code international à 6 chiffres classant chaque produit échangé\n• L'UE l'étend à **8 chiffres (code NC)** / **10 chiffres (TARIC)** pour les taux de droits précis\n• Détermine : taux de droit de douane, taux de TVA, besoin de licences/certificats\n• Mauvaise classification → amendes, retards, ou saisie de la marchandise\n• Rechercher les codes via la base TARIC de l'UE",
    answer_ar: "📦 **الرمز الجمركي HS Code (النظام المنسق):**\n• رمز دولي من 6 أرقام يصنف كل منتج يُتاجر به\n• الاتحاد الأوروبي يوسعه إلى **8 أرقام (CN)** / **10 أرقام (TARIC)** لتحديد الرسوم بدقة\n• يحدد: نسبة الرسوم الجمركية، نسبة الضريبة، الحاجة لتراخيص/شهادات\n• التصنيف الخاطئ → غرامات، تأخير، أو حجز الشحنة\n• يمكن البحث عن الرموز بقاعدة بيانات TARIC الأوروبية",
    suggests: [
      { label_en: "🛃 Customs", label_fr: "🛃 Douanes", label_ar: "🛃 الجمارك", query: "customs duty clearance vat" },
      { label_en: "🆔 EORI", label_fr: "🆔 EORI", label_ar: "🆔 رقم EORI", query: "eori economic operator registration" },
    ],
  },
  {
    keywords_en: ["packaging", "packing", "protect goods"],
    keywords_fr: ["emballage", "colisage", "protéger la marchandise"],
    answer_en: "📦 **Packaging for Transport:**\n• Must protect against shock, vibration, moisture, and stacking pressure\n• Common types: cardboard boxes, wooden crates, stretch/shrink film, ISPM 15 treated pallets (for export — heat-treated or fumigated wood)\n• Labels required: handling symbols, weight, destination, hazard class if applicable\n• Good packaging reduces damage claims and insurance costs",
    answer_fr: "📦 **Emballage pour le transport :**\n• Doit protéger contre les chocs, vibrations, humidité et pression d'empilage\n• Types courants : cartons, caisses en bois, film étirable/rétractable, palettes traitées ISPM 15 (export — bois traité thermiquement ou fumigé)\n• Étiquettes requises : pictogrammes de manutention, poids, destination, classe de danger le cas échéant\n• Un bon emballage réduit les réclamations pour dommages et les coûts d'assurance",
    answer_ar: "📦 **التعبئة والتغليف للنقل:**\n• يجب أن تحمي من الصدمات والاهتزاز والرطوبة وضغط التكديس\n• الأنواع الشائعة: كراتين، صناديق خشبية، فيلم تغليف، منصات معالجة بمعيار ISPM 15 (للتصدير — خشب معالج حرارياً أو مُدخّن)\n• الملصقات المطلوبة: رموز المناولة، الوزن، الوجهة، فئة الخطر إن وجدت\n• التغليف الجيد يقلل مطالبات التلف وتكاليف التأمين",
    suggests: [
      { label_en: "📦 Pallet specs", label_fr: "📦 Palettes", label_ar: "📦 المنصات", query: "pallet eur size dimension" },
      { label_en: "🛡️ Insurance", label_fr: "🛡️ Assurance", label_ar: "🛡️ التأمين", query: "insurance assurance cover liability" },
    ],
  },
  {
    keywords_en: ["co2", "carbon footprint", "green logistics", "emissions"],
    keywords_fr: ["co2", "empreinte carbone", "logistique verte", "émissions"],
    answer_en: "🌱 **CO₂ Emissions & Green Logistics:**\n• Road freight: ~62g CO₂/tonne-km · Sea: ~8g · Rail: ~22g · Air: ~600g+\n• EU CO2 standards push manufacturers toward lower-emission trucks\n• Strategies: modal shift (road→rail/sea), route optimization, full loads (avoid empty runs), electric/hydrogen trucks\n• Many shippers now require a **carbon footprint report** per shipment\n\n🔧 Use the **CO2 Calculator** in Logistics Tools!",
    answer_fr: "🌱 **Émissions CO₂ et logistique verte :**\n• Routier : ~62g CO₂/tonne-km · Maritime : ~8g · Ferroviaire : ~22g · Aérien : ~600g+\n• Les normes CO2 de l'UE poussent vers des camions moins polluants\n• Stratégies : report modal (route→rail/mer), optimisation des trajets, chargements complets (éviter les trajets à vide), camions électriques/hydrogène\n• De nombreux chargeurs exigent désormais un **bilan carbone** par expédition\n\n🔧 Utilisez le **Calculateur CO2** dans Outils logistiques !",
    answer_ar: "🌱 **انبعاثات CO₂ واللوجستيك الأخضر:**\n• الطريق البري: ~62غ CO₂/طن-كم · البحري: ~8غ · السكك الحديدية: ~22غ · الجوي: +600غ\n• معايير CO2 الأوروبية تدفع نحو شاحنات أقل انبعاثاً\n• الاستراتيجيات: التحول للسكك/البحر، تحسين المسارات، الحمولة الكاملة (تجنب الرحلات الفارغة)، شاحنات كهربائية/هيدروجينية\n• كثير من الشاحنين الآن يطلبون **تقرير بصمة كربونية** لكل شحنة\n\n🔧 استخدم **حاسبة CO2** بقسم الأدوات اللوجستية!",
    suggests: [
      { label_en: "🔧 Logistics tools", label_fr: "🔧 Outils logistiques", label_ar: "🔧 أدوات لوجستية", query: "wms tms" },
      { label_en: "🚛 Transport modes", label_fr: "🚛 Modes transport", label_ar: "🚛 وسائل النقل", query: "transport modes multimodal" },
    ],
  },
  {
    keywords_en: ["gps", "telematics", "geolocation", "fleet tracking"],
    keywords_fr: ["gps", "télématique", "géolocalisation", "suivi de flotte"],
    answer_en: "📡 **GPS & Fleet Telematics:**\n• Real-time vehicle geolocation for the shipper, dispatcher, and customer\n• Sensors monitor: speed, fuel level, temperature (reefer), door openings, driving behaviour\n• Benefits: better ETAs, theft prevention, proof of delivery, fuel optimization\n• Integrated with tachograph data for full compliance monitoring",
    answer_fr: "📡 **GPS et télématique de flotte :**\n• Géolocalisation en temps réel pour l'expéditeur, le dispatcher et le client\n• Capteurs surveillant : vitesse, niveau de carburant, température (frigo), ouvertures de porte, comportement de conduite\n• Avantages : meilleures ETA, prévention du vol, preuve de livraison, optimisation carburant\n• Intégré aux données du tachygraphe pour un suivi complet de conformité",
    answer_ar: "📡 **GPS وتقنيات تتبع الأسطول (Telematics):**\n• تحديد موقع المركبة لحظياً للشاحن ومسؤول التوزيع والعميل\n• المستشعرات تراقب: السرعة، مستوى الوقود، الحرارة (بالمبردة)، فتح الأبواب، سلوك القيادة\n• الفوائد: أوقات وصول أدق، منع السرقة، إثبات التسليم، تحسين استهلاك الوقود\n• يتكامل مع بيانات التاكوغراف لمراقبة كاملة للالتزام بالقوانين",
    suggests: [
      { label_en: "📍 Tracking", label_fr: "📍 Suivi", label_ar: "📍 التتبع", query: "track shipment where" },
      { label_en: "📟 Tachograph", label_fr: "📟 Tachygraphe", label_ar: "📟 التاكوغراف", query: "tachograph digital card" },
    ],
  },
  {
    keywords_en: ["good luck","wish me luck","exam tomorrow","test tomorrow"],
    keywords_fr: ["bonne chance","souhaite-moi bonne chance","examen demain","contrôle demain"],
    keywords_ar: ["بالتوفيق","ادعيلي","عندي امتحان","بكره امتحان"],
    answer_en: "🍀 Good luck! You've got this. Want a quick revision before? Ask me about Incoterms, PTAC/PTRA, BAF/CAF or type **quiz**.",
    answer_fr: "🍀 Bonne chance ! Tu vas assurer. Une petite révision avant ? Demande-moi les Incoterms, le PTAC/PTRA, le BAF/CAF ou tape **quiz**.",
    answer_ar: "🍀 بالتوفيق! انته قدها. تريد مراجعة سريعة قبلها؟ اسألني عن إنكوترمز أو PTAC/PTRA أو BAF/CAF أو اكتب **اختبار**.",
    casual: true,
  },
  {
    keywords_en: ["i am tired","i'm tired","so tired","exhausted","long day"],
    keywords_fr: ["je suis fatigué","je suis fatigue","fatigué","épuisé","longue journée"],
    keywords_ar: ["تعبان","أنا تعبان","مرهق","يوم طويل"],
    answer_en: "😴 Long day, huh? Even truck drivers must take their 45-minute break after 4h30 — so take yours too. Rest a bit, then we can continue whenever you're ready.",
    answer_fr: "😴 Longue journée ? Même les chauffeurs doivent prendre leur pause de 45 minutes après 4 h 30 — alors prends la tienne aussi. Repose-toi, on continue quand tu veux.",
    answer_ar: "😴 يوم طويل؟ حتى سائقو الشاحنات لازم ياخذون استراحة 45 دقيقة بعد 4 ساعات ونصف قيادة، فخذ استراحتك انته كمان. ارتاح شوي ونكمل وقت ما تكون جاهز.",
    casual: true,
  },
  {
    keywords_en: ["how is school","how's school","school project","lycee","lycée"],
    keywords_fr: ["comment va l'école","l'école","projet scolaire","lycée simon lazard"],
    keywords_ar: ["شلون المدرسة","المدرسة","مشروع مدرسي","الثانوية"],
    answer_en: "🎓 This whole site is a school project from Lycée Simon Lazard — transport, logistics and a bit of coding. Ask me anything from your Bac Pro lessons!",
    answer_fr: "🎓 Tout ce site est un projet scolaire du Lycée Simon Lazard : transport, logistique et un peu de code. Pose-moi tes questions de cours de Bac Pro !",
    answer_ar: "🎓 هذا الموقع كله مشروع مدرسي من ثانوية سيمون لازار: نقل ولوجستيك وشوية برمجة. اسألني أي شي من دروسك!",
    casual: true,
  },
  {
    keywords_en: ["lol","haha","mdr","very funny"],
    keywords_fr: ["mdr","ptdr","haha","trop drôle"],
    keywords_ar: ["هههه","ضحكتني","ههههه"],
    answer_en: "😂 Glad that landed! Now, back on the road — any transport question for me?",
    answer_fr: "😂 Content que ça te fasse rire ! Allez, on reprend la route : une question transport pour moi ?",
    answer_ar: "😂 حلو إنها ضحكتك! يلا نرجع للطريق، عندك سؤال عن النقل؟",
    casual: true,
  },
  {
    keywords_en: ["driver timeline","departure time","arrival time","calculate arrival","driver schedule","when will i arrive"],
    keywords_fr: ["chronologie chauffeur","heure de départ","heure d'arrivée","calculer l'arrivée","planning chauffeur","quand vais-je arriver"],
    keywords_ar: ["الجدول الزمني للسائق","وقت الانطلاق","وقت الوصول","حساب وقت الوصول"],
    answer_en: "🕐 **Driver timeline — what you need:**\n• **Departure** date & time\n• **Distance** and **average speed** → driving time = distance ÷ average speed\n• **Breaks:** 45 min after 4h30 driving (or 15 + 30)\n• **Daily driving:** max 9h (10h twice a week)\n• **Daily rest:** 11h (reduced 9h, max 3 times between two weekly rests, no compensation)\n• Loading / unloading / waiting times\n\n**Arrival = departure + driving + breaks + rest + other times.** Give me departure, distance, average speed and loading time and I will build the timeline with totals (driving, breaks, rest, arrival day/time).",
    answer_fr: "🕐 **Chronologie chauffeur — les données nécessaires :**\n• **Départ** : date et heure\n• **Distance** et **vitesse moyenne** → temps de conduite = distance ÷ vitesse moyenne\n• **Pauses** : 45 min après 4 h 30 de conduite (ou 15 + 30)\n• **Conduite journalière** : 9 h max (10 h deux fois par semaine)\n• **Repos journalier** : 11 h (réduit à 9 h, 3 fois maximum entre deux repos hebdomadaires, sans compensation)\n• Temps de chargement / déchargement / attente\n\n**Arrivée = départ + conduite + pauses + repos + autres temps.** Donne-moi départ, distance, vitesse moyenne et temps de chargement : je construis la chronologie avec les totaux (conduite, pauses, repos, date et heure d'arrivée).",
    answer_ar: "🕐 **الجدول الزمني للسائق — ما تحتاجه:**\n• **الانطلاق:** التاريخ والوقت\n• **المسافة** و**السرعة المتوسطة** ← وقت القيادة = المسافة ÷ السرعة المتوسطة\n• **الاستراحات:** 45 دقيقة بعد 4 ساعات و30 دقيقة قيادة (أو 15 + 30)\n• **القيادة اليومية:** 9 ساعات كحد أقصى (10 ساعات مرتين أسبوعياً)\n• **الراحة اليومية:** 11 ساعة (مخفضة إلى 9 ساعات، 3 مرات كحد أقصى بين راحتين أسبوعيتين، دون تعويض)\n• أوقات التحميل والتفريغ والانتظار\n\n**الوصول = الانطلاق + القيادة + الاستراحات + الراحة + الأوقات الأخرى.** أعطني الانطلاق والمسافة والسرعة المتوسطة ووقت التحميل وسأبني الجدول مع المجاميع.",
    suggests: [
      { label_en: "🚛 Driver rules", label_fr: "🚛 Règles chauffeur", label_ar: "🚛 قواعد السائق", query: "driver rules driving hours" },
      { label_en: "📏 Distance", label_fr: "📏 Distance", label_ar: "📏 المسافة", query: "distance km" },
    ],
  },
  {
    keywords_en: ["glossary","vocabulary","definitions","define"],
    keywords_fr: ["glossaire","vocabulaire","définitions","lexique"],
    keywords_ar: ["المعجم","المصطلحات","تعريفات","قاموس"],
    answer_en: "📖 **Glossary:** I know 50+ school terms — vehicle weights (CU, PV, PTAC, PTRA, MMA), road (LDM, groupage, cabotage, FTL/LTL), documents (CMR, B/L, AWB, ADR), sea & air (BAF, CAF, THC, TEU, reefer, demurrage, ETA/ETD, chargeable weight), customs (clearance, EORI, HS code), warehouse (cross-docking, picking, WMS, TMS, hub) and all 11 Incoterms 2020.\n\nJust ask « what is PTRA? » or open the glossary section on the site.",
    answer_fr: "📖 **Glossaire :** je connais plus de 50 termes de cours — masses (CU, PV, PTAC, PTRA, MMA), route (LDM, groupage, affrètement, cabotage, FTL/LTL), documents (CMR, lettre de voiture, B/L, LTA/AWB, ADR), maritime et aérien (BAF, CAF, THC, EVP/TEU, reefer, surestaries, ETA/ETD, fret taxable), douane (dédouanement, EORI, code HS), entrepôt (cross-docking, picking, WMS, TMS, hub, dernier kilomètre) et les 11 Incoterms 2020.\n\nDemande par exemple « c'est quoi le PTRA ? » ou ouvre la section glossaire du site.",
    answer_ar: "📖 **المعجم:** أعرف أكثر من 50 مصطلحاً مدرسياً: الأوزان (CU وPV وPTAC وPTRA وMMA)، والطريق (LDM والشحن المجمع والكابوتاج وFTL/LTL)، والوثائق (CMR وسند الشحن البحري وبوليصة الشحن الجوي وADR)، والبحر والجو (BAF وCAF وTHC وTEU والحاوية المبردة ورسوم التأخير وETA/ETD والوزن الخاضع للأجرة)، والجمارك (التخليص وEORI والرمز الجمركي)، والمستودع (النقل المباشر وتجهيز الطلبات وWMS وTMS ومركز التجميع والميل الأخير)، وكل مصطلحات إنكوترمز 2020 الأحد عشر.\n\nاسأل مثلاً «ما هو PTRA؟» أو افتح قسم المعجم في الموقع.",
    suggests: [
      { label_en: "⚖️ PTRA", label_fr: "⚖️ PTRA", label_ar: "⚖️ PTRA", query: "what is ptra" },
      { label_en: "📋 Incoterms", label_fr: "📋 Incoterms", label_ar: "📋 إنكوترمز", query: "incoterms 2020" },
    ],
  },
];

const DEFAULT: Record<Lang, string> = {
  en: "I can explain it step by step. Try asking about:\n• Sea passages: Suez, Panama, Malacca, Gibraltar, Hormuz\n• Land and air corridors, hubs and mode choice\n• CMR, Incoterms, ADR, customs, LDM, chargeable weight, CO₂\n\nFor a calculation, send the data and the formula from your exercise.",
  fr: "Je peux t’expliquer pas à pas. Essaie par exemple :\n• Passages maritimes : Suez, Panama, Malacca, Gibraltar, Ormuz, Bab el-Mandeb\n• Corridors terrestres et aériens, hubs et choix du mode\n• CMR, Incoterms, ADR, douane, LDM, poids taxable, temps de conduite, CO₂\n\nPour un calcul, envoie les données et la formule de ton exercice.",
  ar: "أستطيع الشرح خطوة بخطوة. جرّب أن تسأل عن:\n• الممرات البحرية: السويس، بنما، ملقا، جبل طارق، هرمز\n• الممرات البرية والجوية واختيار وسيلة النقل\n• CMR، إنكوترمز، ADR، الجمارك، LDM، الوزن الخاضع للرسوم، CO₂\n\nللحساب، أرسل البيانات والصيغة من التمرين.",
};

// ═══════════════════════════════════════════════════════════════════════════
// RESPONSE ENGINE — three sources, one token-based scoring
// 1. KB: casual talk + broad topics, FR/EN/AR
// 2. Glossary (src/lib/glossary.ts): 50+ school definitions FR/EN/AR,
//    including all 11 Incoterms 2020 — every glossary term is answerable
// 3. BAC_PRO_KB: detailed French exam knowledge (tied entries merged in
//    bacProKnowledge.ts, so no entry is orphaned)
// Matching is whole-token (src/lib/chatMatch.ts): "hi" no longer matches
// inside "shipping", "up" no longer matches inside "groupage".
// ═══════════════════════════════════════════════════════════════════════════
function kbAnswer(entry: KBEntry, lang: Lang): string {
  if (lang === "ar" && entry.answer_ar) return entry.answer_ar;
  if (lang === "fr") return entry.answer_fr;
  if (lang === "ar") return entry.answer_en; // no ar translation yet, fall back to English
  return entry.answer_en;
}

const DEFINITION_INTENT = [
  "c'est quoi", "qu'est-ce que", "qu'est ce que", "que signifie", "définition",
  "definition", "what is", "what does", "meaning of", "define",
  "ما هو", "ما هي", "ماذا يعني", "تعريف", "شو يعني", "يعني ايه",
];

interface BotReply {
  text: string;
  suggests?: SuggestItem[];
  source?: BillemaxSource;
  /** Price slot-filling state to keep for the next message, if incomplete. */
  pendingSlots?: TripSlots;
}

function getBotResponse(message: string, lang: Lang, pendingSlots?: TripSlots): BotReply {
  // Precise comparisons/lookups (CFR vs CIF, UN 1203, LDM per pallet)
  // must beat generic keyword cards.
  const precise = preciseIntent(message, lang);
  if (precise) return precise;

  // "Où est le quiz ?" / "وين الكويز؟" -> answer + navigation button.
  const nav = navigationIntent(message, lang);
  if (nav) return nav;

  // Price question with trip slots ("Sarreguemines Lyon 6 palettes prix ?")
  // or the follow-up reply filling a missing slot: pre-fill the trip
  // calculator, ask one short question when a slot is missing, and never
  // invent a price.
  const price = priceIntent(message, lang, pendingSlots);
  if (price) {
    return {
      text: price.text,
      suggests: price.suggests,
      source: price.source,
      pendingSlots: price.complete ? undefined : price.slots,
    };
  }

  // Exam-style calculation first (numbers + formula in the message).
  const computed = getBacProCalculation(message);
  if (computed) return { text: computed, source: sourceFor(message, computed) ?? undefined };

  const personality = findBillemaxPersonality(message, lang);
  const kb = bestMatch(KB, message, (entry) => [
    ...entry.keywords_en,
    ...entry.keywords_fr,
    ...(entry.keywords_ar ?? []),
  ]);
  const gloss = findGlossaryEntry(message);
  const bac = findBacProKnowledgeWithScore(message);
  const definitionIntent = matchesAny(message, DEFINITION_INTENT);

  interface Candidate { adjusted: number; priority: number; text: string; suggests?: SuggestItem[]; source?: BillemaxSource }
  const candidates: Candidate[] = [];

  if (personality) {
    candidates.push({
      adjusted: personality.score * ((gloss || bac) ? 0.4 : 1),
      priority: 4,
      text: personality.text,
      suggests: WELCOME_SUGGESTS,
    });
  }
  if (kb) {
    // Casual small talk yields to a real topic in the same message
    // ("merci ! et c'est quoi le PTAC ?" should answer the PTAC part).
    const casualPenalty = kb.item.casual && (gloss || bac) ? 0.4 : 1;
    candidates.push({
      adjusted: kb.score * casualPenalty,
      priority: 2,
      text: kbAnswer(kb.item, lang),
      suggests: kb.item.suggests,
    });
  }
  if (gloss) {
    candidates.push({
      adjusted: gloss.score + (definitionIntent ? 80 : 0) + (lang === "ar" ? 30 : 0),
      priority: 3,
      text: glossaryAnswer(gloss.entry, lang),
      source: glossarySource(gloss.entry.term[lang]),
    });
  }
  if (bac) {
    // Bac Pro answers are French exam detail: boost in French, keep as a
    // fallback (still better than nothing) in English/Arabic.
    candidates.push({
      adjusted: bac.score * (lang === "fr" ? 1.15 : 0.6),
      priority: 1,
      text: bac.answer,
    });
  }

  if (candidates.length === 0) {
    // No dead end: offer the closest topics as tappable chips.
    const fallback = fallbackSuggests(lang);
    return { text: `${DEFAULT[lang]}\n\n${fallback.text}`, suggests: fallback.suggests };
  }
  candidates.sort((a, b) => b.adjusted - a.adjusted || b.priority - a.priority);
  const best = candidates[0];
  // Merge follow-ups with real buttons for any tool named in the answer,
  // de-duplicated, so referrals are always tappable.
  const merged: SuggestItem[] = [];
  for (const item of [...(best.suggests ?? followUpSuggests(message, best.text) ?? []), ...toolReferralSuggests(best.text)]) {
    if (!merged.some((m) => m.label_fr === item.label_fr && m.path === item.path)) merged.push(item);
  }
  return {
    text: best.text,
    suggests: merged.slice(0, 4),
    // Source line where applicable: glossary answers name their term,
    // topic answers point at the matching tool/article on this site.
    // Casual small talk (personality) gets no source line.
    source: best.source ?? (best.priority === 4 ? undefined : sourceFor(message, best.text) ?? undefined),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════
function BillemaxAvatar({ className = "h-full w-full" }: { className?: string }) {
  const { lang } = useApp();
  return (
    <img
      src="/logo.png"
      alt={lang === "ar" ? "billemax — شعار Lazard Transport" : lang === "en" ? "billemax — Lazard Transport logo" : "billemax — logo Lazard Transport"}
      className={`${className} rounded-full bg-white object-contain`}
      draggable={false}
    />
  );
}

export default function Chatbot() {
  const { lang, setLang } = useApp();
  const [location, navigate] = useLocation();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [idCounter, setIdCounter] = useState(1);
  const [showActions, setShowActions] = useState(false);

  // Quiz state
  const [quizActive, setQuizActive] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState({ correct: 0, total: 0 });
  const [awaitingQuizAnswer, setAwaitingQuizAnswer] = useState(false);

  // Price slot-filling state: slots billemax already collected while it
  // asks for the missing one (cleared once complete or topic changes).
  const [pendingSlots, setPendingSlots] = useState<TripSlots | undefined>(undefined);

  // Document assistant state
  const [docActive, setDocActive] = useState(false);
  const [docStep, setDocStep] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typing]);

  // Open: show random greeting
  useEffect(() => {
    if (open && messages.length === 0) {
      const welcome = randomGreeting(lang);
      setMessages([{ role: "bot", text: welcome, id: 0, suggests: WELCOME_SUGGESTS }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Welcome message follows the site language when it is switched.
  useEffect(() => {
    setMessages(prev => prev.map(m => (m.id === 0 ? { ...m, text: randomGreeting(lang), suggests: WELCOME_SUGGESTS } : m)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Navigating anywhere unlocks the input: a quiz/doc flow never traps it.
  useEffect(() => {
    setQuizActive(false);
    setAwaitingQuizAnswer(false);
    setDocActive(false);
  }, [location]);

  const nextId = useCallback(() => {
    setIdCounter(c => c + 1);
    return idCounter;
  }, [idCounter]);

  const addMsg = useCallback((role: "bot" | "user", text: string, extra?: Partial<Message>) => {
    const id = idCounter;
    setIdCounter(c => c + 1);
    setMessages(prev => [...prev, { role, text, id, ...extra }]);
  }, [idCounter]);

  // ── Quiz flow ──────────────────────────────────────────────────────────
  const startQuiz = useCallback(() => {
    setQuizActive(true);
    setQuizIndex(0);
    setQuizScore({ correct: 0, total: 0 });
    const q = QUIZ[0];
    const intro = lang === "fr"
      ? `🎓 **Mode Quiz — Logistique !**\nJe vais vous poser ${QUIZ.length} questions. Cliquez sur la bonne réponse !\n\n`
      : lang === "ar"
      ? `🎓 **وضع الاختبار — اللوجستيك!**\nسأطرح عليك ${QUIZ.length} سؤالاً (بالإنجليزية). اضغط على الإجابة الصحيحة!\n\n`
      : `🎓 **Quiz Mode — Logistics!**\nI'll ask you ${QUIZ.length} questions. Click the correct answer!\n\n`;
    addMsg("bot", intro + (lang === "fr" ? q.q_fr : q.q_en), {
      quizOptions: { en: q.options_en, fr: q.options_fr },
    });
    setAwaitingQuizAnswer(true);
  }, [lang, addMsg]);

  const quitQuiz = useCallback(() => {
    setQuizActive(false);
    setAwaitingQuizAnswer(false);
    addMsg("bot", lang === "fr"
      ? "Quiz arrêté, chef. Le clavier est de nouveau libre — pose ta question."
      : lang === "ar"
      ? "وقفنا الاختبار يا مدير. الكيبورد حر من جديد — اسأل سؤالك."
      : "Quiz stopped, boss. The keyboard is free again — ask your question.");
  }, [lang, addMsg]);

  const handleQuizAnswer = useCallback((answerIndex: number) => {
    const q = QUIZ[quizIndex];
    const isCorrect = answerIndex === q.correct;
    const newScore = { correct: quizScore.correct + (isCorrect ? 1 : 0), total: quizScore.total + 1 };
    setQuizScore(newScore);

    const chosenLabel = lang === "fr" ? q.options_fr[answerIndex] : q.options_en[answerIndex];
    addMsg("user", chosenLabel);

    const feedback = isCorrect
      ? (lang === "fr" ? q.explain_fr : q.explain_en)
      : (lang === "fr"
        ? `❌ Pas tout à fait. La bonne réponse est **${q.options_fr[q.correct]}**.\n\n${q.explain_fr.replace("✅ Correct !", "💡")}`
        : `❌ Not quite. The correct answer is **${q.options_en[q.correct]}**.\n\n${q.explain_en.replace("✅ Correct!", "💡")}`);

    const nextIdx = quizIndex + 1;
    setAwaitingQuizAnswer(false);

    if (nextIdx >= QUIZ.length) {
      // Quiz complete
      const pct = Math.round((newScore.correct / newScore.total) * 100);
      const badge = pct >= 80 ? "🏆" : pct >= 60 ? "👍" : "📚";
      const summary = lang === "fr"
        ? `\n\n${badge} **Score final : ${newScore.correct}/${newScore.total} (${pct}%)**\n${pct >= 80 ? "Excellent ! Vous êtes un expert logistique !" : pct >= 60 ? "Bien joué ! Continuez à apprendre !" : "Bonne tentative ! Relisez les règles UE et les Incoterms."}`
        : `\n\n${badge} **Final Score: ${newScore.correct}/${newScore.total} (${pct}%)**\n${pct >= 80 ? "Excellent! You're a logistics expert!" : pct >= 60 ? "Good job! Keep learning!" : "Good try! Review EU regulations and Incoterms."}`;
      setTimeout(() => {
        addMsg("bot", feedback + summary, { isResult: true });
        setQuizActive(false);
      }, 400);
    } else {
      const nextQ = QUIZ[nextIdx];
      const nextText = lang === "fr" ? nextQ.q_fr : nextQ.q_en;
      setTimeout(() => {
        addMsg("bot", feedback + "\n\n---\n\n" + nextText, {
          quizOptions: { en: nextQ.options_en, fr: nextQ.options_fr },
        });
        setQuizIndex(nextIdx);
        setAwaitingQuizAnswer(true);
      }, 400);
    }
  }, [quizIndex, quizScore, lang, addMsg]);

  // ── Document assistant flow ──────────────────────────────────────────
  const startDocAssistant = useCallback(() => {
    setDocActive(true);
    setDocStep(0);
    const step = DOC_FLOW[0];
    addMsg("bot", lang === "fr" ? step.q_fr : lang === "ar" ? (step.q_ar ?? step.q_en) : step.q_en, { docOptions: true });
  }, [lang, addMsg]);

  const handleDocAnswer = useCallback((yes: boolean) => {
    const step = DOC_FLOW[docStep];
    const chosenLabel = yes
      ? (lang === "fr" ? step.yes_fr : lang === "ar" ? (step.yes_ar ?? step.yes_en) : step.yes_en)
      : (lang === "fr" ? step.no_fr : lang === "ar" ? (step.no_ar ?? step.no_en) : step.no_en);
    addMsg("user", chosenLabel);

    const nextStep = yes ? step.yes_next : step.no_next;
    const resultDocs = yes ? step.yes_docs : step.no_docs;

    if (nextStep === "result" || resultDocs) {
      const docs = resultDocs ?? [];
      const intro = lang === "fr"
        ? "📄 **Documents requis pour votre envoi :**\n\n"
        : lang === "ar"
        ? "📄 **الوثائق المطلوبة لشحنتك:**\n\n"
        : "📄 **Required documents for your shipment:**\n\n";
      const list = docs.map(d => `• ${d}`).join("\n");
      const outro = lang === "fr"
        ? "\n\n📋 Générez vos documents dans la section **Logistique** !"
        : lang === "ar"
        ? "\n\n📋 أنشئ وثائقك في قسم **اللوجستيك**!"
        : "\n\n📋 Generate your documents in the **Logistics** section!";
      setTimeout(() => {
        addMsg("bot", intro + list + outro, { isResult: true });
        setDocActive(false);
      }, 300);
    } else {
      const next = DOC_FLOW[nextStep as number];
      setTimeout(() => {
        addMsg("bot", lang === "fr" ? next.q_fr : lang === "ar" ? (next.q_ar ?? next.q_en) : next.q_en, { docOptions: true });
        setDocStep(nextStep as number);
      }, 300);
    }
  }, [docStep, lang, addMsg]);

  // ── Main send handler ──────────────────────────────────────────────────
  const handleSend = useCallback(async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg) return;
    setInput("");
    setShowActions(false);

    // Auto-detect language
    const detected = detectLang(msg, lang);
    if (detected !== lang) setLang(detected);
    const useLang = detected;

    addMsg("user", msg);
    setTyping(true);

    // Special triggers (whole-token matching: "latest" must not start a quiz)
    const isQuizTrigger = matchesAny(msg, ["quiz", "اختبار", "test de connaissances", "knowledge test"]);
    const isDocTrigger = matchesAny(msg, ["document assistant", "assistant documentaire", "which document", "which documents", "what documents", "quel document", "quels documents", "مساعد الوثائق"]);

    await new Promise(r => setTimeout(r, 220));
    setTyping(false);

    if (isQuizTrigger) { startQuiz(); return; }
    if (isDocTrigger) { startDocAssistant(); return; }

    // billemax is a virtual assistant: answers come from the built-in KB,
    // glossary and Bac Pro knowledge. The provider hook above stays unused.
    const reply = getBotResponse(msg, useLang, pendingSlots);
    setPendingSlots(reply.pendingSlots);
    addMsg("bot", reply.text, { suggests: reply.suggests, source: reply.source });
  }, [input, lang, setLang, addMsg, startQuiz, startDocAssistant, pendingSlots]);

  const handleQuick = useCallback((query: string, label: string, path?: string) => {
    const detected = detectLang(query, lang);
    if (detected !== lang) setLang(detected);
    setShowActions(false);
    addMsg("user", label);
    if (path) {
      setTimeout(() => {
        addMsg("bot", detected === "fr" ? `C'est parti, le chef t'emmène : **${label}**` : detected === "ar" ? `يلا، المدير يوديك: **${label}**` : `Off we go, the boss takes you: **${label}**`);
        navigate(path);
        // "Voir le calcul": close the panel so the pre-filled form is visible.
        if (path.includes("from=")) setOpen(false);
      }, 200);
      return;
    }
    const isQuiz = matchesAny(query, ["quiz"]);
    const isDoc = matchesAny(query, ["document assistant", "assistant documentaire"]);
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      if (isQuiz) { startQuiz(); return; }
      if (isDoc) { startDocAssistant(); return; }
      setPendingSlots(undefined);
      const reply = getBotResponse(query, detected);
      addMsg("bot", reply.text, { suggests: reply.suggests, source: reply.source });
    }, 220);
  }, [lang, setLang, addMsg, startQuiz, startDocAssistant, navigate]);

  // Glossary (and any other component) can ask billemax a question by
  // dispatching: window.dispatchEvent(new CustomEvent("lazard:ask-chatbot",
  //   { detail: { question: "C'est quoi le PTRA ?" } }))
  const sendRef = useRef(handleSend);
  sendRef.current = handleSend;
  useEffect(() => {
    const onAsk = (event: Event) => {
      const question = (event as CustomEvent<{ question?: unknown }>).detail?.question;
      if (typeof question !== "string" || !question.trim()) return;
      setOpen(true);
      void sendRef.current(question);
    };
    window.addEventListener("lazard:ask-chatbot", onAsk);
    return () => window.removeEventListener("lazard:ask-chatbot", onAsk);
  }, []);

  const handleNav = useCallback((action: NavAction) => {
    setShowActions(false);
    const label = lang === "ar" ? (action.label_ar ?? action.label_en) : lang === "fr" ? action.label_fr : action.label_en;
    addMsg("user", `${action.emoji} ${label}`);
    setTimeout(() => {
      const msg = lang === "fr"
        ? `Navigation vers **${label}**…`
        : lang === "ar"
        ? `الانتقال إلى **${label}**…`
        : `Navigating to **${label}**…`;
      addMsg("bot", msg);
      navigate(action.path);
    }, 250);
  }, [lang, addMsg, navigate]);

  // ── Render helpers ─────────────────────────────────────────────────────
  const renderText = (text: string) => {
    return text.split("\n").map((line, i, arr) => {
      const parts = line.split(/\*\*(.*?)\*\*/g);
      return (
        <span key={i}>
          {parts.map((p, j) =>
            j % 2 === 1 ? <strong key={j}>{p}</strong> : <span key={j}>{p}</span>
          )}
          {i < arr.length - 1 && <br />}
        </span>
      );
    });
  };

  // Current doc step (for rendering yes/no buttons)
  const currentDocStep = docActive ? DOC_FLOW[docStep] : null;

  return (
    <>
      {/* Floating button (hidden while the panel is open so it never
          covers the footer or page controls underneath) */}
      {!open && (
      <button
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4 z-50 h-12 w-12 sm:bottom-5 sm:right-5 sm:h-14 sm:w-14 rounded-full bg-[#ffffff] p-0.5 shadow-lg ring-2 ring-[#162c66] transition-transform duration-200 hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#f39c12]"
        title={lang === "ar" ? "اسأل billemax" : lang === "en" ? "Ask billemax" : "Demander à billemax"}
        aria-label={lang === "ar" ? "اسأل billemax، المساعد الافتراضي" : lang === "en" ? "Ask billemax, the virtual assistant" : "Demander à billemax, l'assistant virtuel"}
      >
        <BillemaxAvatar />
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#f39c12] rounded-full border-2 border-white animate-pulse" />
      </button>
      )}

      {/* Chat window */}
      {open && (
        <div
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4 z-50 flex max-h-[calc(100dvh-2rem)] w-[390px] max-w-[calc(100vw-2rem)] sm:bottom-6 sm:right-6 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
          style={{ height: "min(600px, calc(100dvh - 2rem))" }}
        >
          {/* Header */}
          <div className="bg-[#162c66] dark:bg-[#0f1117] px-4 py-3 flex items-center gap-3 shrink-0">
            <div className="h-10 w-10 shrink-0 rounded-full bg-[#ffffff] p-0.5 ring-2 ring-[#f39c12] sm:h-12 sm:w-12">
              <BillemaxAvatar />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-white text-sm">billemax</p>
              <p className="text-blue-200 text-[11px] leading-tight sm:text-xs">
                {lang === "ar" ? "المدير هنا · المساعد الافتراضي للازار للنقل" : lang === "en" ? "The boss here · Lazard Transport virtual assistant" : "Le chef ici · Assistant virtuel Lazard Transport"}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="w-2 h-2 bg-[#f39c12] rounded-full animate-pulse" />
              <span className="hidden text-[#f4c06a] text-xs sm:inline">{lang === "ar" ? "متصل" : lang === "en" ? "Online" : "En ligne"}</span>
            </div>
            <button onClick={() => setOpen(false)} aria-label={lang === "ar" ? "إغلاق billemax" : lang === "en" ? "Close billemax" : "Fermer billemax"} className="text-white/60 hover:text-white transition ml-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-slate-50 dark:bg-slate-900/50">
            {messages.map(msg => (
              <div key={msg.id}>
                <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "bot" && (
                    <div className="mr-2 mt-1 h-9 w-9 shrink-0 rounded-full bg-[#ffffff] ring-1 ring-[#162c66]">
                      <BillemaxAvatar />
                    </div>
                  )}
                  <div className={`max-w-[82%] px-3 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#1e3a8a] dark:bg-blue-700 text-white rounded-br-sm"
                      : "bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm shadow-sm border border-slate-100 dark:border-slate-600"
                  }`}>
                    {renderText(msg.text)}
                  </div>
                </div>

                {/* Source on this site, clickable */}
                {msg.role === "bot" && msg.source && (
                  <div className="mt-1 pl-11 text-[11px] text-slate-400 dark:text-slate-500">
                    {lang === "fr" ? "Source sur ce site : " : lang === "ar" ? "المصدر في هذا الموقع: " : "Source on this site: "}
                    <button
                      type="button"
                      onClick={() => navigate(msg.source!.path)}
                      className="font-semibold text-[#1e3a8a] underline decoration-[#f39c12] decoration-2 underline-offset-2 transition hover:text-[#162c66] dark:text-[#f4c06a] dark:hover:text-white"
                    >
                      {msg.source.label[lang]}
                    </button>
                  </div>
                )}

                {/* Quiz options */}
                {msg.role === "bot" && msg.quizOptions && awaitingQuizAnswer && msg.id === messages[messages.length - 1]?.id && (
                  <div className="mt-2 pl-11 flex flex-col gap-1.5">
                    {(lang === "fr" ? msg.quizOptions.fr : msg.quizOptions.en).map((opt, i) => (
                      <button
                        key={i}
                        onClick={() => handleQuizAnswer(i)}
                        className="text-left px-3 py-2 bg-blue-50 dark:bg-slate-700 text-[#1e3a8a] dark:text-blue-200 text-xs rounded-xl border border-blue-200 dark:border-slate-600 hover:bg-blue-100 dark:hover:bg-slate-600 transition font-medium"
                      >
                        {String.fromCharCode(65 + i)}. {opt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={quitQuiz}
                      className="mt-1 px-3 py-2 text-xs font-bold text-[#9a6206] underline decoration-[#f39c12] decoration-2 underline-offset-2 transition hover:text-[#162c66] dark:text-[#f4c06a] dark:hover:text-white"
                    >
                      ✕ {lang === "fr" ? "Quitter le quiz" : lang === "ar" ? "إنهاء الاختبار" : "Quit the quiz"}
                    </button>
                  </div>
                )}

                {/* Document assistant yes/no */}
                {msg.role === "bot" && msg.docOptions && docActive && currentDocStep && msg.id === messages[messages.length - 1]?.id && (
                  <div className="mt-2 pl-11 flex gap-2">
                    <button
                      onClick={() => handleDocAnswer(true)}
                      className="flex-1 px-3 py-2 bg-[#e6f0ff] dark:bg-[#162c66] text-[#162c66] dark:text-[#e6f0ff] text-xs rounded-xl border border-[#1e3a8a]/40 hover:bg-[#dbeafe] dark:hover:bg-[#1e3a8a] transition font-medium"
                    >
                      ✅ {lang === "fr" ? currentDocStep.yes_fr : lang === "ar" ? (currentDocStep.yes_ar ?? currentDocStep.yes_en) : currentDocStep.yes_en}
                    </button>
                    <button
                      onClick={() => handleDocAnswer(false)}
                      className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600 transition font-medium"
                    >
                      ❌ {lang === "fr" ? currentDocStep.no_fr : lang === "ar" ? (currentDocStep.no_ar ?? currentDocStep.no_en) : currentDocStep.no_en}
                    </button>
                  </div>
                )}

                {/* Smart suggestions */}
                {msg.role === "bot" && msg.suggests && msg.suggests.length > 0 && msg.id === messages[messages.length - 1]?.id && (
                  <div className="mt-1.5 pl-11 flex flex-wrap gap-1.5">
                    {msg.suggests.filter((s) => !TOPIC_CHIPS.some((c) => c.label_fr === s.label_fr.replace(/^[^\p{L}\p{N}]+/u, "").trim())).map((s, i) => {
                      const label = lang === "ar" ? (s.label_ar ?? s.label_en) : lang === "fr" ? s.label_fr : s.label_en;
                      return (
                        <button
                          key={i}
                          onClick={() => handleQuick(s.query, label, s.path)}
                          className="px-2.5 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-xs font-medium rounded-full border border-amber-200 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {typing && (
              <div className="flex justify-start">
                <div className="mr-2 mt-1 h-9 w-9 shrink-0 rounded-full bg-[#ffffff] ring-1 ring-[#162c66]">
                  <BillemaxAvatar />
                </div>
                <div className="px-3 py-2.5 bg-white dark:bg-slate-700 rounded-2xl rounded-bl-sm shadow-sm border border-slate-100 dark:border-slate-600 flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
          </div>

          {/* Quick action nav buttons (collapsible) */}
          <div className="border-t border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
            <button
              onClick={() => setShowActions(a => !a)}
              className="w-full px-4 py-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition"
            >
              <span className="flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                {lang === "fr" ? "Actions rapides" : lang === "ar" ? "إجراءات سريعة" : "Quick actions"}
              </span>
              {showActions ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>

            {showActions && (
              <div className="px-3 pb-2 grid grid-cols-4 gap-1.5">
                {NAV_ACTIONS.map((a) => {
                  const label = lang === "ar" ? (a.label_ar ?? a.label_en) : lang === "fr" ? a.label_fr : a.label_en;
                  return (
                    <button
                      key={a.path}
                      onClick={() => handleNav(a)}
                      className="flex flex-col items-center gap-0.5 px-1 py-2 rounded-xl bg-slate-50 dark:bg-slate-700 hover:bg-blue-50 dark:hover:bg-slate-600 transition text-center"
                    >
                      <span className="text-lg leading-none">{a.emoji}</span>
                      <span className="text-[9px] text-slate-600 dark:text-slate-300 font-medium leading-tight line-clamp-2">{label}</span>
                    </button>
                  );
                })}
                {/* Extra: Quiz and Doc assistant */}
                <button
                  onClick={() => handleQuick("quiz", lang === "fr" ? "❓ Quiz" : lang === "ar" ? "❓ اختبار" : "❓ Quiz")}
                  className="flex flex-col items-center gap-0.5 px-1 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition text-center"
                >
                  <span className="text-lg leading-none">🎓</span>
                  <span className="text-[9px] text-amber-700 dark:text-amber-300 font-medium leading-tight">
                    {lang === "fr" ? "Quiz" : lang === "ar" ? "اختبار" : "Quiz"}
                  </span>
                </button>
                <button
                  onClick={() => handleQuick("document assistant", lang === "fr" ? "📄 Assistant docs" : lang === "ar" ? "📄 مساعد الوثائق" : "📄 Doc assistant")}
                  className="flex flex-col items-center gap-0.5 px-1 py-2 rounded-xl bg-[#f39c12]/10 hover:bg-[#f39c12]/20 transition text-center"
                >
                  <span className="text-lg leading-none">📋</span>
                  <span className="text-[9px] text-[#9a6206] dark:text-[#f4c06a] font-medium leading-tight line-clamp-2">
                    {lang === "fr" ? "Asst. docs" : lang === "ar" ? "الوثائق" : "Doc asst."}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Persistent topic chips: one tap, instant answer or navigation */}
          <div className="shrink-0 bg-white dark:bg-slate-800 px-3 pt-2">
            <div className="flex flex-wrap gap-1.5 pb-1">
              {TOPIC_CHIPS.map((chip) => {
                const label = lang === "ar" ? chip.label_ar : lang === "fr" ? chip.label_fr : chip.label_en;
                return (
                  <button
                    key={chip.query + (chip.path ?? "")}
                    onClick={() => handleQuick(chip.query, label, chip.path)}
                    className="shrink-0 rounded-full border border-[#f39c12]/50 bg-[#f39c12]/10 px-3 py-1.5 text-xs font-semibold text-[#162c66] transition hover:bg-[#f39c12]/25 dark:text-[#f4c06a]"
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input */}
          <div className="px-3 py-2.5 border-t border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 flex gap-2 items-center shrink-0">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSend()}
              placeholder={
                quizActive
                  ? (lang === "fr" ? "Cliquez une réponse ci-dessus…" : "Click an answer above…")
                  : docActive
                  ? (lang === "fr" ? "Cliquez oui ou non ci-dessus…" : "Click yes or no above…")
                  : lang === "ar"
                  ? "اكتب سؤالك هنا…"
                  : lang === "fr"
                  ? "Posez une question logistique…"
                  : "Ask about transport, Incoterms…"
              }
              disabled={quizActive || docActive}
              className="flex-1 px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-xl bg-slate-50 dark:bg-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/30 dark:focus:ring-blue-500/40 transition disabled:opacity-50"
            />
            <button
              aria-label={lang === "ar" ? "إرسال" : lang === "en" ? "Send" : "Envoyer"}
              onClick={() => handleSend()}
              disabled={!input.trim() || quizActive || docActive}
              className="w-9 h-9 bg-[#1e3a8a] dark:bg-blue-700 hover:bg-[#24449e] dark:hover:bg-blue-600 disabled:bg-slate-200 dark:disabled:bg-slate-600 text-white rounded-xl flex items-center justify-center transition shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Footer */}
          <div className="text-center pb-2.5 pt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0 bg-white dark:bg-slate-800">
             billemax · {lang === "en" ? "virtual assistant" : lang === "fr" ? "assistant virtuel Bac Pro Transport" : "مساعد افتراضي"} · {KB.length + BAC_PRO_KB.length + GLOSSARY.length + BILLEMAX_PERSONALITY.length}{" "}{lang === "en" ? "topics & glossary terms" : lang === "fr" ? "thèmes et termes du glossaire" : "موضوع ومصطلح"}
          </div>
        </div>
      )}
    </>
  );
}


