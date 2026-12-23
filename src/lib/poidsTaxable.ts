// Poids taxable / chargeable weight (Phase 5, item 28 tool page).
// Volumetric weight = volume (cm³) / divisor; chargeable = max(real,
// volumetric). Divisors: 6000 air (IATA), 5000 road groupage, 4000 sea
// (1 m³ = 1000 kg equivalence via cm³/4000 is NOT used at sea — sea uses
// UP = max(tonnes, m³); keep 6000/5000 only, the exercise rule wins).

export interface PoidsTaxableInput {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  quantity: number;
  realWeightKg: number; // total real weight of the shipment
  divisor: number; // 6000 air, 5000 road
}

export interface PoidsTaxableResult {
  volumeM3: number;
  volumetricKg: number;
  realKg: number;
  taxableKg: number;
  basis: "reel" | "volumetrique";
}

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function poidsTaxable(input: PoidsTaxableInput): PoidsTaxableResult {
  const qty = Math.max(0, Math.round(pos(input.quantity)));
  const volumeCm3 = pos(input.lengthCm) * pos(input.widthCm) * pos(input.heightCm) * qty;
  const divisor = pos(input.divisor) || 6000;
  const volumetricKg = volumeCm3 / divisor;
  const realKg = pos(input.realWeightKg);
  const taxableKg = Math.max(realKg, volumetricKg);
  return {
    volumeM3: volumeCm3 / 1_000_000,
    volumetricKg,
    realKg,
    taxableKg,
    basis: volumetricKg > realKg ? "volumetrique" : "reel",
  };
}
