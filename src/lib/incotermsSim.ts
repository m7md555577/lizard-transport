// Pure logic for the Incoterms simulator (Phase 2, item 14):
// the agreed named place ("lieu convenu") follows the rule, and a
// context that does not fit the rule family raises a warning.

export const MARITIME_ONLY = ["FAS", "FOB", "CFR", "CIF"] as const;

export type SimMode = "road" | "container" | "bulk" | "multimodal";
export type SimPlace = "seller" | "terminal" | "port" | "destination";

/** Default named place for each rule — still editable by the visitor. */
export const LIEU_CONVENU: Record<string, SimPlace> = {
  EXW: "seller",        // locaux du vendeur
  FCA: "terminal",      // lieu convenu (terminal / dépôt du transporteur)
  CPT: "terminal",      // lieu de remise au transporteur
  CIP: "terminal",
  DAP: "destination",   // lieu de destination convenu
  DPU: "destination",   // lieu de destination, déchargé
  DDP: "destination",   // destination, droits acquittés
  FAS: "port",          // le long du navire, port d'embarquement
  FOB: "port",          // à bord, port d'embarquement
  CFR: "port",          // port de destination (fret payé) — remise au port d'embarquement
  CIF: "port",
};

export function lieuConvennu(code: string): SimPlace {
  return LIEU_CONVENU[code.toUpperCase()] ?? "seller";
}

export type ContextWarning = "sea-rule-non-maritime" | "sea-rule-container" | "place-mismatch" | null;

/**
 * - Maritime-only rules (FAS/FOB/CFR/CIF) with a non-maritime context
 *   (road/rail/air, multimodal) warn.
 * - The same rules with containerised sea freight warn too (handover at
 *   a terminal, not on board) — FCA/CPT/CIP fit better.
 * - Vice versa: a destination rule (DAP/DPU/DDP) whose named place was
 *   left at the seller's premises / departure port, or EXW named at
 *   destination, is a place mismatch worth flagging.
 */
export function contextWarning(code: string, mode: SimMode, place: SimPlace): ContextWarning {
  const c = code.toUpperCase();
  if ((MARITIME_ONLY as readonly string[]).includes(c)) {
    if (mode === "road" || mode === "multimodal") return "sea-rule-non-maritime";
    if (mode === "container") return "sea-rule-container";
  }
  if (["DAP", "DPU", "DDP"].includes(c) && place !== "destination") return "place-mismatch";
  if (c === "EXW" && place === "destination") return "place-mismatch";
  if ((MARITIME_ONLY as readonly string[]).includes(c) && place === "seller") return "place-mismatch";
  return null;
}
