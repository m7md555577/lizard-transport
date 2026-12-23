// Trinôme CNR cost breakdown (Phase 3, item 19): the French road-freight
// cost-of-revenue method taught for the Bac Pro, split in three terms:
//   CK — coût kilométrique : carburant + péages + pneumatiques/entretien
//        (everything that grows with the kilometres driven)
//   CC — coût conducteur   : salaire + charges, from driver service hours
//   CJ — coût journalier   : véhicule + assurance + structure, per day
// Coût total = CK + CC + CJ. Tolls enter CK exactly once: the caller passes
// the toll amount already estimated/entered for the trip (Phase 2 line),
// never a second toll estimate on top.
// Pure logic, no UI: scripts/test-features.mjs tests the maths directly.

export interface CnrInput {
  /** Total distance driven, km (both legs on a round trip). */
  distanceKm: number;
  consumptionL100: number; // L / 100 km
  fuelPriceEur: number; // € / L
  /** Tolls for the whole trip, € — counted once, inside CK. */
  tollsEur: number;
  /** Tyres + variable maintenance, € / km. */
  variablePerKmEur: number;
  /** Driver cost, salaire + charges patronales, € / service hour. */
  driverHourEur: number;
  /** Driver service hours (driving + loading/unloading, rest excluded). */
  driverHours: number;
  /** Fixed daily cost: vehicle + insurance + structure, € / day. */
  dailyFixedEur: number;
  /** Mission days the vehicle is committed (CJ multiplier). */
  days: number;
  /** Pallets carried (both legs on a round trip) for coût / palette. */
  pallets: number;
  /** Target margin on the selling price, % (marge sur prix de vente). */
  targetMarginPct: number;
}

export interface CnrResult {
  fuelEur: number;
  tollsEur: number;
  variableEur: number; // pneumatiques + entretien variable
  ckEur: number;
  ccEur: number;
  cjEur: number;
  totalEur: number; // coût de revient = CK + CC + CJ
  costPerKm: number;
  costPerPallet: number;
  /** Prix de vente conseillé so that margin = targetMarginPct of price. */
  advisedPriceEur: number;
  ckPct: number;
  ccPct: number;
  cjPct: number;
}

/**
 * Realistic starting values for a 40 t long-haul semi in France, shown in
 * the UI as "valeurs par défaut à ajuster" — every one stays editable.
 * Carburant 28 L/100 km à 1,72 €/L, pneumatiques + entretien variable
 * 0,10 €/km, conducteur 21 €/h charges comprises, fixes 180 €/jour
 * (véhicule ≈ 110, assurance ≈ 25, structure ≈ 45).
 */
export const CNR_DEFAULTS = {
  consumptionL100: 28,
  fuelPriceEur: 1.72,
  variablePerKmEur: 0.1,
  driverHourEur: 21,
  dailyFixedEur: 180,
  targetMarginPct: 10,
};

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function cnrBreakdown(input: CnrInput): CnrResult {
  const distanceKm = pos(input.distanceKm);
  const fuelEur = (distanceKm * pos(input.consumptionL100) * pos(input.fuelPriceEur)) / 100;
  const tollsEur = pos(input.tollsEur);
  const variableEur = distanceKm * pos(input.variablePerKmEur);
  const ckEur = fuelEur + tollsEur + variableEur;
  const ccEur = pos(input.driverHourEur) * pos(input.driverHours);
  const cjEur = pos(input.dailyFixedEur) * pos(input.days);
  const totalEur = ckEur + ccEur + cjEur;
  const margin = Math.min(90, Math.max(0, Number.isFinite(input.targetMarginPct) ? input.targetMarginPct : 0));
  const pct = (part: number) => (totalEur > 0 ? (part / totalEur) * 100 : 0);
  return {
    fuelEur,
    tollsEur,
    variableEur,
    ckEur,
    ccEur,
    cjEur,
    totalEur,
    costPerKm: distanceKm > 0 ? totalEur / distanceKm : 0,
    costPerPallet: pos(input.pallets) > 0 ? totalEur / pos(input.pallets) : 0,
    // Marge sur prix de vente : prix = coût / (1 − marge). At 10 % margin
    // the price is coût / 0,90, so the margin kept is 10 % of the price.
    advisedPriceEur: totalEur / (1 - margin / 100),
    ckPct: pct(ckEur),
    ccPct: pct(ccEur),
    cjPct: pct(cjEur),
  };
}
