// Scenario comparison + shareable trip link (Phase 5, item 29).
// Pure logic: the same trip as aller simple / aller-retour, avec / sans
// péages, side by side; and the trip encoded in a shareable URL.
// "Sans péages" is honest: same distance, tolls at 0 — a real toll-free
// route would usually be longer and slower (no external routing call).
import { priceBreakdown, type PriceBreakdown } from "./tripPrice.ts";
import { cnrBreakdown, CNR_DEFAULTS, type CnrResult } from "./cnr.ts";

export interface Scenario {
  id: "aller-avec" | "aller-sans" | "retour-avec" | "retour-sans";
  roundTrip: boolean;
  withTolls: boolean;
  price: PriceBreakdown;
  drivingMin: number;
  /** Driving + loading/unloading per leg (breaks/rests excluded). */
  serviceMin: number;
  cnr: CnrResult;
}

export function scenarioCompare(input: {
  distanceKm: number; // one leg
  pallets: number;
  avgSpeedKmh: number;
  loadingMin: number;
  unloadingMin: number;
}): Scenario[] {
  const speed = input.avgSpeedKmh > 0 ? input.avgSpeedKmh : 70;
  const mk = (roundTrip: boolean, withTolls: boolean): Scenario => {
    const legCount = roundTrip ? 2 : 1;
    const price = priceBreakdown({
      distanceKm: input.distanceKm,
      pallets: input.pallets,
      legCount,
      tollPerKm: withTolls ? undefined : 0,
    });
    const drivingMin = Math.round((price.distanceKm / speed) * 60);
    const serviceMin = drivingMin + legCount * (Math.max(0, input.loadingMin) + Math.max(0, input.unloadingMin));
    const cnr = cnrBreakdown({
      distanceKm: price.distanceKm,
      consumptionL100: CNR_DEFAULTS.consumptionL100,
      fuelPriceEur: CNR_DEFAULTS.fuelPriceEur,
      tollsEur: price.tollCost,
      variablePerKmEur: CNR_DEFAULTS.variablePerKmEur,
      driverHourEur: CNR_DEFAULTS.driverHourEur,
      driverHours: serviceMin / 60,
      dailyFixedEur: CNR_DEFAULTS.dailyFixedEur,
      days: Math.max(1, Math.ceil(serviceMin / (9 * 60))),
      pallets: input.pallets * legCount,
      targetMarginPct: CNR_DEFAULTS.targetMarginPct,
    });
    return {
      id: `${roundTrip ? "retour" : "aller"}-${withTolls ? "avec" : "sans"}` as Scenario["id"],
      roundTrip, withTolls, price, drivingMin, serviceMin, cnr,
    };
  };
  return [mk(false, true), mk(false, false), mk(true, true), mk(true, false)];
}

// ── Shareable trip link ─────────────────────────────────────────────────
// Inputs + the computed route result, so opening the link restores the
// form AND the result without another geocoding/routing call.

export interface ShareTrip {
  origin: string;
  destination: string;
  pallets: string;
  cartonsPerPallet: string;
  departure: string;
  avgSpeed: string;
  loadingMin: string;
  unloadingMin: string;
  splitBreak: boolean;
  useExtension: boolean;
  extensionsAlreadyUsed: string;
  reducedRest: boolean;
  reducedAlreadyUsed: string;
  roundTrip: boolean;
  route: {
    distanceKm: number;
    osrmDurationMin: number;
    from: { label: string; lat: number; lon: number };
    to: { label: string; lat: number; lon: number };
  } | null;
}

export function encodeTripShare(trip: ShareTrip): string {
  const p = new URLSearchParams();
  p.set("partage", "1");
  p.set("section", "prix");
  p.set("from", trip.origin);
  p.set("to", trip.destination);
  p.set("pallets", trip.pallets);
  if (trip.cartonsPerPallet) p.set("cartons", trip.cartonsPerPallet);
  p.set("dep", trip.departure);
  p.set("speed", trip.avgSpeed);
  p.set("load", trip.loadingMin);
  p.set("unload", trip.unloadingMin);
  if (trip.splitBreak) p.set("split", "1");
  if (trip.useExtension) { p.set("ext", "1"); p.set("extUsed", trip.extensionsAlreadyUsed); }
  if (trip.reducedRest) { p.set("red", "1"); p.set("redUsed", trip.reducedAlreadyUsed); }
  if (trip.roundTrip) p.set("rt", "1");
  if (trip.route) {
    p.set("dist", String(trip.route.distanceKm));
    p.set("osrm", String(trip.route.osrmDurationMin));
    p.set("flat", String(trip.route.from.lat));
    p.set("flon", String(trip.route.from.lon));
    p.set("tlat", String(trip.route.to.lat));
    p.set("tlon", String(trip.route.to.lon));
  }
  return `/transport?${p.toString()}`;
}

const numIn = (v: string | null, min: number, max: number): number | null => {
  if (v === null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const intStr = (v: string | null, min: number, max: number, fallback: string): string => {
  const n = numIn(v, min, max);
  return n === null ? fallback : String(Math.round(n));
};

/** Returns null when the URL is not a share link (no partage=1). */
export function decodeTripShare(params: URLSearchParams): ShareTrip | null {
  if (params.get("partage") !== "1") return null;
  const origin = (params.get("from") ?? "").slice(0, 120);
  const destination = (params.get("to") ?? "").slice(0, 120);
  if (!origin || !destination) return null;
  const dep = params.get("dep") ?? "";
  const dist = numIn(params.get("dist"), 1, 20000);
  const flat = numIn(params.get("flat"), -90, 90);
  const flon = numIn(params.get("flon"), -180, 180);
  const tlat = numIn(params.get("tlat"), -90, 90);
  const tlon = numIn(params.get("tlon"), -180, 180);
  const route = dist !== null && flat !== null && flon !== null && tlat !== null && tlon !== null
    ? {
        distanceKm: Math.round(dist),
        osrmDurationMin: Math.round(numIn(params.get("osrm"), 0, 100000) ?? 0),
        from: { label: origin, lat: flat, lon: flon },
        to: { label: destination, lat: tlat, lon: tlon },
      }
    : null;
  return {
    origin,
    destination,
    pallets: intStr(params.get("pallets"), 1, 999, "6"),
    cartonsPerPallet: params.get("cartons") ? intStr(params.get("cartons"), 1, 9999, "") : "",
    departure: dep && !Number.isNaN(new Date(dep).getTime()) ? dep : "",
    avgSpeed: intStr(params.get("speed"), 20, 90, "70"),
    loadingMin: intStr(params.get("load"), 0, 480, "45"),
    unloadingMin: intStr(params.get("unload"), 0, 480, "45"),
    splitBreak: params.get("split") === "1",
    useExtension: params.get("ext") === "1",
    extensionsAlreadyUsed: intStr(params.get("extUsed"), 0, 2, "0"),
    reducedRest: params.get("red") === "1",
    reducedAlreadyUsed: intStr(params.get("redUsed"), 0, 3, "0"),
    roundTrip: params.get("rt") === "1",
    route,
  };
}
