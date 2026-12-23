export interface TripInputs {
  origin: string; destination: string; pallets: string; cartonsPerPallet: string;
  departure: string; avgSpeed: string; loadingMin: string; unloadingMin: string;
  splitBreak: boolean; useExtension: boolean; extensionsAlreadyUsed: string;
  reducedRest: boolean; reducedAlreadyUsed: string;
  /** aller-retour; absent on trips saved before the feature existed */
  roundTrip?: boolean;
}
export interface TripSummary {
  distanceKm: number; costEur: number; durationMin: number; drivingMin: number;
  breakMin: number; restMin: number; otherWorkMin: number; arrivalIso: string;
  pallets: number; cartons: number | null; co2Kg: number;
  /** distanceKm/cost/duration already cover both legs when true */
  roundTrip?: boolean;
}
export interface SavedTrip {
  id: string; name: string; savedAt: string; inputs: TripInputs; summary: TripSummary;
  route: { from: {label:string;display:string;lat:number;lon:number}; to:{label:string;display:string;lat:number;lon:number}; distanceKm:number; osrmDurationMin:number; polyline:[number,number][] };
}
export const TRIPS_KEY = "lazard-transport-saved-trips-v1";
const isNum=(v:unknown)=>typeof v==="number"&&Number.isFinite(v);
export function parseSavedTrips(raw:string|null):SavedTrip[]{
  if(!raw)return[];
  try{const data=JSON.parse(raw);if(!Array.isArray(data))return[];
    return data.filter((t:any)=>t&&typeof t.id==="string"&&typeof t.name==="string"&&t.inputs&&t.summary&&t.route&&
      typeof t.inputs.origin==="string"&&typeof t.inputs.destination==="string"&&
      isNum(t.summary.distanceKm)&&isNum(t.summary.costEur)&&isNum(t.summary.durationMin)&&
      Array.isArray(t.route.polyline));
  }catch{return[]}
}
export function loadSavedTrips(storage:Pick<Storage,"getItem">|undefined=typeof localStorage!=="undefined"?localStorage:undefined):SavedTrip[]{
  try{return parseSavedTrips(storage?.getItem(TRIPS_KEY)??null)}catch{return[]}
}
export function persistSavedTrips(trips:SavedTrip[],storage:Pick<Storage,"setItem">|undefined=typeof localStorage!=="undefined"?localStorage:undefined){
  try{storage?.setItem(TRIPS_KEY,JSON.stringify(trips.slice(0,30)))}catch{/* quota/private mode: keep in-memory state */}
}
/** Indicative Euro VI truck factor already used by Co2Calc, assuming 500 kg/pallet. */
export function estimateCo2Kg(distanceKm:number,pallets:number){return distanceKm*(pallets*0.5)*0.062}
export type CompareKey="distanceKm"|"costEur"|"durationMin"|"drivingMin"|"breakMin"|"restMin"|"co2Kg";
export function compareTrips(a:SavedTrip,b:SavedTrip){
  const lowerBetter:CompareKey[]=["distanceKm","costEur","durationMin","drivingMin","breakMin","restMin","co2Kg"];
  const winners:ObjectRecord={} as any;
  for(const k of lowerBetter){winners[k]=a.summary[k]===b.summary[k]?"tie":a.summary[k]<b.summary[k]?"a":"b"}
  return {winners,arrivalWinner:a.summary.arrivalIso===b.summary.arrivalIso?"tie":a.summary.arrivalIso<b.summary.arrivalIso?"a":"b"};
}
type ObjectRecord=Record<CompareKey,"a"|"b"|"tie">;
export function downsamplePolyline(points:[number,number][],max=240):[number,number][]{
  if(points.length<=max)return points;
  const step=(points.length-1)/(max-1);const out:[number,number][]=[];
  for(let i=0;i<max;i++)out.push(points[Math.round(i*step)]);
  return out;
}

/* Current (unsaved) trip + compare selection, restored after reload. */
export const CURRENT_TRIP_KEY = "lazard-transport-current-trip-v1";
export interface CurrentTrip {
  inputs: TripInputs;
  route: SavedTrip["route"] | null;
  compareA: string;
  compareB: string;
}
export function parseCurrentTrip(raw: string | null): CurrentTrip | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object" || !d.inputs) return null;
    const i = d.inputs;
    if (typeof i.origin !== "string" || typeof i.destination !== "string") return null;
    const route = d.route && d.route.from && d.route.to && isNum(d.route.distanceKm) && Array.isArray(d.route.polyline)
      ? d.route : null;
    return {
      inputs: {
        origin: i.origin, destination: i.destination,
        pallets: String(i.pallets ?? "6"), cartonsPerPallet: String(i.cartonsPerPallet ?? ""),
        departure: String(i.departure ?? ""), avgSpeed: String(i.avgSpeed ?? "70"),
        loadingMin: String(i.loadingMin ?? "45"), unloadingMin: String(i.unloadingMin ?? "45"),
        splitBreak: Boolean(i.splitBreak), useExtension: Boolean(i.useExtension),
        extensionsAlreadyUsed: String(i.extensionsAlreadyUsed ?? "0"),
        reducedRest: Boolean(i.reducedRest), reducedAlreadyUsed: String(i.reducedAlreadyUsed ?? "0"),
        roundTrip: Boolean(i.roundTrip),
      },
      route,
      compareA: typeof d.compareA === "string" ? d.compareA : "",
      compareB: typeof d.compareB === "string" ? d.compareB : "",
    };
  } catch { return null; }
}
export function loadCurrentTrip(storage: Pick<Storage, "getItem"> | undefined = typeof localStorage !== "undefined" ? localStorage : undefined): CurrentTrip | null {
  try { return parseCurrentTrip(storage?.getItem(CURRENT_TRIP_KEY) ?? null); } catch { return null; }
}
export function persistCurrentTrip(trip: CurrentTrip, storage: Pick<Storage, "setItem"> | undefined = typeof localStorage !== "undefined" ? localStorage : undefined) {
  try {
    const route = trip.route ? { ...trip.route, polyline: downsamplePolyline(trip.route.polyline) } : null;
    storage?.setItem(CURRENT_TRIP_KEY, JSON.stringify({ ...trip, route }));
  } catch { /* quota/private mode: keep in-memory state */ }
}
