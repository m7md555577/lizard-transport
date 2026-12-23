// Study helpers (Phase 4, item 22) — pure logic for flashcards + quiz.
// Progress lives in NEW localStorage keys; nothing existing is touched.
import { GLOSSARY, type GlossaryCategory, type GlossaryEntry } from "./glossary.ts";
import { QUIZ_QUESTIONS, type QuizCategory, type QuizQuestion } from "./quiz.ts";

export const FLASHCARD_KEY = "lazard_flashcards_v1";
export const QUIZ_BEST_KEY = "lazard_quiz_best_v1";

export type CardStatus = "known" | "review";
export type FlashcardProgress = Record<string, CardStatus>;

export function parseFlashcardProgress(raw: string | null): FlashcardProgress {
  if (!raw) return {};
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const out: FlashcardProgress = {};
    for (const [id, v] of Object.entries(data as Record<string, unknown>)) {
      if (v === "known" || v === "review") out[id] = v;
    }
    return out;
  } catch { return {}; }
}

export function flashcardsFor(category: GlossaryCategory | "all"): GlossaryEntry[] {
  return category === "all" ? [...GLOSSARY] : GLOSSARY.filter(e => e.category === category);
}

export function flashcardCounts(progress: FlashcardProgress, deck: GlossaryEntry[]) {
  let known = 0, review = 0;
  for (const e of deck) {
    if (progress[e.id] === "known") known++;
    else if (progress[e.id] === "review") review++;
  }
  return { known, review, unseen: deck.length - known - review, total: deck.length };
}

/** Deterministic shuffle when a random fn is injected (tests). */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Quiz ────────────────────────────────────────────────────────────────────
export type QuizSelection = "all" | QuizCategory;

export function quizPool(selection: QuizSelection): QuizQuestion[] {
  return selection === "all" ? [...QUIZ_QUESTIONS] : QUIZ_QUESTIONS.filter(q => q.category === selection);
}

/** Best score per selection, stored as { [selection]: {score,total} }. */
export type QuizBest = Partial<Record<QuizSelection, { score: number; total: number }>>;

export function parseQuizBest(raw: string | null): QuizBest {
  if (!raw) return {};
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const out: QuizBest = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      const r = v as { score?: unknown; total?: unknown };
      if (r && Number.isFinite(r.score) && Number.isFinite(r.total) && (r.total as number) > 0) {
        out[k as QuizSelection] = { score: r.score as number, total: r.total as number };
      }
    }
    return out;
  } catch { return {}; }
}

/** Returns the (possibly updated) best map; a round only counts when finished. */
export function recordQuizBest(best: QuizBest, selection: QuizSelection, score: number, total: number): QuizBest {
  if (total <= 0) return best;
  const prev = best[selection];
  // Compare by ratio, then by absolute score, so a longer deck can win ties.
  const better = !prev || score / total > prev.score / prev.total ||
    (score / total === prev.score / prev.total && score > prev.score);
  return better ? { ...best, [selection]: { score, total } } : best;
}

/** Questions answered wrong in a round, in deck order, for "Refaire mes erreurs". */
export function wrongQuestions(deck: QuizQuestion[], wrongIds: string[]): QuizQuestion[] {
  const set = new Set(wrongIds);
  return deck.filter(q => set.has(q.id));
}
