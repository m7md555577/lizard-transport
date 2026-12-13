import { useMemo, useState } from "react";
import { BookOpen, MessageCircle, Search } from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { Lang } from "@/context/AppContext";
import {
  GLOSSARY,
  GLOSSARY_CATEGORY_LABELS,
  searchGlossary,
} from "@/lib/glossary";
import type { GlossaryCategory, GlossaryEntry } from "@/lib/glossary";

// Searchable school glossary in the Lazard logo palette
// (cream #f0e7d3 / paper #faf6ec / blue #2e6f6a / navy #1f4d4a / ink #26211c).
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
    <article className="flex flex-col rounded-2xl border border-[#ddd0b8] bg-[#fffdf7] p-4 shadow-sm dark:border-[#4a4038] dark:bg-[#292420]">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="text-base font-bold text-[#255954] dark:text-[#f0e7d3]">
          {entry.term[lang]}
        </h3>
        <span className="shrink-0 rounded-full bg-[#f0e7d3] px-2 py-0.5 text-[10px] font-semibold text-[#26211c] dark:bg-[#2e6f6a] dark:text-white">
          {GLOSSARY_CATEGORY_LABELS[entry.category][lang]}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-[#26211c] dark:text-[#f5efe3]">
        {entry.definition[lang]}
      </p>
      {entry.formula && (
        <p className="mt-2 rounded-lg bg-[#faf6ec] px-2.5 py-1.5 text-xs font-medium text-[#255954] dark:bg-[#221e1a] dark:text-[#f0e7d3]">
          <span className="font-bold">{t.formula} : </span>
          {entry.formula}
        </p>
      )}
      {entry.example && (
        <p className="mt-2 text-xs leading-relaxed text-[#776a5c] dark:text-[#d6c9b4]">
          <span className="font-bold">{t.example} : </span>
          {entry.example[lang]}
        </p>
      )}
      {entry.mistake && (
        <p className="mt-2 border-s-2 border-[#1f4d4a] ps-2 text-xs leading-relaxed text-[#776a5c] dark:text-[#d6c9b4]">
          <span className="font-bold text-[#1f4d4a]">{t.mistake} : </span>
          {entry.mistake[lang]}
        </p>
      )}
      <button
        type="button"
        onClick={() => askChatbot(t.question(entry.term[lang]))}
        className="mt-auto inline-flex items-center gap-1.5 self-start pt-3 text-xs font-bold text-[#2e6f6a] transition hover:text-[#1f4d4a] dark:text-[#f0e7d3] dark:hover:text-[#e0a37e]"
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
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<GlossaryCategory | "all">("all");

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
      <div className="mb-6 rounded-3xl bg-[#2e6f6a] px-5 py-6 text-white shadow-md dark:bg-[#255954]">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold">
          <BookOpen className="h-6 w-6 text-[#f0e7d3]" />
          {t.title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[#f0e7d3]">{t.subtitle}</p>
        <label className="relative mt-4 block max-w-xl">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -transtone-y-1/2 text-[#776a5c]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            className="w-full rounded-xl border border-[#ddd0b8] bg-[#fffdf7] py-2.5 pe-3 ps-9 text-sm text-[#26211c] placeholder:text-[#776a5c] focus:outline-none focus:ring-2 focus:ring-[#1f4d4a]/60"
          />
        </label>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
            category === "all"
              ? "bg-[#1f4d4a] text-white"
              : "bg-[#f0e7d3] text-[#26211c] hover:bg-[#2e6f6a] hover:text-white dark:bg-[#38302a] dark:text-[#f5efe3]"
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
                ? "bg-[#1f4d4a] text-white"
                : "bg-[#f0e7d3] text-[#26211c] hover:bg-[#2e6f6a] hover:text-white dark:bg-[#38302a] dark:text-[#f5efe3]"
            }`}
          >
            {GLOSSARY_CATEGORY_LABELS[cat][lang]}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <p className="rounded-2xl border border-[#ddd0b8] bg-[#fffdf7] p-5 text-sm text-[#776a5c] dark:border-[#4a4038] dark:bg-[#292420] dark:text-[#d6c9b4]">
          {t.empty}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((entry) => (
            <GlossaryCard key={entry.id} entry={entry} lang={lang} />
          ))}
        </div>
      )}
    </section>
  );
}
