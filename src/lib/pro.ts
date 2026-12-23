// Pure logic for the "Outils pro" page (demo data, school project).
// Kept dependency-free so scripts/test-features.mjs can import it directly.

export interface GeoPoint { lat: number; lng: number }

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km between two points. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface TourStop extends GeoPoint { id: string; name: string }

export interface TourLeg { from: TourStop; to: TourStop; km: number }

export interface TourResult {
  order: TourStop[]; // depot first, then stops in visit order, depot last
  legs: TourLeg[];
  totalKm: number; // road estimate (straight-line × road factor)
  drivingMin: number;
  fuelLitres: number;
}

/**
 * Nearest-neighbour tour optimisation: from the depot, always drive to the
 * closest stop not yet visited, then return to the depot. Distances are
 * straight-line × 1.25 road factor (teaching estimate, labelled as such).
 */
export function optimiseTour(
  depot: TourStop,
  stops: TourStop[],
  opts: { avgSpeedKmh?: number; consumptionL100?: number; roadFactor?: number; stopMin?: number } = {},
): TourResult {
  const speed = opts.avgSpeedKmh ?? 55;
  const consumption = opts.consumptionL100 ?? 28;
  const roadFactor = opts.roadFactor ?? 1.25;
  const stopMin = opts.stopMin ?? 20;
  const remaining = [...stops];
  const order: TourStop[] = [depot];
  let current = depot;
  while (remaining.length) {
    let best = 0;
    let bestKm = Infinity;
    remaining.forEach((s, i) => {
      const km = haversineKm(current, s);
      if (km < bestKm) { bestKm = km; best = i; }
    });
    current = remaining.splice(best, 1)[0];
    order.push(current);
  }
  order.push(depot);
  const legs: TourLeg[] = [];
  for (let i = 0; i + 1 < order.length; i++) {
    legs.push({ from: order[i], to: order[i + 1], km: haversineKm(order[i], order[i + 1]) * roadFactor });
  }
  const totalKm = legs.reduce((sum, l) => sum + l.km, 0);
  return {
    order,
    legs,
    totalKm,
    drivingMin: (totalKm / speed) * 60 + stops.length * stopMin,
    fuelLitres: (totalKm * consumption) / 100,
  };
}

export interface ProfitInput {
  distanceKm: number;
  consumptionL100: number;
  fuelPriceEur: number;
  tollsEur: number;
  wageEurPerHour: number;
  hours: number;
  otherEur: number;
  priceChargedEur: number;
}

export interface ProfitResult {
  fuelEur: number;
  wageEur: number;
  totalCostEur: number;
  netEur: number;
  marginPct: number; // net / price charged
  costPerKm: number;
  breakEvenEur: number; // price at which net = 0
}

/** Trip profitability: costs vs price charged to the customer. */
export function tripProfit(input: ProfitInput): ProfitResult {
  const fuelEur = (input.distanceKm * input.consumptionL100 * input.fuelPriceEur) / 100;
  const wageEur = input.wageEurPerHour * input.hours;
  const totalCostEur = fuelEur + input.tollsEur + wageEur + input.otherEur;
  const netEur = input.priceChargedEur - totalCostEur;
  return {
    fuelEur,
    wageEur,
    totalCostEur,
    netEur,
    marginPct: input.priceChargedEur > 0 ? (netEur / input.priceChargedEur) * 100 : 0,
    costPerKm: input.distanceKm > 0 ? totalCostEur / input.distanceKm : 0,
    breakEvenEur: totalCostEur,
  };
}

export type DueStatus = "ok" | "soon" | "late";

/** Fleet deadline status: late if past, soon within 30 days, else ok. */
export function dueStatus(dueIso: string, todayIso: string): { status: DueStatus; days: number } {
  const days = Math.round(
    (Date.parse(dueIso + "T00:00:00Z") - Date.parse(todayIso + "T00:00:00Z")) / 86_400_000,
  );
  return { status: days < 0 ? "late" : days <= 30 ? "soon" : "ok", days };
}
