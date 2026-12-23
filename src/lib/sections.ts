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
  | "entrainement"
  // Legacy deep links: CO2 and dispatch now live as tabs inside "outils".
  | "co2"
  | "dispatch";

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
  // Former "Outils pro" modules, now merged into their related sections.
  // "pro"/"dashboard" resolve to null = Transport overview (dashboard there).
  flotte: "chauffeur",
  tournees: "chauffeur",
  rentabilite: "prix",
  documents: "incoterms",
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
  entrainement: "entrainement",
  training: "entrainement",
  geography: "entrainement",
  geographie: "entrainement",
  geo: "entrainement",
  jeu: "entrainement",
  game: "entrainement",
  chargement: "entrainement",
  loading: "entrainement",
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
