// Top-down trailer layout for the pallet / LDM calculator (Phase 3,
// item 20). Pure logic: given a pallet footprint and a count, work out the
// floor places in a 13,6 m × 2,4 m semi, how many are filled, the fill
// rates (places and LDM), the pallets that do not fit, and whether turning
// the pallets 90° would use less loading metre.
// EUR check: 1,2 × 0,8 m -> 3 across, 11 rows = 33 places, 0,40 LDM each,
// 13,2 LDM full — the same numbers as the glossary, quiz and loading game.

export const TRAILER_LENGTH_M = 13.6;
export const TRAILER_WIDTH_M = 2.4;

export interface PalletLayout {
  perRow: number; // pallets across the trailer width
  rows: number; // rows along the trailer length
  capacity: number; // floor places in one trailer
  placed: number; // pallets that fit (<= capacity)
  unplaced: number; // pallets over capacity ("non placés")
  ldmPerPallet: number;
  ldmUsed: number; // LDM of the placed pallets
  fillPlacesPct: number; // placed / capacity, %
  fillLdmPct: number; // ldmUsed / 13,6, %
  /** Set only when rotating 90° genuinely lowers the LDM per pallet. */
  rotation: { perRow: number; rows: number; capacity: number; ldmPerPallet: number } | null;
}

const EPS = 1e-9; // 2,4 / 0,8 = 2,999… in float: EUR must stay 3 across

function grid(lengthM: number, widthM: number) {
  const perRow = Math.max(1, Math.floor(TRAILER_WIDTH_M / widthM + EPS));
  const rows = Math.max(1, Math.floor(TRAILER_LENGTH_M / lengthM + EPS));
  return { perRow, rows, capacity: perRow * rows, ldmPerPallet: lengthM / perRow };
}

export function palletLayout(palletLengthM: number, palletWidthM: number, count: number): PalletLayout {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  const base = grid(palletLengthM, palletWidthM);
  const placed = Math.min(n, base.capacity);
  const ldmUsed = placed * base.ldmPerPallet;
  const turned = grid(palletWidthM, palletLengthM);
  return {
    perRow: base.perRow,
    rows: base.rows,
    capacity: base.capacity,
    placed,
    unplaced: Math.max(0, n - base.capacity),
    ldmPerPallet: base.ldmPerPallet,
    ldmUsed,
    fillPlacesPct: base.capacity > 0 ? (placed / base.capacity) * 100 : 0,
    fillLdmPct: (ldmUsed / TRAILER_LENGTH_M) * 100,
    // EUR rotated keeps 0,40 LDM/palette, so no note: only suggest the
    // rotation when it really saves loading metre (e.g. UK 120×100:
    // 0,60 -> 0,50 LDM, 22 -> 26 places).
    rotation: turned.ldmPerPallet < base.ldmPerPallet - EPS ? turned : null,
  };
}
