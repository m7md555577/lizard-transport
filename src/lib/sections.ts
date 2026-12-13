export type TransportSection =
  | "incoterms"
  | "trajet"
  | "prix"
  | "chauffeur"
  | "suivi"
  | "sauvegardes"
  | "monde";

export type LogistiqueSection =
  | "outils"
  | "documents"
  | "adr"
  | "definitions"
  | "quiz"
  | "co2"
  | "dispatch"
  | "geography"
  | "jeu";

const TRANSPORT_ALIASES: Record<string, TransportSection> = {
  incoterms: "incoterms",
  trajet: "trajet",
  trip: "trajet",
  calculator: "trajet",
  calculer: "trajet",
  prix: "prix",
  price: "prix",
  distance: "prix",
  chauffeur: "chauffeur",
  driver: "chauffeur",
  suivi: "suivi",
  tracking: "suivi",
  sauvegardes: "sauvegardes",
  saved: "sauvegardes",
  compare: "sauvegardes",
  monde: "monde",
  world: "monde",
  "carte-monde": "monde",
  maritime: "monde",
  simulation: "suivi",
};

const LOGISTIQUE_ALIASES: Record<string, LogistiqueSection> = {
  outils: "outils",
  tools: "outils",
  pallet: "outils",
  palettes: "outils",
  ldm: "outils",
  volume: "outils",
  documents: "documents",
  cmr: "documents",
  adr: "adr",
  definitions: "definitions",
  definition: "definitions",
  glossaire: "definitions",
  glossary: "definitions",
  apprendre: "definitions",
  quiz: "quiz",
  co2: "co2",
  dispatch: "dispatch",
  geography: "geography",
  geographie: "geography",
  geo: "geography",
  jeu: "jeu",
  game: "jeu",
  chargement: "jeu",
  loading: "jeu",
};

/** Returns null for the section hub (no subsection selected). */
export function resolveTransportSection(value: string | null | undefined): TransportSection | null {
  if (!value) return null;
  return TRANSPORT_ALIASES[value.toLowerCase()] ?? null;
}

/** Returns null for the section hub (no subsection selected). */
export function resolveLogistiqueSection(value: string | null | undefined): LogistiqueSection | null {
  if (!value) return null;
  return LOGISTIQUE_ALIASES[value.toLowerCase()] ?? null;
}
