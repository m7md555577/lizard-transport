// Shared number formatting so every calculator speaks the same language:
// French = comma decimal + narrow spaces before units (1 234,50 €),
// English = en-GB, Arabic = western digits with Arabic locale grouping.
export type FmtLang = "fr" | "en" | "ar";

const LOCALES: Record<FmtLang, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-EG-u-nu-latn" };

export function fmtNum(value: number, lang: FmtLang = "fr", digits = 0): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString(LOCALES[lang], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** "1 234,50 €" (fr) — space before the euro sign, comma decimals. */
export function fmtEur(value: number, lang: FmtLang = "fr", digits = 2): string {
  return `${fmtNum(value, lang, digits)} €`;
}

export function fmtKg(value: number, lang: FmtLang = "fr", digits = 0): string {
  return `${fmtNum(value, lang, digits)} kg`;
}

export function fmtKm(value: number, lang: FmtLang = "fr", digits = 0): string {
  return `${fmtNum(value, lang, digits)} km`;
}
