/* Driver planning logic (EU Regulation (EC) No 561/2006 limits modelled).
 * Pure and dependency-free so scripts/test-features.mjs can import it.
 * One-way by default; roundTrip adds a return leg destination -> origin
 * with the same distance/speed and the same loading/unloading minutes.
 */

export const MAX_CONTINUOUS_DRIVE_MIN = 270; // 4h30, then a break of at least 45 min
export const BREAK_MIN = 45;
export const SPLIT_FIRST_MIN = 15; // split break: at least 15 min, then at least 30 min
export const SPLIT_SECOND_MIN = 30;
export const MAX_DAILY_DRIVE_MIN = 540; // 9h
export const MAX_DAILY_DRIVE_EXT_MIN = 600; // 10h, at most twice a week
export const REGULAR_DAILY_REST_MIN = 660; // 11h
export const REDUCED_DAILY_REST_MIN = 540; // 9h, at most 3 between two weekly rests

export type BlockType = "loading" | "drive" | "break" | "rest" | "unloading";
export interface Block {
  type: BlockType; day: number; start: Date; end: Date; minutes: number;
  km?: number; reduced?: boolean; splitPart?: 1 | 2;
  /** 1 = outbound leg, 2 = return leg (round trip only) */
  leg: 1 | 2;
  /** break/rest taken at the destination before the return leg */
  turnaround?: boolean;
}
export interface Schedule {
  blocks: Block[];
  days: { day: number; blocks: Block[]; drivingMin: number; limitMin: number }[];
  /** end of the whole plan (final unloading; back at origin if round trip) */
  arrival: Date;
  /** end of unloading at the destination (round trip); equals arrival if one-way */
  destinationArrival: Date;
  roundTrip: boolean;
  /** one-way distance of each leg */
  legDistanceKm: number;
  /** total distance driven (doubled on a round trip) */
  totalDistanceKm: number;
  drivingMin: number; breakMin: number; restMin: number; otherWorkMin: number;
  extensionsUsed: number; reducedRestsUsed: number;
}

export interface ScheduleOptions {
  start: Date; distanceKm: number; avgSpeedKmh: number;
  loadingMin: number; unloadingMin: number;
  splitBreak: boolean; useExtension: boolean; extensionsAlreadyUsed: number;
  reducedRest: boolean; reducedAlreadyUsed: number;
  roundTrip?: boolean;
}

/**
 * Builds the driver timeline.
 * - Loading/unloading are "other work": they do not count as driving and do
 *   not reset the 4h30 counter, but they do use up the day's amplitude.
 * - Amplitude: the daily rest must be completed within 24h of the end of the
 *   previous rest, so a day followed by an 11h rest can span at most 13h,
 *   and a day followed by a reduced 9h rest at most 15h.
 * - Round trip: after unloading at the destination, a 45 min break is placed
 *   at the turnaround when the return leg would otherwise exceed 4h30 of
 *   cumulative driving (a break at destination counts); daily-limit and
 *   amplitude rules keep applying across both legs, so a daily rest can fall
 *   at the turnaround or during the return leg.
 * - Weekly driving (56h) and weekly rest are NOT modelled; the counters for
 *   10h extensions (max 2/week) and reduced rests (max 3 between two weekly
 *   rests) start from the values the driver declares.
 */
export function buildSchedule(o: ScheduleOptions): Schedule {
  const roundTrip = Boolean(o.roundTrip);
  const legDrivingMin = Math.round((o.distanceKm / o.avgSpeedKmh) * 60);
  const blocks: Block[] = [];
  let cursor = new Date(o.start);
  let day = 1;
  let leg: 1 | 2 = 1;
  let remainingDrive = legDrivingMin;
  // Driving still to come after the current leg (for the 10h-extension call).
  let laterDrive = roundTrip ? legDrivingMin : 0;
  let extensionsLeft = o.useExtension ? Math.max(0, 2 - o.extensionsAlreadyUsed) : 0;
  let reducedLeft = o.reducedRest ? Math.max(0, 3 - o.reducedAlreadyUsed) : 0;
  let extensionsUsed = 0;
  let reducedRestsUsed = 0;
  let destinationArrival = new Date(o.start);

  const push = (type: BlockType, minutes: number, extra: Partial<Block> = {}) => {
    if (minutes <= 0) return;
    const start = new Date(cursor);
    cursor = new Date(cursor.getTime() + minutes * 60000);
    blocks.push({ type, day, start, end: new Date(cursor), minutes, leg, ...extra });
  };

  // State for the current "day" (period between two daily rests).
  let dayStart = new Date(cursor);
  let dayDriven = 0;
  let sinceBreak = 0; // driving since last break/rest of at least 45 min (or completed split)
  let splitFirstTaken = false;
  let dayLimit = MAX_DAILY_DRIVE_MIN;
  let dayUsesExtension = false;

  const amplitudeLimit = () => 24 * 60 - (reducedLeft > 0 ? REDUCED_DAILY_REST_MIN : REGULAR_DAILY_REST_MIN);
  const elapsedToday = () => (cursor.getTime() - dayStart.getTime()) / 60000;

  const decideDayLimit = () => {
    // Use a 10h extension only when the remaining driving actually needs it.
    dayUsesExtension = extensionsLeft > 0 && remainingDrive + laterDrive > MAX_DAILY_DRIVE_MIN;
    dayLimit = dayUsesExtension ? MAX_DAILY_DRIVE_EXT_MIN : MAX_DAILY_DRIVE_MIN;
  };
  decideDayLimit();

  const takeDailyRest = (turnaround = false) => {
    const reduced = reducedLeft > 0;
    if (reduced) { reducedLeft--; reducedRestsUsed++; }
    if (dayUsesExtension && dayDriven > MAX_DAILY_DRIVE_MIN) { extensionsLeft--; extensionsUsed++; }
    push("rest", reduced ? REDUCED_DAILY_REST_MIN : REGULAR_DAILY_REST_MIN, { reduced, turnaround });
    day++;
    dayStart = new Date(cursor);
    dayDriven = 0; sinceBreak = 0; splitFirstTaken = false;
    decideDayLimit();
  };

  /** Drive the current leg, inserting breaks/rests per EU rules. */
  const driveLeg = () => {
    let guard = 0;
    while (remainingDrive > 0 && guard++ < 1000) {
      // Break due before driving further?
      const breakThreshold = o.splitBreak && !splitFirstTaken ? MAX_CONTINUOUS_DRIVE_MIN / 2 : MAX_CONTINUOUS_DRIVE_MIN;
      if (sinceBreak >= breakThreshold) {
        const breakLen = o.splitBreak ? (splitFirstTaken ? SPLIT_SECOND_MIN : SPLIT_FIRST_MIN) : BREAK_MIN;
        // If the break no longer fits in today's amplitude, rest instead.
        if (elapsedToday() + breakLen > amplitudeLimit() || dayDriven >= dayLimit) {
          takeDailyRest();
          continue;
        }
        push("break", breakLen, o.splitBreak ? { splitPart: splitFirstTaken ? 2 : 1 } : {});
        if (o.splitBreak && !splitFirstTaken) {
          // 15 min taken; the 4h30 counter keeps running: the 30 min part is
          // still owed before cumulative driving since the last full break
          // (or rest) exceeds 4h30.
          splitFirstTaken = true;
        } else {
          splitFirstTaken = false;
          sinceBreak = 0;
        }
        continue;
      }

      if (dayDriven >= dayLimit || elapsedToday() >= amplitudeLimit()) {
        takeDailyRest();
        continue;
      }

      const untilBreak = breakThreshold - sinceBreak;
      const untilDayLimit = dayLimit - dayDriven;
      const untilAmplitude = amplitudeLimit() - elapsedToday();
      const chunk = Math.min(remainingDrive, untilBreak, untilDayLimit, untilAmplitude);
      if (chunk <= 0) { takeDailyRest(); continue; }

      push("drive", chunk, { km: Math.round((chunk / 60) * o.avgSpeedKmh) });
      remainingDrive -= chunk;
      dayDriven += chunk;
      sinceBreak += chunk;
    }
  };

  /** Other work (loading/unloading): daily rest first if it would bust amplitude. */
  const otherWork = (type: "loading" | "unloading", minutes: number) => {
    if (minutes > 0 && elapsedToday() + minutes > amplitudeLimit()) takeDailyRest();
    push(type, minutes);
  };

  // ── Outbound leg ──────────────────────────────────────────────────────
  push("loading", o.loadingMin);
  driveLeg();
  otherWork("unloading", o.unloadingMin);
  destinationArrival = new Date(cursor);

  // ── Return leg ────────────────────────────────────────────────────────
  if (roundTrip) {
    leg = 2;
    remainingDrive = legDrivingMin;
    laterDrive = 0;
    decideDayLimit();

    // Turnaround at the destination: rest if the day is already used up,
    // otherwise a 45 min break here when the return leg would push
    // cumulative driving past 4h30 (e.g. 3h out + 3h back). With a split
    // break the generic loop places the 15/30 parts instead.
    if (dayDriven >= dayLimit || elapsedToday() >= amplitudeLimit()) {
      takeDailyRest(true);
    } else if (
      !o.splitBreak && sinceBreak > 0 && sinceBreak + legDrivingMin > MAX_CONTINUOUS_DRIVE_MIN
      && elapsedToday() + BREAK_MIN + o.loadingMin <= amplitudeLimit()
    ) {
      push("break", BREAK_MIN, { turnaround: true });
      sinceBreak = 0;
    }

    otherWork("loading", o.loadingMin);
    driveLeg();
    otherWork("unloading", o.unloadingMin);
  }

  if (dayUsesExtension && dayDriven > MAX_DAILY_DRIVE_MIN) extensionsUsed++;

  const sum = (type: BlockType) => blocks.filter(b => b.type === type).reduce((s, b) => s + b.minutes, 0);
  const dayNumbers = [...new Set(blocks.map(b => b.day))];
  return {
    blocks,
    days: dayNumbers.map(d => {
      const dayBlocks = blocks.filter(b => b.day === d);
      const drivingMin = dayBlocks.filter(b => b.type === "drive").reduce((s, b) => s + b.minutes, 0);
      return { day: d, blocks: dayBlocks, drivingMin, limitMin: drivingMin > MAX_DAILY_DRIVE_MIN ? MAX_DAILY_DRIVE_EXT_MIN : MAX_DAILY_DRIVE_MIN };
    }),
    arrival: new Date(cursor),
    destinationArrival,
    roundTrip,
    legDistanceKm: o.distanceKm,
    totalDistanceKm: o.distanceKm * (roundTrip ? 2 : 1),
    drivingMin: sum("drive"),
    breakMin: sum("break"),
    restMin: sum("rest"),
    otherWorkMin: sum("loading") + sum("unloading"),
    extensionsUsed,
    reducedRestsUsed,
  };
}
