// Dispatch simulation logic (Phase 4, item 25) — pure, testable.
// Realistic exploitant economics: approche à vide, carburant, péages
// (dont Brenner), chauffeur, usure, frais fixes — margins land in a
// believable 0–20 % band instead of the old 87 % fantasy.

export interface DispatchMissionLike {
  pickup: string;
  delivery: string;
  pallets: number;
  weightKg: number;
  distanceKm: number;
  deadlineH: number;
  rewardEur: number;
  adr?: boolean;
  tollsEur?: number; // route-specific tolls when known (e.g. Brenner)
}

export interface DispatchTruckLike {
  location: string;
  maxWeightKg: number;
  maxPallets: number;
  fuelPct: number;
  available: boolean;
  drivingHoursToday: number;
  weeklyHours: number;
  restHoursAvailable: number; // rest taken before this shift (11 normal, 9 reduced)
  adrCertified?: boolean;
}

export const DIESEL_EUR_L = 1.72;
export const AVG_SPEED_KMH = 70;

// City coordinates for approche (empty run to pickup) estimates.
// Road distance ≈ straight line × 1,25.
const CITIES: Record<string, [number, number]> = {
  "Paris": [48.86, 2.35], "Lyon": [45.76, 4.83], "Marseille": [43.3, 5.37],
  "Barcelone": [41.39, 2.17], "Munich": [48.14, 11.58], "Milan": [45.46, 9.19],
  "Lille": [50.63, 3.06], "Bruxelles": [50.85, 4.35],
  "Clermont-Ferrand": [45.78, 3.08], "Madrid": [40.42, -3.7],
  "Bordeaux": [44.84, -0.58], "Toulouse": [43.6, 1.44],
  "Strasbourg": [48.57, 7.75], "Genève": [46.2, 6.14],
  "Le Havre": [49.49, 0.11], "Rotterdam": [51.92, 4.48],
  "Hambourg": [53.55, 9.99], "Varsovie": [52.23, 21.01],
  "Nice": [43.7, 7.27], "Rome": [41.9, 12.5], "Zurich": [47.38, 8.54],
  "Sarreguemines": [49.11, 7.07], "Metz": [49.12, 6.18], "Nancy": [48.69, 6.18],
  "Forbach": [49.19, 6.9], "Saint-Avold": [49.1, 6.7],
};

/** "Munich, Allemagne" / "Munich, Germany" -> "Munich" */
export function cityOf(place: string): string {
  return place.split(",")[0].trim();
}

export function approcheKm(truckLocation: string, pickup: string): number {
  const a = CITIES[cityOf(truckLocation)];
  const b = CITIES[cityOf(pickup)];
  if (!a || !b) return cityOf(truckLocation) === cityOf(pickup) ? 0 : 120;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  const straight = 6371 * 2 * Math.asin(Math.sqrt(h));
  return Math.round(straight * 1.25);
}

export interface TripPlan {
  approcheKm: number;
  totalKm: number;
  drivingH: number;      // approche + mission driving
  breakH: number;        // 45 min per 4 h 30 block
  restDuringH: number;   // 11 h daily rests needed before delivery
  deliveryH: number;     // until goods delivered (loading + driving + breaks + rests)
  busyH: number;         // delivery + unloading + final rest when the day is used up
  fuelLitres: number;
  fuelPctAfter: number;
}

export function consumptionL100(maxWeightKg: number): number {
  return maxWeightKg >= 20000 ? 30 : maxWeightKg >= 12000 ? 26 : 22;
}
export function tankLitres(maxWeightKg: number): number {
  return maxWeightKg >= 20000 ? 400 : 300;
}

export function tripPlan(mission: DispatchMissionLike, truck: DispatchTruckLike): TripPlan {
  const appKm = approcheKm(truck.location, mission.pickup);
  const totalKm = appKm + mission.distanceKm;
  const drivingH = totalKm / AVG_SPEED_KMH;
  // Breaks: one 45-min break per completed 4 h 30 driving block,
  // counting driving already done today.
  const blocks = Math.floor((truck.drivingHoursToday + drivingH) / 4.5) -
    Math.floor(truck.drivingHoursToday / 4.5);
  const breakH = Math.max(0, blocks) * 0.75;
  // Daily rest during the trip when driving exceeds the 9 h day
  // (10 h extension twice a week is not assumed here).
  const restDuringH = Math.max(0, Math.ceil((truck.drivingHoursToday + drivingH - 9) / 9)) * 11;
  const loadingH = 1.5, unloadingH = 1;
  const deliveryH = loadingH + drivingH + breakH + restDuringH;
  const dayUsedUp = truck.drivingHoursToday + drivingH > 9;
  const busyH = deliveryH + unloadingH + (dayUsedUp ? 11 : 0);
  const fuelLitres = (totalKm * consumptionL100(truck.maxWeightKg)) / 100;
  const fuelPctAfter = Math.max(5, Math.round(truck.fuelPct - (fuelLitres / tankLitres(truck.maxWeightKg)) * 100));
  return { approcheKm: appKm, totalKm, drivingH, breakH, restDuringH, deliveryH, busyH, fuelLitres, fuelPctAfter };
}

export interface DispatchCost {
  approcheKm: number;
  fuelEur: number;
  tollsEur: number;
  driverEur: number;
  wearEur: number;      // usure / entretien / pneus
  fixedEur: number;     // frais fixes journaliers proratisés
  totalEur: number;
  profitEur: number;
  marginPct: number;    // profit / reward × 100
}

export function dispatchCost(mission: DispatchMissionLike, truck: DispatchTruckLike): DispatchCost {
  const plan = tripPlan(mission, truck);
  const fuelEur = Math.round(plan.fuelLitres * DIESEL_EUR_L);
  // Tolls: route-specific when known (Brenner…), else ~0,22 €/km loaded
  // + half rate on the empty approche.
  const tollsEur = mission.tollsEur !== undefined
    ? Math.round(mission.tollsEur + plan.approcheKm * 0.11)
    : Math.round(mission.distanceKm * 0.22 + plan.approcheKm * 0.11);
  const driverEur = Math.round((plan.drivingH + 2.5) * 24); // chargé, manutention incluse
  const wearEur = Math.round(plan.totalKm * 0.18);
  const fixedEur = Math.round(140 * Math.max(0.5, Math.ceil(plan.busyH / 24)));
  const totalEur = fuelEur + tollsEur + driverEur + wearEur + fixedEur;
  const profitEur = mission.rewardEur - totalEur;
  return {
    approcheKm: plan.approcheKm, fuelEur, tollsEur, driverEur, wearEur, fixedEur,
    totalEur, profitEur,
    marginPct: mission.rewardEur > 0 ? (profitEur / mission.rewardEur) * 100 : 0,
  };
}

export interface Compatibility {
  score: number;          // 0–100, 0 = impossible
  blocked: boolean;
  reasonsFr: string[];    // one-line explanation parts
  reasonsEn: string[];
}

/** Explained compatibility: approche, capacité, repos, carburant, ADR, délai. */
export function compatibility(mission: DispatchMissionLike, truck: DispatchTruckLike): Compatibility {
  const plan = tripPlan(mission, truck);
  const fr: string[] = [], en: string[] = [];
  let score = 100;
  let blocked = false;

  if (!truck.available) { blocked = true; fr.push("déjà en mission"); en.push("already on a mission"); }
  if (mission.weightKg > truck.maxWeightKg || mission.pallets > truck.maxPallets) {
    blocked = true; fr.push("capacité dépassée"); en.push("over capacity");
  } else {
    const fill = Math.max(mission.weightKg / truck.maxWeightKg, mission.pallets / truck.maxPallets);
    fr.push(`remplissage ${Math.round(fill * 100)} %`); en.push(`fill ${Math.round(fill * 100)}%`);
    if (fill < 0.35) score -= 15;
  }
  fr.push(plan.approcheKm === 0 ? "approche 0 km (sur place)" : `approche ${plan.approcheKm} km à vide`);
  en.push(plan.approcheKm === 0 ? "0 km empty run (on site)" : `${plan.approcheKm} km empty run`);
  score -= Math.min(35, Math.round(plan.approcheKm / 12));

  if (mission.adr) {
    if (truck.adrCertified) { fr.push("ADR ✓ chauffeur certifié"); en.push("ADR ✓ certified driver"); }
    else { blocked = true; fr.push("ADR ✕ chauffeur non certifié"); en.push("ADR ✕ driver not certified"); }
  }
  if (truck.restHoursAvailable >= 11) { fr.push("repos 11 h pris"); en.push("11 h rest taken"); }
  else { fr.push(`repos réduit ${truck.restHoursAvailable} h déjà utilisé`); en.push(`reduced ${truck.restHoursAvailable} h rest already used`); score -= 8; }

  const drivingLeft = 9 - truck.drivingHoursToday;
  if (plan.drivingH > drivingLeft && plan.restDuringH === 0) score -= 10;
  fr.push(`conduite ${plan.drivingH.toFixed(1).replace(".", ",")} h (reste ${Math.max(0, drivingLeft).toFixed(1).replace(".", ",")} h aujourd'hui)`);
  en.push(`driving ${plan.drivingH.toFixed(1)} h (${Math.max(0, drivingLeft).toFixed(1)} h left today)`);
  if (truck.weeklyHours + plan.drivingH > 56) { score -= 25; fr.push("limite hebdo 56 h dépassée"); en.push("56 h weekly limit exceeded"); }

  fr.push(`carburant ${truck.fuelPct} % → ${plan.fuelPctAfter} %`);
  en.push(`fuel ${truck.fuelPct}% → ${plan.fuelPctAfter}%`);
  if (plan.fuelPctAfter <= 15) score -= 10;

  if (plan.deliveryH > mission.deadlineH) {
    score -= 30;
    fr.push(`délai serré : livraison en ~${Math.round(plan.deliveryH)} h pour ${mission.deadlineH} h`);
    en.push(`tight deadline: delivery in ~${Math.round(plan.deliveryH)} h vs ${mission.deadlineH} h`);
  } else {
    fr.push(`délai OK (~${Math.round(plan.deliveryH)} h / ${mission.deadlineH} h)`);
    en.push(`deadline OK (~${Math.round(plan.deliveryH)} h / ${mission.deadlineH} h)`);
  }
  return { score: blocked ? 0 : Math.max(0, Math.min(100, score)), blocked, reasonsFr: fr, reasonsEn: en };
}

/** Affrètement: subcontractor hauls it, we keep a small commission. */
export function affretement(mission: DispatchMissionLike): { commissionEur: number; adminEur: number; netEur: number } {
  const commissionEur = Math.round(mission.rewardEur * 0.08);
  const adminEur = 30;
  return { commissionEur, adminEur, netEur: commissionEur - adminEur };
}

/** Fictional local clients replacing real brands (also used to migrate old saves). */
export const FICTIONAL_CLIENTS: Record<string, string> = {
  "Renault Logistics": "Atelier Mécanique de Forbach",
  "Carrefour SA": "Conserverie de la Sarre",
  "BMW Group": "Fonderie du Bassin Houiller",
  "L'Oréal": "Cosmétiques artisanaux d'Alsace",
  "Michelin": "Pneus reconditionnés de Lorraine",
  "SNCF Logistics": "Électrotechnique de Saint-Avold",
  "Ikea France": "Menuiserie du Bassin",
  "Total Energies": "Huiles et lubrifiants de l'Est",
  "Airbus": "Aérostructures de Moselle",
  "Danone": "Laiterie coopérative de la Sarre",
  "Bouygues": "Matériel BTP de Freyming",
  "Société Générale": "Équipements de bureau de Metz",
  "Siemens": "Automatismes de Sarreguemines",
  "Amazon": "Distribution locale de l'Est",
  "Decathlon": "Articles de sport du Grand Est",
  "Nestlé": "Agroalimentaire de Lorraine",
};

/** English country names from old saves -> French. */
export const FRENCH_PLACES: Record<string, string> = {
  "Germany": "Allemagne", "Italy": "Italie", "Spain": "Espagne",
  "Belgium": "Belgique", "Switzerland": "Suisse", "Netherlands": "Pays-Bas",
  "Poland": "Pologne", "Barcelona": "Barcelone", "Brussels": "Bruxelles",
  "Geneva": "Genève", "Hamburg": "Hambourg", "Warsaw": "Varsovie", "Rome": "Rome",
};

export function frenchPlace(place: string): string {
  let out = place;
  for (const [en, fr] of Object.entries(FRENCH_PLACES)) out = out.replace(en, fr);
  if (!out.includes(",")) out = `${out}, France`;
  return out;
}
