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
// (cream #f3e3bd / paper #fbf4df / blue #2456a6 / coral #ff5964 / ink #201a17).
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
    <article className="flex flex-col rounded-2xl border border-[#e3d2ae] bg-[#fffaf0] p-4 shadow-sm dark:border-[#4a3f35] dark:bg-[#2b2521]">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="text-base font-bold text-[#1d478c] dark:text-[#f3e3bd]">
          {entry.term[lang]}
        </h3>
        <span className="shrink-0 rounded-full bg-[#f3e3bd] px-2 py-0.5 text-[10px] font-semibold text-[#201a17] dark:bg-[#2456a6] dark:text-white">
          {GLOSSARY_CATEGORY_LABELS[entry.category][lang]}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-[#201a17] dark:text-[#f7ecd2]">
        {entry.definition[lang]}
      </p>
      {entry.formula && (
        <p className="mt-2 rounded-lg bg-[#fbf4df] px-2.5 py-1.5 text-xs font-medium text-[#1d478c] dark:bg-[#211d1a] dark:text-[#f3e3bd]">
          <span className="font-bold">{t.formula} : </span>
          {entry.formula}
        </p>
      )}
      {entry.example && (
        <p className="mt-2 text-xs leading-relaxed text-[#75685d] dark:text-[#d8c9ae]">
          <span className="font-bold">{t.example} : </span>
          {entry.example[lang]}
        </p>
      )}
      {entry.mistake && (
        <p className="mt-2 border-s-2 border-[#ff5964] ps-2 text-xs leading-relaxed text-[#75685d] dark:text-[#d8c9ae]">
          <span className="font-bold text-[#ff5964]">{t.mistake} : </span>
          {entry.mistake[lang]}
        </p>
      )}
      <button
        type="button"
        onClick={() => askChatbot(t.question(entry.term[lang]))}
        className="mt-auto inline-flex items-center gap-1.5 self-start pt-3 text-xs font-bold text-[#2456a6] transition hover:text-[#ff5964] dark:text-[#f3e3bd] dark:hover:text-[#ff5964]"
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
      <div className="mb-6 rounded-3xl bg-[#2456a6] px-5 py-6 text-white shadow-md dark:bg-[#1d478c]">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold">
          <BookOpen className="h-6 w-6 text-[#f3e3bd]" />
          {t.title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[#f3e3bd]">{t.subtitle}</p>
        <label className="relative mt-4 block max-w-xl">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#75685d]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            className="w-full rounded-xl border border-[#e3d2ae] bg-[#fffaf0] py-2.5 pe-3 ps-9 text-sm text-[#201a17] placeholder:text-[#75685d] focus:outline-none focus:ring-2 focus:ring-[#ff5964]/60"
          />
        </label>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
            category === "all"
              ? "bg-[#ff5964] text-white"
              : "bg-[#f3e3bd] text-[#201a17] hover:bg-[#2456a6] hover:text-white dark:bg-[#3a312b] dark:text-[#f7ecd2]"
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
                ? "bg-[#ff5964] text-white"
                : "bg-[#f3e3bd] text-[#201a17] hover:bg-[#2456a6] hover:text-white dark:bg-[#3a312b] dark:text-[#f7ecd2]"
            }`}
          >
            {GLOSSARY_CATEGORY_LABELS[cat][lang]}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <p className="rounded-2xl border border-[#e3d2ae] bg-[#fffaf0] p-5 text-sm text-[#75685d] dark:border-[#4a3f35] dark:bg-[#2b2521] dark:text-[#d8c9ae]">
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
