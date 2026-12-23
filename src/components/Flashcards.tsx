import { useEffect, useMemo, useState } from "react";
import { Check, Layers, RotateCcw, Shuffle, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { GLOSSARY_CATEGORY_LABELS, type GlossaryCategory } from "@/lib/glossary";
import {
  FLASHCARD_KEY, flashcardCounts, flashcardsFor, parseFlashcardProgress,
  shuffle, type CardStatus, type FlashcardProgress,
} from "@/lib/study";

// Flashcards from the 75 glossary definitions (item 22): flip term <->
// definition, mark Je sais / À revoir, progress saved in this browser.
export default function Flashcards() {
  const { lang } = useApp();
  const L = (fr: string, en: string, ar: string) => (lang === "ar" ? ar : lang === "en" ? en : fr);
  const [category, setCategory] = useState<GlossaryCategory | "all">("all");
  const [order, setOrder] = useState<string[]>(() => flashcardsFor("all").map(e => e.id));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [progress, setProgress] = useState<FlashcardProgress>(() => {
    try { return parseFlashcardProgress(localStorage.getItem(FLASHCARD_KEY)); } catch { return {}; }
  });

  useEffect(() => {
    try { localStorage.setItem(FLASHCARD_KEY, JSON.stringify(progress)); } catch { /* storage unavailable */ }
  }, [progress]);

  const pool = useMemo(() => flashcardsFor(category), [category]);
  const deck = useMemo(() => {
    const byId = new Map(pool.map(e => [e.id, e]));
    const ordered = order.map(id => byId.get(id)).filter(Boolean) as typeof pool;
    return ordered.length === pool.length ? ordered : pool;
  }, [pool, order]);
  const card = deck[Math.min(index, Math.max(0, deck.length - 1))];
  const counts = flashcardCounts(progress, pool);
  const categories = useMemo(
    () => Array.from(new Set(flashcardsFor("all").map(e => e.category))), []);

  const chooseCategory = (cat: GlossaryCategory | "all") => {
    setCategory(cat);
    setOrder(flashcardsFor(cat).map(e => e.id));
    setIndex(0); setFlipped(false);
  };
  const doShuffle = () => { setOrder(shuffle(pool).map(e => e.id)); setIndex(0); setFlipped(false); };
  const mark = (status: CardStatus) => {
    if (!card) return;
    setProgress(p => ({ ...p, [card.id]: status }));
    setFlipped(false);
    setIndex(i => (i + 1 >= deck.length ? 0 : i + 1));
  };
  const reviewOnly = () => {
    const ids = pool.filter(e => progress[e.id] === "review").map(e => e.id);
    if (!ids.length) return;
    setOrder(ids); setIndex(0); setFlipped(false);
  };

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-bold transition ${active
      ? "bg-[#162c66] text-white"
      : "bg-[#e6f0ff] text-[#0f172a] hover:bg-[#1e3a8a] hover:text-white dark:bg-[#334155] dark:text-[#f8fafc]"}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => chooseCategory("all")} className={chip(category === "all")}>
          {L("Tout", "All", "الكل")} ({flashcardsFor("all").length})
        </button>
        {categories.map(cat => (
          <button key={cat} type="button" onClick={() => chooseCategory(cat)} className={chip(category === cat)}>
            {GLOSSARY_CATEGORY_LABELS[cat][lang]}
          </button>
        ))}
        <button type="button" onClick={doShuffle}
          className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-[#f39c12] px-3 py-1.5 text-xs font-bold text-[#0f172a] transition hover:bg-[#f4c06a]">
          <Shuffle className="h-3.5 w-3.5" />{L("Mélanger", "Shuffle", "خلط")}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-[#162c66] dark:text-[#e6f0ff]" role="status">
        <span>✓ {L("Je sais", "I know", "أعرف")} : {counts.known} / {counts.total}</span>
        <span className="text-[#9a3412] dark:text-[#fdba74]">✕ {L("À revoir", "To review", "للمراجعة")} : {counts.review}</span>
        <span className="text-[#64748b] dark:text-[#cbd5e1]">{L("Pas encore vues", "Not seen yet", "لم تُرَ بعد")} : {counts.unseen}</span>
        {counts.review > 0 && (
          <button type="button" onClick={reviewOnly}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1e3a8a] px-3 py-1.5 text-xs font-bold text-white">
            <RotateCcw className="h-3.5 w-3.5" />{L("Revoir seulement mes cartes ✕", "Review only my ✕ cards", "مراجعة بطاقات ✕ فقط")}
          </button>
        )}
      </div>
      <div className="mb-5 h-3 overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#334155]" aria-label={L("Progression", "Progress", "التقدم")}>
        <div className="h-full bg-[#f39c12] transition-all" style={{ width: `${counts.total ? (counts.known / counts.total) * 100 : 0}%` }} />
      </div>

      {card ? (
        <>
          <p className="mb-2 text-center text-sm font-bold text-[#64748b] dark:text-[#cbd5e1]">
            {L("Carte", "Card", "بطاقة")} {Math.min(index + 1, deck.length)} / {deck.length}
            {" · "}{GLOSSARY_CATEGORY_LABELS[card.category][lang]}
            {progress[card.id] === "known" && <span className="ms-2 rounded-full bg-[#1e3a8a] px-2 py-0.5 text-xs text-white">✓ {L("Je sais", "I know", "أعرف")}</span>}
            {progress[card.id] === "review" && <span className="ms-2 rounded-full bg-[#9a3412] px-2 py-0.5 text-xs text-white">✕ {L("À revoir", "To review", "للمراجعة")}</span>}
          </p>
          <button type="button" onClick={() => setFlipped(f => !f)} aria-pressed={flipped}
            aria-label={flipped ? L("Voir le terme", "See the term", "عرض المصطلح") : L("Voir la définition", "See the definition", "عرض التعريف")}
            className="mx-auto flex min-h-56 w-full max-w-2xl flex-col items-center justify-center gap-3 rounded-3xl border-2 border-[#1e3a8a] bg-[#ffffff] p-6 text-center shadow-sm transition hover:bg-[#e6f0ff]/60 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#f39c12]/60 dark:border-[#f39c12]/60 dark:bg-[#1e293b] dark:hover:bg-[#162c66]/60">
            <Layers className="h-6 w-6 text-[#f39c12]" />
            {!flipped ? (
              <>
                <span className="text-3xl font-black text-[#162c66] dark:text-[#e6f0ff]">{card.term[lang]}</span>
                <span className="text-sm font-semibold text-[#64748b] dark:text-[#cbd5e1]">{L("Clique pour retourner la carte", "Click to flip the card", "اضغط لقلب البطاقة")}</span>
              </>
            ) : (
              <>
                <span className="text-lg font-bold leading-relaxed text-[#0f172a] dark:text-[#f8fafc]">{card.definition[lang]}</span>
                {card.formula && <span className="rounded-lg bg-[#e6f0ff] px-3 py-1.5 text-sm font-bold text-[#24449e] dark:bg-[#0f1117] dark:text-[#e6f0ff]">{card.formula}</span>}
                {card.example && <span className="text-sm text-[#64748b] dark:text-[#cbd5e1]">{card.example[lang]}</span>}
                <span className="text-sm font-semibold text-[#64748b] dark:text-[#cbd5e1]">{card.term[lang]} · {L("clique pour revenir au terme", "click to go back to the term", "اضغط للعودة إلى المصطلح")}</span>
              </>
            )}
          </button>

          <div className="mx-auto mt-5 grid w-full max-w-2xl grid-cols-2 gap-3">
            <button type="button" onClick={() => mark("known")}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1e3a8a] px-3 py-3 text-sm font-bold text-white transition hover:bg-[#162c66] sm:px-6 sm:text-base">
              <Check className="h-4 w-4" />✓ {L("Je sais", "I know it", "أعرفها")}
            </button>
            <button type="button" onClick={() => mark("review")}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#9a3412] px-3 py-3 text-sm font-bold text-white transition hover:bg-[#7c2d12] sm:px-6 sm:text-base">
              <X className="h-4 w-4" />✕ {L("À revoir", "Review again", "للمراجعة")}
            </button>
            <button type="button" onClick={() => { setFlipped(false); setIndex(i => (i - 1 + deck.length) % deck.length); }}
              className="w-full rounded-full bg-[#e6f0ff] px-3 py-3 text-sm font-bold sm:px-5 sm:text-base text-[#162c66] dark:bg-[#334155] dark:text-[#f8fafc]">
              {L("Précédente", "Previous", "السابقة")}
            </button>
            <button type="button" onClick={() => { setFlipped(false); setIndex(i => (i + 1) % deck.length); }}
              className="w-full rounded-full bg-[#e6f0ff] px-3 py-3 text-sm font-bold sm:px-5 sm:text-base text-[#162c66] dark:bg-[#334155] dark:text-[#f8fafc]">
              {L("Suivante", "Next", "التالية")}
            </button>
          </div>
          <p className="mt-4 text-center text-xs text-[#64748b] dark:text-[#cbd5e1]">
            {L("Ta progression est sauvegardée dans ce navigateur.", "Your progress is saved in this browser.", "تقدمك محفوظ في هذا المتصفح.")}
          </p>
        </>
      ) : (
        <p className="rounded-2xl border border-[#e2e8f0] bg-[#ffffff] p-5 text-sm dark:border-[#334155] dark:bg-[#1e293b]">
          {L("Aucune carte dans cette catégorie.", "No cards in this category.", "لا بطاقات في هذه الفئة.")}
        </p>
      )}
    </div>
  );
}
