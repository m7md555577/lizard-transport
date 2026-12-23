import { useEffect, useMemo, useState } from "react";
import { BookOpen, Layers, MessageCircle, Search } from "lucide-react";
import Flashcards from "@/components/Flashcards";
import { useApp } from "@/context/AppContext";
import type { Lang } from "@/context/AppContext";
import {
  GLOSSARY,
  GLOSSARY_CATEGORY_LABELS,
  searchGlossary,
} from "@/lib/glossary";
import type { GlossaryCategory, GlossaryEntry } from "@/lib/glossary";

// Searchable school glossary in the Lazard logo palette
// (cream #e6f0ff / paper #ffffff / blue #1e3a8a / navy #162c66 / ink #0f172a).
// The "ask billemax" button hands the question to the chatbot through a
// window CustomEvent, so this component stays decoupled from Chatbot.tsx.

const TEXT: Record<
  Lang,
  {
    title: string;
    subtitle: string;
    search: string;
    all: string;
    ask: string;
    example: string;
    formula: string;
    mistake: string;
    empty: string;
    question: (term: string) => string;
  }
> = {
  fr: {
    title: "Glossaire transport & logistique",
    subtitle: "Les mots du Bac Pro Transport, expliqués simplement. Cliquez sur un terme pour demander à billemax, l'assistant virtuel.",
    search: "Rechercher un terme (PTAC, CMR, BAF…)",
    all: "Tout",
    ask: "Demander à billemax",
    example: "Exemple",
    formula: "Formule / à retenir",
    mistake: "Erreur fréquente",
    empty: "Aucun terme trouvé. Essayez un autre mot, par exemple « palette » ou « douane ».",
    question: (term) => `C'est quoi : ${term} ?`,
  },
  en: {
    title: "Transport & logistics glossary",
    subtitle: "School transport vocabulary, explained simply. Click a term to ask billemax, the virtual assistant.",
    search: "Search a term (GVW, CMR, BAF…)",
    all: "All",
    ask: "Ask billemax",
    example: "Example",
    formula: "Formula / remember",
    mistake: "Common mistake",
    empty: "No term found. Try another word, for example “pallet” or “customs”.",
    question: (term) => `What is: ${term}?`,
  },
  ar: {
    title: "معجم النقل واللوجستيك",
    subtitle: "مصطلحات النقل المدرسية مشروحة ببساطة. اضغط على مصطلح لسؤال billemax، المساعد الافتراضي.",
    search: "ابحث عن مصطلح (PTAC، CMR، BAF…)",
    all: "الكل",
    ask: "اسأل billemax",
    example: "مثال",
    formula: "الصيغة / ما يجب تذكره",
    mistake: "خطأ شائع",
    empty: "لم يتم العثور على مصطلح. جرّب كلمة أخرى مثل «منصة» أو «جمارك».",
    question: (term) => `ما هو: ${term}؟`,
  },
};

function askChatbot(question: string) {
  window.dispatchEvent(
    new CustomEvent("lazard:ask-chatbot", { detail: { question } }),
  );
}

function GlossaryCard({ entry, lang }: { entry: GlossaryEntry; lang: Lang }) {
  const t = TEXT[lang];
  return (
    <article id={`terme-${entry.id}`} className="flex scroll-mt-28 flex-col rounded-2xl border border-[#e2e8f0] bg-[#ffffff] p-4 shadow-sm dark:border-[#334155] dark:bg-[#1e293b]">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="text-base font-bold text-[#24449e] dark:text-[#e6f0ff]">
          {entry.term[lang]}
        </h3>
        <span className="shrink-0 rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[10px] font-semibold text-[#0f172a] dark:bg-[#1e3a8a] dark:text-white">
          {GLOSSARY_CATEGORY_LABELS[entry.category][lang]}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-[#0f172a] dark:text-[#f8fafc]">
        {entry.definition[lang]}
      </p>
      {entry.formula && (
        <p className="mt-2 rounded-lg bg-[#ffffff] px-2.5 py-1.5 text-xs font-medium text-[#24449e] dark:bg-[#0f1117] dark:text-[#e6f0ff]">
          <span className="font-bold">{t.formula} : </span>
          {entry.formula}
        </p>
      )}
      {entry.example && (
        <p className="mt-2 text-xs leading-relaxed text-[#64748b] dark:text-[#cbd5e1]">
          <span className="font-bold">{t.example} : </span>
          {entry.example[lang]}
        </p>
      )}
      {entry.mistake && (
        <p className="mt-2 border-s-2 border-[#f39c12] ps-2 text-xs leading-relaxed text-[#64748b] dark:text-[#cbd5e1]">
          <span className="font-bold text-[#9a6206] dark:text-[#f4c06a]">⚠ {t.mistake} : </span>
          {entry.mistake[lang]}
        </p>
      )}
      <button
        type="button"
        onClick={() => askChatbot(t.question(entry.term[lang]))}
        className="mt-auto inline-flex items-center gap-1.5 self-start pt-3 text-xs font-bold text-[#1e3a8a] transition hover:text-[#162c66] dark:text-[#e6f0ff] dark:hover:text-[#f4c06a]"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {t.ask}
      </button>
    </article>
  );
}

export default function Glossary() {
  const { lang } = useApp();
  const t = TEXT[lang];
  // Deep link from site search: ?terme=<id> pre-filters to that term.
  const [query, setQuery] = useState(() => {
    const id = new URLSearchParams(window.location.search).get("terme");
    return GLOSSARY.find(g => g.id === id)?.term.fr ?? "";
  });
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash.startsWith("terme-")) return;
    const timers = [100, 500, 1000].map(ms => window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  const [category, setCategory] = useState<GlossaryCategory | "all">("all");
  const [mode, setMode] = useState<"definitions" | "flashcards">("definitions");

  const categories = useMemo(
    () => Array.from(new Set(GLOSSARY.map((entry) => entry.category))),
    [],
  );
  const results = useMemo(
    () =>
      searchGlossary(query, lang).filter(
        (entry) => category === "all" || entry.category === category,
      ),
    [query, lang, category],
  );

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="mb-6 rounded-3xl bg-[#1e3a8a] px-5 py-6 text-white shadow-md dark:bg-[#24449e]">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold">
          <BookOpen className="h-6 w-6 text-[#e6f0ff]" />
          {t.title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[#e6f0ff]">{t.subtitle}</p>
        {mode === "definitions" && (<label className="relative mt-4 block max-w-xl">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            className="w-full rounded-xl border border-[#e2e8f0] bg-[#ffffff] py-2.5 pe-3 ps-9 text-sm text-[#0f172a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#162c66]/60 dark:border-[#334155] dark:bg-[#0f1117] dark:text-[#f8fafc] dark:placeholder:text-[#94a3b8] dark:focus:ring-[#f39c12]/60"
          />
        </label>)}
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label={lang === "ar" ? "وضع المعجم" : lang === "en" ? "Glossary mode" : "Mode du glossaire"}>
        <button type="button" role="tab" aria-selected={mode === "definitions"} onClick={() => setMode("definitions")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition ${mode === "definitions" ? "bg-[#1e3a8a] text-white dark:bg-[#2f54b8]" : "bg-[#e6f0ff] text-[#0f172a] hover:bg-[#1e3a8a] hover:text-white dark:bg-[#334155] dark:text-[#f8fafc]"}`}>
          <BookOpen className="h-4 w-4" />{lang === "ar" ? "التعريفات" : lang === "en" ? "Definitions" : "Définitions"} ({GLOSSARY.length})
        </button>
        <button type="button" role="tab" aria-selected={mode === "flashcards"} onClick={() => setMode("flashcards")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition ${mode === "flashcards" ? "bg-[#1e3a8a] text-white dark:bg-[#2f54b8]" : "bg-[#e6f0ff] text-[#0f172a] hover:bg-[#1e3a8a] hover:text-white dark:bg-[#334155] dark:text-[#f8fafc]"}`}>
          <Layers className="h-4 w-4" />Flashcards ({GLOSSARY.length})
        </button>
      </div>

      {mode === "flashcards" ? <Flashcards /> : (<>
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
            category === "all"
              ? "bg-[#162c66] text-white"
              : "bg-[#e6f0ff] text-[#0f172a] hover:bg-[#1e3a8a] hover:text-white dark:bg-[#334155] dark:text-[#f8fafc]"
          }`}
        >
          {t.all} ({GLOSSARY.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
              category === cat
                ? "bg-[#162c66] text-white"
                : "bg-[#e6f0ff] text-[#0f172a] hover:bg-[#1e3a8a] hover:text-white dark:bg-[#334155] dark:text-[#f8fafc]"
            }`}
          >
            {GLOSSARY_CATEGORY_LABELS[cat][lang]}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <p className="rounded-2xl border border-[#e2e8f0] bg-[#ffffff] p-5 text-sm text-[#64748b] dark:border-[#334155] dark:bg-[#1e293b] dark:text-[#cbd5e1]">
          {t.empty}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((entry) => (
            <GlossaryCard key={entry.id} entry={entry} lang={lang} />
          ))}
        </div>
      )}
      </>)}
    </section>
  );
}
