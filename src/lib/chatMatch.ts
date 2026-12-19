// Token / word-boundary matching for billemax, the virtual assistant.
//
// The old engine used String.includes(), so short keywords matched inside
// unrelated words ("hi" inside "shipping", "up" inside "groupage",
// "test" inside "latest"). Everything here works on whole tokens:
// a keyword phrase matches only when its tokens appear contiguously
// in the message, token for token (with a light plural tolerance).

/** Lowercase, strip accents, and normalise Arabic letter variants. */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Latin accents: é -> e
    .replace(/[\u064b-\u0652\u0640]/g, "") // Arabic diacritics + tatweel
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[’‘`]/g, "'");
}

/** Split text into normalised word tokens (letters/digits only). */
export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * Token equality with a light plural tolerance for longer words:
 * "incoterm" ~ "incoterms", "palette" ~ "palettes".
 * Short tokens must match exactly, so "hi" never matches "his"/"shipping".
 */
/** One typo: single substitution, insertion, deletion or letter swap. */
function oneTypoApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    edits++;
    if (edits > 1) return false;
    // Adjacent swap: "incotemrs" ~ "incoterms"
    if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; continue; }
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function tokenEquals(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  if (a === `${b}s` || b === `${a}s` || a === `${b}x` || b === `${a}x`) return true;
  // Typo tolerance for longer words only, so short keywords stay exact:
  // "incotemrs", "palete", "chauffeur" misspelt still find their topic.
  if (a.length >= 5 && b.length >= 5) return oneTypoApart(a, b);
  return false;
}

/** True when the keyword phrase's tokens appear contiguously in the message. */
export function phraseMatches(message: string | string[], phrase: string): boolean {
  const messageTokens = Array.isArray(message) ? message : tokenize(message);
  const phraseTokens = tokenize(phrase);
  if (phraseTokens.length === 0 || phraseTokens.length > messageTokens.length) return false;
  for (let start = 0; start + phraseTokens.length <= messageTokens.length; start++) {
    if (phraseTokens.every((token, i) => tokenEquals(messageTokens[start + i], token))) {
      return true;
    }
  }
  return false;
}

export function matchesAny(message: string, phrases: string[]): boolean {
  const tokens = tokenize(message);
  return phrases.some((phrase) => phraseMatches(tokens, phrase));
}

/**
 * Specificity score of a keyword list against a message.
 * Longer phrases score much more than single short words, so
 * "lettre de voiture" beats "voiture" and "document cmr" beats "cmr".
 */
export function scoreKeywords(message: string, keywords: string[]): number {
  const tokens = tokenize(message);
  const seen = new Set<string>();
  let score = 0;
  for (const keyword of keywords) {
    const key = tokenize(keyword).join(" ");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (phraseMatches(tokens, keyword)) {
      score += key.split(" ").length * 100 + key.length;
    }
  }
  return score;
}

export interface BestMatch<T> {
  item: T;
  score: number;
}

/**
 * Best-scoring item for a message, or null when nothing matches.
 * Ties go to the item with the fewest keywords (the most specific entry),
 * then to the earliest item.
 */
export function bestMatch<T>(
  items: readonly T[],
  message: string,
  getKeywords: (item: T) => string[],
): BestMatch<T> | null {
  let best: (BestMatch<T> & { keywordCount: number }) | null = null;
  for (const item of items) {
    const keywords = getKeywords(item);
    const score = scoreKeywords(message, keywords);
    if (score === 0) continue;
    if (
      !best ||
      score > best.score ||
      (score === best.score && keywords.length < best.keywordCount)
    ) {
      best = { item, score, keywordCount: keywords.length };
    }
  }
  return best ? { item: best.item, score: best.score } : null;
}
