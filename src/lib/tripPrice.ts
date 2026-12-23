// Pure price breakdown for the trip result (Phase 2, item 18):
// km x tariff + pallets + estimated tolls, each line visible.

export const RATE_PER_KM = 1.2;
export const RATE_PER_PALLET = 5;
export const TOLL_PER_KM = 0.12; // estimated tolls, to adjust

export interface PriceBreakdown {
  distanceKm: number;
  pallets: number;
  legCount: number;
  distanceCost: number;
  palletCost: number;
  tollCost: number;
  totalCost: number;
}

export function priceBreakdown(input: {
  distanceKm: number; // one leg
  pallets: number;
  legCount?: number;
  ratePerKm?: number;
  ratePerPallet?: number;
  tollPerKm?: number;
}): PriceBreakdown {
  const legCount = input.legCount ?? 1;
  const distanceKm = Math.max(0, input.distanceKm) * legCount;
  const distanceCost = distanceKm * (input.ratePerKm ?? RATE_PER_KM);
  const palletCost = Math.max(0, input.pallets) * (input.ratePerPallet ?? RATE_PER_PALLET) * legCount;
  const tollCost = distanceKm * (input.tollPerKm ?? TOLL_PER_KM);
  return {
    distanceKm,
    pallets: input.pallets,
    legCount,
    distanceCost,
    palletCost,
    tollCost,
    totalCost: distanceCost + palletCost + tollCost,
  };
}

/** Total mission minutes (loading -> delivered) vs pure driving. */
export function missionMinutes(departureIso: string, arrival: Date): number {
  const start = new Date(departureIso).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.round((arrival.getTime() - start) / 60000));
}
