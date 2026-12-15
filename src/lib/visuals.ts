/* Pure logic for the visual features (trip simulation, Incoterms chain,
 * loading game). Kept dependency-free so scripts/test-features.mjs can
 * import it directly. */

export type SimBlockType = "loading" | "drive" | "break" | "rest" | "unloading";
export interface SimBlock { type: SimBlockType; minutes: number; km?: number; /** 1 outbound, 2 return (round trip) */ leg?: 1 | 2 }

export interface SimState {
  elapsedMin: number;
  totalMin: number;
  blockIndex: number;
  block: SimBlock | null;
  /** minutes already spent inside the current block */
  inBlockMin: number;
  drivenKm: number;
  totalKm: number;
  /** 0..1 position along the one-way route (0 origin, 1 destination);
   *  on a round trip it goes 0→1 outbound then 1→0 on the return */
  fraction: number;
  /** 0..1 share of the whole journey's km driven (both legs) */
  progressFraction: number;
  finished: boolean;
}

/** Where is the driver after `elapsedMin` minutes of the timeline?
 *  Distance only advances during "drive" blocks (proportionally to time,
 *  using each block's km when provided, else share of totalKm by minutes). */
export function simulationAt(blocks: SimBlock[], elapsedMin: number, totalKm: number): SimState {
  const totalMin = blocks.reduce((s, b) => s + Math.max(0, b.minutes), 0);
  const totalDriveMin = blocks.filter(b => b.type === "drive").reduce((s, b) => s + b.minutes, 0);
  const elapsed = Math.min(Math.max(0, elapsedMin), totalMin);
  const blockKmOf = (b: SimBlock) => b.type === "drive"
    ? (b.km ?? (totalDriveMin > 0 ? (b.minutes / totalDriveMin) * totalKm : 0))
    : 0;
  // One-way route length: outbound leg km when a return leg exists.
  const hasReturn = blocks.some(b => b.leg === 2);
  const legKm = hasReturn
    ? blocks.filter(b => b.leg !== 2).reduce((sum, b) => sum + blockKmOf(b), 0) || totalKm / 2
    : totalKm;
  let cursor = 0;
  let drivenKm = 0;
  let legDrivenKm = 0; // km driven within the current leg
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const blockKm = blockKmOf(b);
    if (elapsed < cursor + b.minutes || i === blocks.length - 1) {
      const inBlock = Math.min(Math.max(0, elapsed - cursor), b.minutes);
      if (b.type === "drive" && b.minutes > 0) {
        drivenKm += blockKm * (inBlock / b.minutes);
        legDrivenKm += blockKm * (inBlock / b.minutes);
      }
      drivenKm = Math.min(drivenKm, totalKm);
      const along = legKm > 0 ? Math.min(1, legDrivenKm / legKm) : 0;
      return {
        elapsedMin: elapsed, totalMin, blockIndex: i, block: b, inBlockMin: inBlock,
        drivenKm, totalKm,
        fraction: b.leg === 2 ? 1 - along : along,
        progressFraction: totalKm > 0 ? drivenKm / totalKm : 0,
        finished: elapsed >= totalMin,
      };
    }
    drivenKm += blockKm;
    // Crossing into the return leg restarts the along-route counter.
    if (blocks[i + 1]?.leg === 2 && b.leg !== 2) legDrivenKm = 0;
    else legDrivenKm += blockKm;
    cursor += b.minutes;
  }
  return { elapsedMin: elapsed, totalMin, blockIndex: -1, block: null, inBlockMin: 0, drivenKm: 0, totalKm, fraction: 0, progressFraction: 0, finished: true };
}

export interface RouteStop {
  blockIndex: number;
  type: "break" | "rest";
  leg: 1 | 2;
  minutes: number;
  /** 0..1 position along the one-way route polyline (1 = destination) */
  fraction: number;
  /** cumulative km driven in the whole journey when the stop starts */
  drivenKm: number;
  /** minutes from trip start when the stop starts / ends */
  startOffsetMin: number;
  endOffsetMin: number;
}

/**
 * Geographic stop positions for every break/daily-rest block, computed
 * generically from cumulative driving km along whatever route was searched
 * (any origin/destination in the world). Outbound stops sit at
 * driven/legKm along the polyline; return stops mirror back from the
 * destination. Turnaround stops sit at the destination (fraction 1).
 */
export function routeStops(blocks: SimBlock[], totalKm: number): RouteStop[] {
  const totalDriveMin = blocks.filter(b => b.type === "drive").reduce((s, b) => s + b.minutes, 0);
  const blockKmOf = (b: SimBlock) => b.type === "drive"
    ? (b.km ?? (totalDriveMin > 0 ? (b.minutes / totalDriveMin) * totalKm : 0))
    : 0;
  const hasReturn = blocks.some(b => b.leg === 2);
  const legKm = hasReturn
    ? blocks.filter(b => b.leg !== 2).reduce((sum, b) => sum + blockKmOf(b), 0) || totalKm / 2
    : totalKm;
  const stops: RouteStop[] = [];
  let offset = 0;
  let drivenKm = 0;
  let legDrivenKm = 0;
  blocks.forEach((b, i) => {
    if (b.type === "break" || b.type === "rest") {
      const along = legKm > 0 ? Math.min(1, legDrivenKm / legKm) : 0;
      stops.push({
        blockIndex: i, type: b.type, leg: b.leg ?? 1, minutes: b.minutes,
        fraction: b.leg === 2 ? 1 - along : along,
        drivenKm: Math.round(drivenKm),
        startOffsetMin: offset, endOffsetMin: offset + b.minutes,
      });
    }
    const km = blockKmOf(b);
    drivenKm += km;
    if (blocks[i + 1]?.leg === 2 && b.leg !== 2) legDrivenKm = 0;
    else legDrivenKm += km;
    offset += b.minutes;
  });
  return stops;
}

/** Point at `fraction` (0..1) of a polyline's length. Points are [lat, lon]. */
export function pointAlongPolyline(points: [number, number][], fraction: number): [number, number] | null {
  if (!points.length) return null;
  if (points.length === 1) return points[0];
  const f = Math.min(1, Math.max(0, fraction));
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    seg.push(d); total += d;
  }
  if (total === 0) return points[0];
  let target = f * total;
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i] || i === seg.length - 1) {
      const t = seg[i] > 0 ? Math.min(1, target / seg[i]) : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * t,
        points[i][1] + (points[i + 1][1] - points[i][1]) * t,
      ];
    }
    target -= seg[i];
  }
  return points[points.length - 1];
}

/* ── Incoterms visual chain ─────────────────────────────────────────────
 * Stages: 0 loading/handover, 1 export customs, 2 main transport,
 * 3 insurance obligation, 4 import customs and duties, 5 unloading.
 * riskAfter = boundary index where risk passes seller→buyer
 * (0 = before stage 0, 6 = after stage 5). */
export type Who = "S" | "B" | "-";
export interface IncoChain { stages: [Who, Who, Who, Who, Who, Who]; riskAfter: number }

export const INCO_CHAIN: Record<string, IncoChain> = {
  EXW: { stages: ["B", "B", "B", "-", "B", "B"], riskAfter: 0 },
  FCA: { stages: ["S", "S", "B", "-", "B", "B"], riskAfter: 1 },
  CPT: { stages: ["S", "S", "S", "-", "B", "B"], riskAfter: 1 },
  CIP: { stages: ["S", "S", "S", "S", "B", "B"], riskAfter: 1 },
  DAP: { stages: ["S", "S", "S", "-", "B", "B"], riskAfter: 5 },
  DPU: { stages: ["S", "S", "S", "-", "B", "S"], riskAfter: 6 },
  DDP: { stages: ["S", "S", "S", "-", "S", "B"], riskAfter: 5 },
  FAS: { stages: ["B", "S", "B", "-", "B", "B"], riskAfter: 1 },
  FOB: { stages: ["S", "S", "B", "-", "B", "B"], riskAfter: 1 },
  CFR: { stages: ["S", "S", "S", "-", "B", "B"], riskAfter: 1 },
  CIF: { stages: ["S", "S", "S", "S", "B", "B"], riskAfter: 1 },
};
export const INCO_ORDER = ["EXW", "FCA", "CPT", "CIP", "DAP", "DPU", "DDP", "FAS", "FOB", "CFR", "CIF"];

/* ── Truck loading game ─────────────────────────────────────────────────
 * Trailer 13.6 m × 2.45 m. EUR pallet 1.2 × 0.8 m → 3 across, 11 rows,
 * 33 pallets max. One grid slot = one pallet position. */
export const GAME_COLS = 11; // along the 13.6 m length
export const GAME_ROWS = 3;  // across the 2.45 m width
export const GAME_SLOTS = GAME_COLS * GAME_ROWS; // 33
export const PALLET_LDM = 0.4; // loading metres per EUR pallet (3 across)

export interface GameScore { placed: number; fillPct: number; ldm: number; maxLdm: number }
export function gameScore(placed: number): GameScore {
  const p = Math.min(Math.max(0, placed), GAME_SLOTS);
  return {
    placed: p,
    fillPct: Math.round((p / GAME_SLOTS) * 100),
    ldm: Math.round(p * PALLET_LDM * 10) / 10,
    maxLdm: Math.round(GAME_SLOTS * PALLET_LDM * 10) / 10,
  };
}
/** Can a pallet go into `slot` given the set of occupied slots? */
export function canPlace(occupied: ReadonlySet<number>, slot: number): boolean {
  return Number.isInteger(slot) && slot >= 0 && slot < GAME_SLOTS && !occupied.has(slot);
}
