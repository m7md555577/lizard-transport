import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, ZoomControl } from "react-leaflet";
import { useSearch } from "wouter";
import { fmtNum } from "@/lib/format";
import Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AlertCircle, ArrowRight, BedDouble, Calculator, CheckCircle2, Clock3,
  Coffee, Copy, FileText, Link2, FolderOpen, Forklift, Loader2, MapPin, Package, Printer, Route, Save, Scale, Ship, Trash2, Truck,
} from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import Incoterms from "@/pages/Incoterms";
import { SectionBar, SectionHub, triText, type HubSection } from "@/components/SectionHub";
import { resolveTransportSection, type TransportSection } from "@/lib/sections";
import TripSimulation from "@/components/TripSimulation";
const WorldShippingMap = lazy(() => import("@/components/WorldShippingMap"));
const DashboardModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.DashboardModule })));
const SuiviModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.SuiviModule })));
const TourneesModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.TourneesModule })));
const FlotteModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.FlotteModule })));
const RentabiliteModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.RentabiliteModule })));
import { compareTrips, downsamplePolyline, estimateCo2Kg, loadCurrentTrip, loadSavedTrips, persistCurrentTrip, persistSavedTrips, type SavedTrip } from "@/lib/trips";
import { missionMinutes, priceBreakdown, RATE_PER_KM, RATE_PER_PALLET, TOLL_PER_KM } from "@/lib/tripPrice";
import { scenarioCompare, encodeTripShare, decodeTripShare } from "@/lib/scenario";
import { buildSchedule, type Block, type BlockType, type Schedule } from "@/lib/driverPlan";
import { pointAlongPolyline, routeStops } from "@/lib/visuals";

/*
 * Unified Transport experience.
 * One shared trip state feeds the four former tools:
 *   Calculator (cost) + Distance (route) + Driver (schedule) + Tracking (milestones/map).
 * Geocoding: Nominatim (OpenStreetMap). Routing: OSRM. Map: Leaflet.
 */

delete (Leaflet.Icon.Default.prototype as any)._getIconUrl;
Leaflet.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});



type Tri = { en: string; fr: string; ar: string };
const pick = (lang: Lang, t: Tri) => (lang === "ar" ? t.ar : lang === "en" ? t.en : t.fr);
const tri = (en: string, fr: string, ar: string): Tri => ({ en, fr, ar });

interface Place { label: string; display: string; lat: number; lon: number }
interface RouteResult {
  from: Place; to: Place;
  distanceKm: number; osrmDurationMin: number;
  polyline: [number, number][];
}


async function geocode(address: string): Promise<Place> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;
  const res = await fetch(url, { headers: { "Accept-Language": "fr,en" } });
  if (!res.ok) throw new Error("geocode");
  const data = await res.json();
  if (!data?.length) throw new Error(`notfound:${address}`);
  return { label: address, display: data[0].display_name, lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
}

async function getRoute(from: Place, to: Place): Promise<RouteResult> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("route");
  const data = await res.json();
  if (data.code !== "Ok" || !data.routes?.length) throw new Error("noroute");
  const r = data.routes[0];
  return {
    from, to,
    distanceKm: Math.round(r.distance / 1000),
    osrmDurationMin: Math.round(r.duration / 60),
    polyline: r.geometry.coordinates.map(([lon, lat]: number[]) => [lat, lon] as [number, number]),
  };
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length >= 2) map.fitBounds(Leaflet.latLngBounds(points), { padding: [40, 40] });
  }, [points, map]);
  return null;
}

const fmtDur = (min: number) => {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h${String(m % 60).padStart(2, "0")}` : `${m} min`;
};
const fmtDateTime = (d: Date, lang: Lang) =>
  d.toLocaleString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", {
    weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  });
const fmtTime = (d: Date, lang: Lang) =>
  d.toLocaleTimeString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", { hour: "2-digit", minute: "2-digit", hour12: false });
const fmtDay = (d: Date, lang: Lang) =>
  d.toLocaleDateString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long" });

const SECTIONS: HubSection<TransportSection>[] = [
  {
    id: "incoterms", icon: FileText, featured: true,
    label: tri("Incoterms table", "Table des Incoterms", "جدول الإنكوترمز"),
    description: tri("The 11 rules, who pays what, risk transfer and the simulator.", "Les 11 règles, qui paie quoi, le transfert de risque et le simulateur.", "القواعد الـ11، من يدفع ماذا، انتقال المخاطر والمحاكاة."),
  },
  {
    id: "trajet", icon: Route,
    label: tri("Trip, distance & price", "Trajet, distance et prix", "الرحلة والمسافة والسعر"),
    description: tri("Origin, destination, pallets and departure — then distance, price, profitability, route map and tracking in one flow.", "Départ, destination, palettes et heure de départ — puis distance, prix, rentabilité, carte du trajet et suivi dans un seul parcours.", "الانطلاق والوجهة والمنصات ووقت الانطلاق — ثم المسافة والسعر والربحية وخريطة المسار والتتبع في مسار واحد."),
  },
  {
    id: "chauffeur", icon: Truck,
    label: tri("Driver schedule", "Planning chauffeur", "جدول السائق"),
    description: tri("Driving, breaks and daily rest, route optimisation and the vehicle fleet.", "Conduite, pauses et repos journalier, optimisation des tournées et flotte de véhicules.", "القيادة والاستراحات والراحة اليومية، تحسين المسارات وأسطول المركبات."),
  },
  {
    id: "monde", icon: Ship,
    label: tri("World shipping map", "Carte mondiale maritime", "خريطة الشحن العالمية"),
    description: tri("Ports, canals and sea routes — tap a point to learn.", "Ports, canaux et routes maritimes — touchez un point pour apprendre.", "الموانئ والقنوات والطرق البحرية — اضغط نقطة لتتعلم."),
  },
  {
    id: "sauvegardes", icon: FolderOpen,
    label: tri("Saved & compare", "Sauvegardés et comparer", "المحفوظة والمقارنة"),
    description: tri("Save trips in this browser and compare two of them.", "Sauvegarder des trajets dans ce navigateur et en comparer deux.", "حفظ الرحلات في هذا المتصفح ومقارنة رحلتين."),
  },
];

function sectionFromUrl(): TransportSection | null {
  const params = new URLSearchParams(window.location.search);
  const section = params.get("section") ?? params.get("tab");
  if (section === "pro") {
    // Old grouped links: each module now lives in its related section.
    const byModule: Record<string, TransportSection> = {
      suivi: "suivi", tournees: "chauffeur", flotte: "chauffeur",
      rentabilite: "prix", documents: "incoterms", // handled by redirect below
    };
    return byModule[params.get("module") ?? ""] ?? null; // dashboard = overview
  }
  return resolveTransportSection(section);
}

function defaultDeparture(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(6, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Transport() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, tri(en, fr, ar));

  // One shared trip state for distance + cost + driver + tracking.
  // Restored from localStorage so the current trip survives a reload.
  const [restored] = useState(loadCurrentTrip);
  const ri = restored?.inputs;
  const [origin, setOrigin] = useState(ri?.origin ?? "");
  const [destination, setDestination] = useState(ri?.destination ?? "");
  const [pallets, setPallets] = useState(ri?.pallets ?? "6");
  const [cartonsPerPallet, setCartonsPerPallet] = useState(ri?.cartonsPerPallet ?? "");
  const [departure, setDeparture] = useState(ri?.departure || defaultDeparture());
  const [avgSpeed, setAvgSpeed] = useState(ri?.avgSpeed ?? "70");
  const [loadingMin, setLoadingMin] = useState(ri?.loadingMin ?? "45");
  const [unloadingMin, setUnloadingMin] = useState(ri?.unloadingMin ?? "45");
  const [splitBreak, setSplitBreak] = useState(ri?.splitBreak ?? false);
  const [useExtension, setUseExtension] = useState(ri?.useExtension ?? false);
  const [extensionsAlreadyUsed, setExtensionsAlreadyUsed] = useState(ri?.extensionsAlreadyUsed ?? "0");
  const [reducedRest, setReducedRest] = useState(ri?.reducedRest ?? false);
  const [reducedAlreadyUsed, setReducedAlreadyUsed] = useState(ri?.reducedAlreadyUsed ?? "0");
  const [roundTrip, setRoundTrip] = useState(ri?.roundTrip ?? false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(restored?.route ?? null);
  const [activeSection, setActiveSection] = useState<TransportSection | null>(sectionFromUrl);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>(() => loadSavedTrips());
  const [tripName, setTripName] = useState("");
  const [compareA, setCompareA] = useState(restored?.compareA ?? "");
  const [compareB, setCompareB] = useState(restored?.compareB ?? "");
  const [copied, setCopied] = useState(false);

  // Persist current trip + compare selection (inputs, route, A/B).
  useEffect(() => {
    persistCurrentTrip({
      inputs: { origin, destination, pallets, cartonsPerPallet, departure, avgSpeed, loadingMin, unloadingMin, splitBreak, useExtension, extensionsAlreadyUsed, reducedRest, reducedAlreadyUsed, roundTrip },
      route, compareA, compareB,
    });
  }, [origin, destination, pallets, cartonsPerPallet, departure, avgSpeed, loadingMin, unloadingMin, splitBreak, useExtension, extensionsAlreadyUsed, reducedRest, reducedAlreadyUsed, roundTrip, route, compareA, compareB]);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [suiviView, setSuiviView] = useState<"trajet" | "flotte">("trajet");

  // Direct links (?section=...) open that subsection; no section = the hub.
  // Also react to in-app navigation that only changes the query string
  // (billemax "Voir le tableau" while already on /transport).
  const searchString = useSearch();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Shareable trip link (?partage=1&…): restore inputs AND the computed
    // route result, no new geocoding/routing call needed.
    const shared = decodeTripShare(params);
    if (shared) {
      setOrigin(shared.origin); setDestination(shared.destination);
      setPallets(shared.pallets); setCartonsPerPallet(shared.cartonsPerPallet);
      if (shared.departure) setDeparture(shared.departure);
      setAvgSpeed(shared.avgSpeed); setLoadingMin(shared.loadingMin); setUnloadingMin(shared.unloadingMin);
      setSplitBreak(shared.splitBreak); setUseExtension(shared.useExtension);
      setExtensionsAlreadyUsed(shared.extensionsAlreadyUsed);
      setReducedRest(shared.reducedRest); setReducedAlreadyUsed(shared.reducedAlreadyUsed);
      setRoundTrip(shared.roundTrip);
      if (shared.route) {
        setRoute({
          from: { ...shared.route.from, display: shared.route.from.label },
          to: { ...shared.route.to, display: shared.route.to.label },
          distanceKm: shared.route.distanceKm,
          osrmDurationMin: shared.route.osrmDurationMin,
          polyline: [[shared.route.from.lat, shared.route.from.lon], [shared.route.to.lat, shared.route.to.lon]],
        });
      }
      setActiveSection(shared.route ? "prix" : "trajet");
      return undefined;
    }
    // Old documents links now land in the Documents area (Logistique).
    if (params.get("section") === "documents" || params.get("module") === "documents") {
      window.location.replace("/logistique?section=documents#logistique-documents");
      return undefined;
    }
    // billemax slot-filling pre-fill: ?section=trajet&from=…&to=…&pallets=N
    // fills the form; the user still presses "Calculer" (no auto route call).
    const fromParam = params.get("from");
    const toParam = params.get("to");
    const palletsParam = params.get("pallets");
    if (fromParam) setOrigin(fromParam);
    if (toParam) setDestination(toParam);
    if (palletsParam && /^\d{1,3}$/.test(palletsParam)) setPallets(palletsParam);
    const next = sectionFromUrl();
    setActiveSection(next);
    if (!next) return undefined;
    const timers = [60, 300, 700].map(ms => setTimeout(() => {
      document.getElementById(`transport-${next}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [searchString]);

  // Trip state lives in this component, so switching subsections never loses it.
  const goToSection = (id: TransportSection | null) => {
    setActiveSection(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("section", id);
    else url.searchParams.delete("section");
    url.searchParams.delete("tab");
    url.hash = id === "incoterms" ? "transport-incoterms" : "";
    window.history.pushState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const num = (v: string) => Number(v.replace(",", "."));
  const validation: string[] = [];
  if (!origin.trim()) validation.push(L("Enter the origin.", "Saisissez le lieu de départ.", "أدخل مكان الانطلاق."));
  if (!destination.trim()) validation.push(L("Enter the destination.", "Saisissez la destination.", "أدخل الوجهة."));
  if (!(num(pallets) > 0)) validation.push(L("Pallets must be at least 1.", "Le nombre de palettes doit être au moins 1.", "عدد المنصات يجب أن يكون 1 على الأقل."));
  if (cartonsPerPallet.trim() && !(num(cartonsPerPallet) > 0)) validation.push(L("Cartons per pallet must be positive.", "Les cartons par palette doivent être positifs.", "عدد الكراتين لكل منصة يجب أن يكون موجبًا."));
  if (!departure || Number.isNaN(new Date(departure).getTime())) validation.push(L("Choose a departure date and time.", "Choisissez une date et une heure de départ.", "اختر تاريخ ووقت الانطلاق."));
  if (!(num(avgSpeed) >= 20 && num(avgSpeed) <= 90)) validation.push(L("Average speed must be between 20 and 90 km/h.", "La vitesse moyenne doit être entre 20 et 90 km/h.", "السرعة المتوسطة يجب أن تكون بين 20 و90 كم/س."));
  if (!(Number.isInteger(num(loadingMin)) && num(loadingMin) >= 0 && num(loadingMin) <= 480)) validation.push(L("Loading time: 0 to 480 minutes.", "Chargement : 0 à 480 minutes.", "التحميل: من 0 إلى 480 دقيقة."));
  if (!(Number.isInteger(num(unloadingMin)) && num(unloadingMin) >= 0 && num(unloadingMin) <= 480)) validation.push(L("Unloading time: 0 to 480 minutes.", "Déchargement : 0 à 480 minutes.", "التفريغ: من 0 إلى 480 دقيقة."));
  if (useExtension && !(num(extensionsAlreadyUsed) >= 0 && num(extensionsAlreadyUsed) <= 2))
    validation.push(L("10h extensions already used this week: 0, 1 or 2.", "Extensions à 10 h déjà utilisées cette semaine : 0, 1 ou 2.", "تمديدات 10 ساعات المستخدمة هذا الأسبوع: 0 أو 1 أو 2."));
  if (useExtension && num(extensionsAlreadyUsed) >= 2)
    validation.push(L("Both 10h extensions are already used this week: the daily limit stays 9h.", "Les deux extensions à 10 h sont déjà utilisées cette semaine : la limite reste 9 h.", "استُخدم التمديدان هذا الأسبوع: يبقى الحد 9 ساعات."));
  if (reducedRest && !(num(reducedAlreadyUsed) >= 0 && num(reducedAlreadyUsed) <= 3))
    validation.push(L("Reduced daily rests already taken: 0 to 3.", "Repos journaliers réduits déjà pris : 0 à 3.", "الراحات اليومية المخفّضة المأخوذة: من 0 إلى 3."));
  if (reducedRest && num(reducedAlreadyUsed) >= 3)
    validation.push(L("3 reduced daily rests already taken since the last weekly rest: the next daily rest must be the regular 11h.", "3 repos journaliers réduits déjà pris depuis le dernier repos hebdomadaire : le prochain repos journalier doit être le repos normal de 11 h.", "أُخذت 3 راحات مخفّضة منذ آخر راحة أسبوعية: الراحة التالية يجب أن تكون 11 ساعة."));

  const canSubmit = validation.length === 0 && !loading;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setLoading(true); setError(null);
    try {
      const [from, to] = await Promise.all([geocode(origin.trim()), geocode(destination.trim())]);
      setRoute(await getRoute(from, to));
      requestAnimationFrame(() => goToSection("prix"));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg.startsWith("notfound:")
        ? L(`Address not found: "${msg.slice(9)}". Try a city name, e.g. "Sarreguemines, France".`,
            `Adresse introuvable : « ${msg.slice(9)} ». Essayez un nom de ville, ex. « Sarreguemines, France ».`,
            `العنوان غير موجود: "${msg.slice(9)}". جرّب اسم مدينة.`)
        : L("The route could not be calculated. Check the addresses and your connection, then try again.",
            "L'itinéraire n'a pas pu être calculé. Vérifiez les adresses et votre connexion, puis réessayez.",
            "تعذّر حساب المسار. تحقق من العناوين والاتصال ثم حاول مجددًا."));
    } finally {
      setLoading(false);
    }
  };

  const schedule = useMemo<Schedule | null>(() => {
    if (!route || validation.length) return null;
    return buildSchedule({
      start: new Date(departure),
      distanceKm: route.distanceKm,
      avgSpeedKmh: num(avgSpeed),
      loadingMin: Math.round(num(loadingMin)),
      unloadingMin: Math.round(num(unloadingMin)),
      splitBreak,
      useExtension,
      extensionsAlreadyUsed: Math.round(num(extensionsAlreadyUsed) || 0),
      reducedRest,
      reducedAlreadyUsed: Math.round(num(reducedAlreadyUsed) || 0),
      roundTrip,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, departure, avgSpeed, loadingMin, unloadingMin, splitBreak, useExtension, extensionsAlreadyUsed, reducedRest, reducedAlreadyUsed, roundTrip, validation.length]);

  const palletCount = Math.max(0, Math.round(num(pallets) || 0));
  const cartons = cartonsPerPallet.trim() ? Math.round(num(cartonsPerPallet) || 0) : null;
  const legCount = roundTrip ? 2 : 1;
  const price = priceBreakdown({ distanceKm: route?.distanceKm ?? 0, pallets: palletCount, legCount });
  const totalDistanceKm = price.distanceKm;
  const distanceCost = price.distanceCost;
  const palletCost = price.palletCost;
  const tollCost = price.tollCost;
  const totalCost = price.totalCost;
  const missionMin = schedule ? missionMinutes(departure, schedule.arrival) : 0;
  const money = (v: number) => v.toLocaleString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", { style: "currency", currency: "EUR" });

  const copySummary = async () => {
    if (!route || !schedule) return;
    const lines = [
      `${route.from.label} → ${route.to.label}${roundTrip ? ` → ${route.from.label}` : ""}`,
      `${L("Mission", "Mission", "المهمة")} ${fmtDur(missionMin)} · ${L("driving", "conduite", "قيادة")} ${fmtDur(schedule.drivingMin)} · ${L("arrival", "arrivée", "الوصول")} ${fmtDateTime(schedule.arrival, lang)}`,
      `${totalDistanceKm} km · ${palletCount} ${L("pallets", "palettes", "منصة")}`,
      `${L("Distance", "Distance", "المسافة")} : ${money(distanceCost)} · ${L("Pallets", "Palettes", "المنصات")} : ${money(palletCost)} · ${L("Estimated tolls", "Péages estimés", "رسوم الطرق التقديرية")} : ${money(tollCost)}`,
      `${L("Estimated total (excl. tax)", "Total estimé (HT)", "المجموع التقديري")} : ${money(totalCost)}`,
      "Lazard Transport",
    ];
    try { await navigator.clipboard.writeText(lines.join("\n")); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* clipboard unavailable */ }
  };
  const [linkCopied, setLinkCopied] = useState(false);
  const copyShareLink = async () => {
    if (!route) return;
    const path = encodeTripShare({
      origin, destination, pallets, cartonsPerPallet, departure, avgSpeed, loadingMin, unloadingMin,
      splitBreak, useExtension, extensionsAlreadyUsed, reducedRest, reducedAlreadyUsed, roundTrip,
      route: { distanceKm: route.distanceKm, osrmDurationMin: route.osrmDurationMin,
        from: { label: route.from.label, lat: route.from.lat, lon: route.from.lon },
        to: { label: route.to.label, lat: route.to.lat, lon: route.to.lon } },
    });
    try { await navigator.clipboard.writeText(`${window.location.origin}${path}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2500); } catch { /* clipboard unavailable */ }
  };
  const scenarios = route ? scenarioCompare({
    distanceKm: route.distanceKm, pallets: palletCount,
    avgSpeedKmh: num(avgSpeed) || 70, loadingMin: Math.round(num(loadingMin) || 0), unloadingMin: Math.round(num(unloadingMin) || 0),
  }) : [];
  const co2Kg = route ? estimateCo2Kg(totalDistanceKm, palletCount) : 0;
  const updateSaved = (next: SavedTrip[]) => { setSavedTrips(next); persistSavedTrips(next); };
  const saveCurrentTrip = () => {
    if (!route || !schedule) return;
    const fallback = roundTrip ? `${route.from.label} ⇄ ${route.to.label}` : `${route.from.label} → ${route.to.label}`;
    const trip: SavedTrip = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: tripName.trim() || fallback,
      savedAt: new Date().toISOString(),
      inputs: { origin, destination, pallets, cartonsPerPallet, departure, avgSpeed, loadingMin, unloadingMin, splitBreak, useExtension, extensionsAlreadyUsed, reducedRest, reducedAlreadyUsed, roundTrip },
      summary: {
        distanceKm: totalDistanceKm, costEur: totalCost, roundTrip,
        durationMin: Math.round((schedule.arrival.getTime() - new Date(departure).getTime()) / 60000),
        drivingMin: schedule.drivingMin, breakMin: schedule.breakMin, restMin: schedule.restMin,
        otherWorkMin: schedule.otherWorkMin, arrivalIso: schedule.arrival.toISOString(),
        pallets: palletCount, cartons: cartons ? palletCount * cartons : null, co2Kg,
      },
      route: { ...route, polyline: downsamplePolyline(route.polyline) },
    };
    updateSaved([trip, ...savedTrips].slice(0, 30));
    setTripName("");
    setSaveMessage(L("Trip saved in this browser.", "Trajet sauvegardé dans ce navigateur.", "حُفظت الرحلة في هذا المتصفح."));
  };
  const loadTrip = (trip: SavedTrip) => {
    const i = trip.inputs;
    setOrigin(i.origin); setDestination(i.destination); setPallets(i.pallets); setCartonsPerPallet(i.cartonsPerPallet);
    setDeparture(i.departure); setAvgSpeed(i.avgSpeed); setLoadingMin(i.loadingMin); setUnloadingMin(i.unloadingMin);
    setSplitBreak(i.splitBreak); setUseExtension(i.useExtension); setExtensionsAlreadyUsed(i.extensionsAlreadyUsed);
    setReducedRest(i.reducedRest); setReducedAlreadyUsed(i.reducedAlreadyUsed); setRoundTrip(Boolean(i.roundTrip));
    setRoute(trip.route); setError(null);
    setSaveMessage(L(`Loaded “${trip.name}”.`, `« ${trip.name} » chargé.`, `تم تحميل «${trip.name}».`));
    goToSection("prix");
  };
  const duplicateTrip = (trip: SavedTrip) => updateSaved([{ ...trip, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: `${trip.name} (${L("copy", "copie", "نسخة")})`, savedAt: new Date().toISOString() }, ...savedTrips].slice(0, 30));
  const deleteTrip = (id: string) => { updateSaved(savedTrips.filter(t => t.id !== id)); if (compareA === id) setCompareA(""); if (compareB === id) setCompareB(""); };
  const comparedA = savedTrips.find(t => t.id === compareA);
  const comparedB = savedTrips.find(t => t.id === compareB);
  const comparison = comparedA && comparedB && comparedA.id !== comparedB.id ? compareTrips(comparedA, comparedB) : null;

  const blockLabel = (b: Block): { title: string; detail: string } => {
    switch (b.type) {
      case "loading": return {
        title: b.leg === 2
          ? L("Return loading (other work)", "Chargement retour (autre tâche)", "تحميل العودة (عمل آخر)")
          : L("Loading (other work)", "Chargement (autre tâche)", "التحميل (عمل آخر)"),
        detail: b.leg === 2
          ? L("Same loading time as outbound, reused for the return leg. Other work: does not reset the 4h30 counter.", "Même temps de chargement qu'à l'aller, réutilisé pour le retour. Autre tâche : ne remet pas le compteur 4 h 30 à zéro.", "نفس وقت التحميل في الذهاب، يُعاد استعماله للعودة. عمل آخر: لا يعيد عدّاد 4س30 إلى الصفر.")
          : L("Counts in the day's amplitude, not as driving; does not reset the 4h30 counter.", "Compte dans l'amplitude de la journée, pas comme conduite ; ne remet pas le compteur 4 h 30 à zéro.", "يُحسب في مدة اليوم لا كقيادة، ولا يعيد عدّاد 4س30 إلى الصفر."),
      };
      case "unloading": return {
        title: roundTrip && b.leg === 1
          ? L("Unloading at destination (other work)", "Déchargement à destination (autre tâche)", "التفريغ في الوجهة (عمل آخر)")
          : roundTrip
            ? L("Final unloading back at origin (other work)", "Déchargement final au retour (autre tâche)", "التفريغ النهائي عند العودة (عمل آخر)")
            : L("Unloading (other work)", "Déchargement (autre tâche)", "التفريغ (عمل آخر)"),
        detail: roundTrip && b.leg === 1
          ? L("Arrival at destination. Break/rest, return loading and the drive back follow in the same timeline.", "Arrivée à destination. Pause/repos, chargement retour et conduite retour suivent dans le même planning.", "الوصول إلى الوجهة. تليها الاستراحة/الراحة وتحميل العودة والقيادة عودة في نفس الجدول.")
          : L("End of the trip after unloading.", "Fin du trajet après le déchargement.", "نهاية الرحلة بعد التفريغ."),
      };
      case "drive": return {
        title: `${roundTrip ? (b.leg === 2 ? L("Return driving", "Conduite retour", "قيادة العودة") : L("Outbound driving", "Conduite aller", "قيادة الذهاب")) : L("Driving", "Conduite", "قيادة")} ${fmtDur(b.minutes)}`,
        detail: `≈ ${b.km} km ${L("at", "à", "بسرعة")} ${num(avgSpeed)} km/h${route ? ` · ${b.leg === 2 ? route.to.label : route.from.label} → ${b.leg === 2 ? route.from.label : route.to.label}` : ""}`,
      };
      case "break": return {
        title: b.splitPart
          ? `${L("Split break", "Pause fractionnée", "استراحة مقسّمة")} ${b.splitPart}/2 — ${b.minutes} min`
          : `${L("Break", "Pause", "استراحة")} — 45 min`,
        detail: b.splitPart === 1
          ? L("First part (at least 15 min). A second part of at least 30 min must follow before exceeding 4h30 of driving.", "Première partie (au moins 15 min). Une deuxième partie d'au moins 30 min doit suivre avant de dépasser 4 h 30 de conduite.", "الجزء الأول (15 دقيقة على الأقل). يجب أن يتبعه جزء ثانٍ لا يقل عن 30 دقيقة قبل تجاوز 4س30 قيادة.")
          : b.turnaround
            ? L("Break at the destination before the return leg: outbound + return driving would exceed 4h30, and a 45 min break at destination resets the counter (Reg. 561/2006).", "Pause à destination avant le retour : aller + retour dépasseraient 4 h 30 de conduite, et une pause de 45 min à destination remet le compteur à zéro (règlement 561/2006).", "استراحة في الوجهة قبل العودة: قيادة الذهاب + العودة ستتجاوز 4س30، واستراحة 45 دقيقة في الوجهة تعيد العدّاد إلى الصفر (اللائحة 561/2006).")
            : L("Mandatory after 4h30 of driving (Reg. 561/2006).", "Obligatoire après 4 h 30 de conduite (règlement 561/2006).", "إلزامية بعد 4س30 من القيادة (اللائحة 561/2006)."),
      };
      case "rest": return {
        title: b.reduced
          ? L("Reduced daily rest — 9h", "Repos journalier réduit — 9 h", "راحة يومية مخفّضة — 9 ساعات")
          : L("Daily rest — 11h", "Repos journalier — 11 h", "راحة يومية — 11 ساعة"),
        detail: b.reduced
          ? L("Reduced rest: at most 3 between two weekly rests. No compensation is due for a reduced daily rest itself.", "Repos réduit : au maximum 3 entre deux repos hebdomadaires. Aucune compensation n'est due pour le repos journalier réduit lui-même.", "راحة مخفّضة: 3 كحد أقصى بين راحتين أسبوعيتين. لا تعويض مستحق عن الراحة اليومية المخفّضة نفسها.")
          : b.turnaround
            ? L("Daily rest at the destination before the return leg (daily driving/amplitude limit reached). The return starts after this rest.", "Repos journalier à destination avant le retour (limite de conduite/amplitude journalière atteinte). Le retour commence après ce repos.", "راحة يومية في الوجهة قبل العودة (بلغ حد القيادة/مدة اليوم). تبدأ العودة بعد هذه الراحة.")
            : L("Regular daily rest. The next day starts after these 11h.", "Repos journalier normal. La journée suivante commence après ces 11 h.", "راحة يومية عادية. يبدأ اليوم التالي بعد هذه الساعات الـ11."),
      };
    }
  };

  const blockStyle: Record<BlockType, string> = {
    loading: "border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#1e293b]",
    drive: "border-[#1e3a8a]/30 bg-[#1e3a8a]/5 dark:border-[#1e3a8a]/50 dark:bg-[#1e3a8a]/15",
    break: "border-[#162c66]/40 bg-[#162c66]/5 dark:border-[#f39c12]/50 dark:bg-[#2f54b8]/10",
    rest: "border-[#0f172a]/25 bg-[#e6f0ff]/70 dark:border-[#e6f0ff]/30 dark:bg-[#334155]",
    unloading: "border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#1e293b]",
  };
  const blockIcon: Record<BlockType, React.ReactNode> = {
    loading: <Forklift className="h-5 w-5 text-[#1e3a8a] dark:text-[#f4c06a]" />,
    drive: <Truck className="h-5 w-5 text-[#1e3a8a] dark:text-[#e6f0ff]" />,
    break: <Coffee className="h-5 w-5 text-[#162c66]" />,
    rest: <BedDouble className="h-5 w-5 text-[#0f172a] dark:text-[#e6f0ff]" />,
    unloading: <Package className="h-5 w-5 text-[#1e3a8a] dark:text-[#f4c06a]" />,
  };

  const inputCls = "w-full rounded-xl border border-[#e2e8f0] bg-[#ffffff] px-4 py-3 text-sm text-[#0f172a] outline-none placeholder:text-[#64748b] focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#0f1117] dark:text-[#f8fafc]";
  const labelCls = "mb-1.5 block text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]";
  const cardCls = "rounded-2xl bg-[#ffffff] p-6 shadow-sm ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]";

  // Break/rest stops at their real position along the searched route
  // (cumulative driving km -> fraction of the polyline), matching the
  // timeline blocks one-to-one.
  const stopMarkers = route && schedule
    ? routeStops(schedule.blocks.map(b => ({ type: b.type, minutes: b.minutes, km: b.km, leg: b.leg })), totalDistanceKm)
        .map(stop => ({ stop, block: schedule.blocks[stop.blockIndex], pos: pointAlongPolyline(route.polyline, stop.fraction) }))
        .filter((x): x is typeof x & { pos: [number, number] } => Boolean(x.pos))
    : [];
  const stopIcon = (type: "break" | "rest") => Leaflet.divIcon({
    className: "",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${type === "break" ? "#f39c12" : "#162c66"};color:#fff;font-size:15px;font-weight:700;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,.45)">${type === "break" ? "☕" : "☾"}</div>`,
    iconSize: [30, 30], iconAnchor: [15, 15],
  });

  const blockPlace = (b: Block): string => {
    if (!route) return "";
    const stop = stopMarkers.find(x => schedule?.blocks[x.stop.blockIndex] === b);
    switch (b.type) {
      case "loading": return b.leg === 2 ? route.to.label : route.from.label;
      case "unloading": return b.leg === 2 ? route.from.label : route.to.label;
      case "drive": return b.leg === 2 ? `${route.to.label} → ${route.from.label}` : `${route.from.label} → ${route.to.label}`;
      case "break":
      case "rest":
        return b.turnaround
          ? route.to.label
          : `${L("on the route after", "sur l'itinéraire après", "على المسار بعد")} ≈ ${stop?.stop.drivenKm ?? "?"} km`;
    }
  };

  const milestones = schedule ? [
    { label: L("Loading starts", "Début du chargement", "بدء التحميل"), at: schedule.blocks[0]?.start ?? new Date(departure), done: true },
    { label: L("Departure after loading", "Départ après chargement", "الانطلاق بعد التحميل"), at: schedule.blocks.find(b => b.type === "drive")?.start, done: true },
    ...schedule.blocks.filter(b => b.type === "break" || b.type === "rest").map(b => ({
      label: b.type === "break" ? L("Break", "Pause", "استراحة") : L("Daily rest", "Repos journalier", "راحة يومية"),
      at: b.start, done: false,
    })),
    ...(roundTrip ? [
      { label: L("Arrival at destination (unloading finished)", "Arrivée à destination (déchargement terminé)", "الوصول إلى الوجهة (انتهى التفريغ)"), at: schedule.destinationArrival, done: false },
      { label: L("Return departure (after turnaround + return loading)", "Départ retour (après pause/repos et chargement retour)", "انطلاق العودة (بعد الاستراحة/الراحة وتحميل العودة)"), at: schedule.blocks.find(b => b.leg === 2 && b.type === "drive")?.start, done: false },
      { label: L("Back at origin (final unloading finished)", "Retour au départ (déchargement final terminé)", "العودة إلى الانطلاق (انتهى التفريغ النهائي)"), at: schedule.arrival, done: false },
    ] : [
      { label: L("Arrival (before unloading)", "Arrivée (avant déchargement)", "الوصول (قبل التفريغ)"), at: [...schedule.blocks].reverse().find(b => b.type === "drive")?.end, done: false },
      { label: L("Delivered (unloading finished)", "Livré (déchargement terminé)", "تم التسليم (انتهى التفريغ)"), at: schedule.arrival, done: false },
    ]),
  ] : [];
  // Suivi list in chronological order (breaks/rests interleave with
  // arrival / return departure / back-at-origin on a round trip).
  milestones.sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));

  return (
    <div className="pb-4">
      {/* Header + section navigation */}
      <div className="border-b border-[#e2e8f0] bg-[#e6f0ff] dark:border-[#334155] dark:bg-[#1e293b]">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-10">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">Lazard Transport</p>
          <h1 className="text-4xl font-bold text-[#0f172a] dark:text-[#f8fafc] md:text-5xl">{L("Transport", "Transport", "النقل")}</h1>
          <p className="mt-3 max-w-3xl text-lg text-[#4b5563] dark:text-[#cbd5e1]">
            {L("Choose a subsection below. Only the part you open is displayed, and your trip information is kept when you switch between subsections.",
               "Choisissez une sous-section ci-dessous. Seule la partie ouverte s'affiche, et les informations de votre trajet sont conservées quand vous changez de sous-section.",
               "اختر قسمًا فرعيًا أدناه. يظهر فقط الجزء الذي تفتحه، وتُحفظ معلومات رحلتك عند التنقل بين الأقسام الفرعية.")}
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10">
        {activeSection === null ? (
          <SectionHub<TransportSection>
            sections={SECTIONS}
            onChoose={goToSection}
            heading={triText("Transport subsections", "Sous-sections Transport", "أقسام النقل الفرعية")}
            intro={triText("Five clear entries: Incoterms, trip + price + tracking, driver & fleet, world shipping map, saved trips. CMR / invoice documents live in Logistics → Documents. The operations dashboard is just below.", "Cinq entrées claires : Incoterms, trajet + prix + suivi, chauffeur et flotte, carte maritime mondiale, trajets sauvegardés. Les documents CMR / facture sont dans Logistique → Documents. Le tableau de bord d'exploitation est juste en dessous.", "خمسة مداخل واضحة: الإنكوترمز، الرحلة + السعر + التتبع، السائق والأسطول، خريطة الشحن العالمية، الرحلات المحفوظة. وثائق CMR والفاتورة في اللوجستيك ← الوثائق. لوحة قيادة العمليات أسفل مباشرة.")}
          />
        ) : (
          <SectionBar<TransportSection>
            sections={SECTIONS}
            active={activeSection === "prix" || activeSection === "suivi" ? "trajet" : activeSection}
            onChoose={goToSection}
            onBack={() => goToSection(null)}
            backLabel={triText("All Transport subsections", "Toutes les sous-sections Transport", "كل أقسام النقل الفرعية")}
            ariaLabel={triText("Transport subsections", "Sous-sections Transport", "أقسام النقل الفرعية")}
          />
        )}
        {activeSection === null && (
        <section id="transport-dashboard" className="mt-10 scroll-mt-28">
          <Suspense fallback={<div className="min-h-[40vh]" aria-busy="true" />}>
            <DashboardModule />
          </Suspense>
        </section>
        )}

        {/* ── Incoterms (table first, then simulator & details) ───── */}
        {activeSection === "incoterms" && (
        <section id="transport-incoterms" className="scroll-mt-28">
          <Incoterms />
          <div className="mx-auto max-w-6xl px-4 pb-10">
            <div className={`${cardCls} flex flex-wrap items-center justify-between gap-3`}>
              <p className="text-sm">
                <strong>{L("CMR, delivery note, invoice?", "CMR, bon de livraison, facture ?", "CMR أو وصل تسليم أو فاتورة؟")}</strong>{" "}
                {L("Transport documents now live in the Documents area, with ADR.", "Les documents de transport sont maintenant dans l'espace Documents, avec l'ADR.", "وثائق النقل الآن في قسم الوثائق، مع ADR.")}
              </p>
              <a href="/logistique?section=documents#logistique-documents"
                className="inline-flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white">
                <FileText className="h-4 w-4" />{L("Open Documents", "Ouvrir Documents", "افتح الوثائق")}
              </a>
            </div>
          </div>
        </section>
        )}

        {/* ── Trip form (shared state) ─────────────────────────────── */}
        {activeSection === "trajet" && (
        <section id="transport-trajet" className="scroll-mt-28">
          <div className={cardCls}>
            <h2 className="flex items-center gap-2 text-2xl font-bold"><Route className="h-6 w-6 text-[#162c66]" />{L("Your trip", "Votre trajet", "رحلتك")}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="origin">{L("Origin (loading place)", "Départ (lieu de chargement)", "الانطلاق (مكان التحميل)")}</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1e3a8a]" />
                  <input id="origin" value={origin} onChange={e => setOrigin(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSubmit()}
                    placeholder={L("e.g. Sarreguemines, France", "ex. Sarreguemines, France", "مثال: سارغومين، فرنسا")} className={`${inputCls} pl-10`} />
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="destination">{L("Destination (unloading place)", "Destination (lieu de déchargement)", "الوجهة (مكان التفريغ)")}</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#162c66]" />
                  <input id="destination" value={destination} onChange={e => setDestination(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSubmit()}
                    placeholder={L("e.g. Lyon, France", "ex. Lyon, France", "مثال: ليون، فرنسا")} className={`${inputCls} pl-10`} />
                </div>
              </div>
              <div className="sm:col-span-2">
                <span className={labelCls}>{L("Trip type", "Type de trajet", "نوع الرحلة")}</span>
                <div className="flex flex-wrap gap-2" role="group" aria-label={L("Trip type", "Type de trajet", "نوع الرحلة")}>
                  {[
                    { value: false, label: L("One-way", "Aller simple", "ذهاب فقط"), hint: L("Origin → destination", "Départ → destination", "الانطلاق ← الوجهة") },
                    { value: true, label: L("Round trip", "Aller-retour", "ذهاب وعودة"), hint: L("There and back, same timeline", "Aller puis retour, même planning", "ذهاب ثم عودة، في نفس الجدول") },
                  ].map(opt => (
                    <button key={String(opt.value)} type="button" aria-pressed={roundTrip === opt.value} onClick={() => setRoundTrip(opt.value)}
                      className={`rounded-full px-5 py-3 text-left font-bold transition ${roundTrip === opt.value ? "bg-[#1e3a8a] text-white" : "bg-[#e6f0ff] text-[#0f172a] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc] dark:ring-[#334155]"}`}>
                      {opt.label}
                      <span className={`block text-xs font-medium ${roundTrip === opt.value ? "text-[#e6f0ff]" : "text-[#64748b] dark:text-[#cbd5e1]"}`}>{opt.hint}</span>
                    </button>
                  ))}
                </div>
                {roundTrip && (
                  <p className="mt-2 text-xs text-[#64748b] dark:text-[#cbd5e1]">
                    {L("Return leg: same distance, speed, loading and unloading times as outbound. The timeline shows outbound driving, break/rest at destination if EU rules require it, return loading, then driving back. Distance, price and CO₂ cover both legs (same load assumed on the return).",
                       "Retour : même distance, vitesse, temps de chargement et de déchargement qu'à l'aller. Le planning montre la conduite aller, la pause/le repos à destination si les règles UE l'exigent, le chargement retour, puis la conduite retour. Distance, prix et CO₂ couvrent les deux trajets (même chargement supposé au retour).",
                       "العودة: نفس المسافة والسرعة وأوقات التحميل والتفريغ كما في الذهاب. يُظهر الجدول قيادة الذهاب، الاستراحة/الراحة في الوجهة إذا فرضتها قواعد الاتحاد الأوروبي، تحميل العودة، ثم القيادة عودة. المسافة والسعر وCO₂ تشمل الرحلتين (نفس الحمولة مفترضة في العودة).")}
                  </p>
                )}
              </div>
              <div>
                <label className={labelCls} htmlFor="pallets">{L("Pallets", "Palettes", "المنصات")}</label>
                <input id="pallets" type="number" min={1} value={pallets} onChange={e => setPallets(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="cartons">{L("Cartons per pallet (optional)", "Cartons par palette (optionnel)", "كراتين لكل منصة (اختياري)")}</label>
                <input id="cartons" type="number" min={1} value={cartonsPerPallet} onChange={e => setCartonsPerPallet(e.target.value)} placeholder="—" className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="departure">{L("Departure date & time (start of loading)", "Date et heure de départ (début du chargement)", "تاريخ ووقت الانطلاق (بدء التحميل)")}</label>
                <input id="departure" type="datetime-local" lang="fr-FR" value={departure} onChange={e => setDeparture(e.target.value)} className={inputCls} />
                {departure && !Number.isNaN(new Date(departure).getTime()) && (
                  <p className="mt-1.5 text-xs text-[#64748b] dark:text-[#cbd5e1]">{fmtDateTime(new Date(departure), lang)} · {L("24-hour format", "format 24 h", "تنسيق 24 ساعة")}</p>
                )}
              </div>
              <div>
                <label className={labelCls} htmlFor="speed">{L("Average driving speed (km/h)", "Vitesse moyenne de conduite (km/h)", "متوسط سرعة القيادة (كم/س)")}</label>
                <input id="speed" type="number" min={20} max={90} value={avgSpeed} onChange={e => setAvgSpeed(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="loading">{L("Loading time — your choice (minutes)", "Temps de chargement — à vous de choisir (minutes)", "وقت التحميل — اختره بنفسك (دقائق)")}</label>
                <input id="loading" type="number" inputMode="numeric" min={0} max={480} step={1} value={loadingMin} onChange={e => setLoadingMin(e.target.value)} className={inputCls} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[0, 10, 15, 30, 45, 60].map(m => (
                    <button key={m} type="button" onClick={() => setLoadingMin(String(m))}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${loadingMin === String(m) ? "bg-[#162c66] text-white" : "bg-[#e6f0ff] text-[#0f172a] hover:ring-1 hover:ring-[#162c66] dark:bg-[#0f1117] dark:text-[#f8fafc]"}`}>
                      {m} min
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Any whole number of minutes, e.g. 10.", "N'importe quel nombre entier de minutes, ex. 10.", "أي عدد صحيح من الدقائق، مثل 10.")}</p>
              </div>
              <div>
                <label className={labelCls} htmlFor="unloading">{L("Unloading time — your choice (minutes)", "Temps de déchargement — à vous de choisir (minutes)", "وقت التفريغ — اختره بنفسك (دقائق)")}</label>
                <input id="unloading" type="number" inputMode="numeric" min={0} max={480} step={1} value={unloadingMin} onChange={e => setUnloadingMin(e.target.value)} className={inputCls} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[0, 10, 15, 30, 45, 60].map(m => (
                    <button key={m} type="button" onClick={() => setUnloadingMin(String(m))}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${unloadingMin === String(m) ? "bg-[#162c66] text-white" : "bg-[#e6f0ff] text-[#0f172a] hover:ring-1 hover:ring-[#162c66] dark:bg-[#0f1117] dark:text-[#f8fafc]"}`}>
                      {m} min
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Any whole number of minutes, e.g. 10.", "N'importe quel nombre entier de minutes, ex. 10.", "أي عدد صحيح من الدقائق، مثل 10.")}</p>
              </div>
            </div>

            {/* Driver options */}
            <fieldset className="mt-6 rounded-2xl bg-[#ffffff] p-5 ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
              <legend className="px-2 text-sm font-bold">{L("Driver options (EU rules)", "Options chauffeur (règles UE)", "خيارات السائق (قواعد الاتحاد الأوروبي)")}</legend>
              <div className="grid gap-4 md:grid-cols-3">
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" checked={splitBreak} onChange={e => setSplitBreak(e.target.checked)} className="mt-1 h-4 w-4 accent-[#1e3a8a]" />
                  <span><strong>{L("Split break 15 + 30 min", "Pause fractionnée 15 + 30 min", "استراحة مقسّمة 15 + 30 دقيقة")}</strong><br />
                    <span className="text-[#4b5563] dark:text-[#cbd5e1]">{L("Instead of one 45 min break: at least 15 min, then at least 30 min, completed before exceeding 4h30 of driving.", "À la place d'une pause de 45 min : au moins 15 min, puis au moins 30 min, terminées avant de dépasser 4 h 30 de conduite.", "بدل استراحة واحدة 45 دقيقة: 15 دقيقة على الأقل ثم 30 دقيقة على الأقل، تُستكمل قبل تجاوز 4س30 قيادة.")}</span></span>
                </label>
                <div className="text-sm">
                  <label className="flex items-start gap-3">
                    <input type="checkbox" checked={useExtension} onChange={e => setUseExtension(e.target.checked)} className="mt-1 h-4 w-4 accent-[#1e3a8a]" />
                    <span><strong>{L("Extend daily driving to 10h", "Étendre la conduite journalière à 10 h", "تمديد القيادة اليومية إلى 10 ساعات")}</strong><br />
                      <span className="text-[#4b5563] dark:text-[#cbd5e1]">{L("Allowed at most twice a week (instead of 9h).", "Autorisé au maximum deux fois par semaine (au lieu de 9 h).", "مسموح مرتين كحد أقصى في الأسبوع (بدل 9 ساعات).")}</span></span>
                  </label>
                  {useExtension && (
                    <div className="mt-3 pl-7">
                      <label className={labelCls} htmlFor="extUsed">{L("Extensions already used this week", "Extensions déjà utilisées cette semaine", "التمديدات المستخدمة هذا الأسبوع")}</label>
                      <input id="extUsed" type="number" min={0} max={2} value={extensionsAlreadyUsed} onChange={e => setExtensionsAlreadyUsed(e.target.value)} className={inputCls} />
                    </div>
                  )}
                </div>
                <div className="text-sm">
                  <label className="flex items-start gap-3">
                    <input type="checkbox" checked={reducedRest} onChange={e => setReducedRest(e.target.checked)} className="mt-1 h-4 w-4 accent-[#1e3a8a]" />
                    <span><strong>{L("Reduced daily rest 9h", "Repos journalier réduit 9 h", "راحة يومية مخفّضة 9 ساعات")}</strong><br />
                      <span className="text-[#4b5563] dark:text-[#cbd5e1]">{L("Instead of 11h, at most 3 times between two weekly rests. No compensation is due for a reduced daily rest itself.", "Au lieu de 11 h, au maximum 3 fois entre deux repos hebdomadaires. Aucune compensation n'est due pour le repos journalier réduit lui-même.", "بدل 11 ساعة، 3 مرات كحد أقصى بين راحتين أسبوعيتين. لا تعويض مستحق عن الراحة اليومية المخفّضة نفسها.")}</span></span>
                  </label>
                  {reducedRest && (
                    <div className="mt-3 pl-7">
                      <label className={labelCls} htmlFor="redUsed">{L("Reduced rests already taken since last weekly rest", "Repos réduits déjà pris depuis le dernier repos hebdomadaire", "الراحات المخفّضة منذ آخر راحة أسبوعية")}</label>
                      <input id="redUsed" type="number" min={0} max={3} value={reducedAlreadyUsed} onChange={e => setReducedAlreadyUsed(e.target.value)} className={inputCls} />
                    </div>
                  )}
                </div>
              </div>
            </fieldset>

            {validation.length > 0 && (origin || destination) && (
              <ul className="mt-5 space-y-1 rounded-2xl bg-[#162c66]/10 p-4 text-sm text-[#9a6206] ring-1 ring-[#162c66]/40 dark:text-[#f9d9a0]">
                {validation.map(v => <li key={v} className="flex gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{v}</li>)}
              </ul>
            )}
            {error && (
              <p className="mt-5 flex gap-2 rounded-2xl bg-[#162c66]/10 p-4 text-sm font-medium text-[#9a6206] ring-1 ring-[#162c66]/40 dark:text-[#f9d9a0]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
              </p>
            )}

            <button onClick={handleSubmit} disabled={!canSubmit}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#1e3a8a] px-7 py-4 text-base font-bold text-white transition hover:bg-[#24449e] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-[#64748b] dark:disabled:bg-[#334155]">
              {loading
                ? <><Loader2 className="h-5 w-5 animate-spin" />{L("Calculating the route…", "Calcul de l'itinéraire…", "جارٍ حساب المسار…")}</>
                : <>{L("Calculate distance, cost and schedule", "Calculer distance, prix et planning", "احسب المسافة والسعر والجدول")}<ArrowRight className="h-5 w-5" /></>}
            </button>
            <p className="mt-3 text-center text-xs text-[#64748b] dark:text-[#cbd5e1]">
              {L("Route by OSRM, places by OpenStreetMap (Nominatim). Estimates only, not a quote.",
                 "Itinéraire OSRM, lieux OpenStreetMap (Nominatim). Estimations uniquement, pas un devis.",
                 "المسار عبر OSRM والأماكن عبر OpenStreetMap. تقديرات فقط، ليست عرض سعر.")}
            </p>
          </div>
        </section>
        )}

        {/* ── Distance & cost ──────────────────────────────────────── */}
        {activeSection === "prix" && (
        <section id="transport-prix" className="scroll-mt-28">
          <h2 className="flex items-center gap-2 text-2xl font-bold"><Calculator className="h-6 w-6 text-[#162c66]" />{L("Distance & estimated cost", "Distance et prix estimé", "المسافة والسعر التقديري")}</h2>
          {!route ? (
            <p className={`${cardCls} mt-4 text-[#4b5563] dark:text-[#cbd5e1]`}>
              {L("Fill in the trip and calculate: the road distance and the price estimate will appear here.",
                 "Remplissez le trajet et lancez le calcul : la distance routière et l'estimation de prix apparaîtront ici.",
                 "املأ الرحلة واحسب: ستظهر هنا المسافة البرية وتقدير السعر.")}
              <button type="button" onClick={() => goToSection("trajet")} className="mt-4 flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white">
                <Route className="h-4 w-4" />{L("Calculate a trip", "Calculer un trajet", "حساب رحلة")}
              </button>
            </p>
          ) : (
            <div className={`${cardCls} mt-4`}>
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <MapPin className="h-4 w-4 text-[#1e3a8a]" />{route.from.label}
                <ArrowRight className="h-4 w-4 text-[#64748b]" />
                <MapPin className="h-4 w-4 text-[#162c66]" />{route.to.label}
                {roundTrip && <span className="rounded-full bg-[#1e3a8a] px-3 py-1 text-xs font-bold text-white">{L("Round trip", "Aller-retour", "ذهاب وعودة")} · {route.to.label} → {route.from.label}</span>}
              </p>
              {schedule && (
                <p className="mt-4 rounded-2xl bg-[#162c66] px-5 py-4 text-center text-lg font-black text-white dark:bg-[#1e3a8a]">
                  {L("Mission", "Mission", "المهمة")} {fmtDur(missionMin)}
                  <span className="font-semibold text-[#f4c06a]"> · {L("driving", "conduite", "قيادة")} {fmtDur(schedule.drivingMin)}</span>
                  <span className="font-semibold"> · {L("arrival", "arrivée", "الوصول")} {fmtDateTime(schedule.arrival, lang)}</span>
                </p>
              )}
              <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: roundTrip ? L("Total distance (both legs)", "Distance totale (aller + retour)", "المسافة الكلية (ذهاب + عودة)") : L("Road distance", "Distance routière", "المسافة البرية"), value: `${totalDistanceKm} km`, sub: roundTrip ? `${route.distanceKm} km × 2 · ${L("OSRM route", "Itinéraire OSRM", "مسار OSRM")}` : L("OSRM route", "Itinéraire OSRM", "مسار OSRM") },
                  { label: L("Pure driving time", "Temps de conduite pur", "وقت القيادة الصافي"), value: fmtDur(Math.round((totalDistanceKm / (num(avgSpeed) || 70)) * 60)), sub: `${L("at", "à", "بسرعة")} ${num(avgSpeed)} km/h · OSRM ≈ ${fmtDur(route.osrmDurationMin)}${roundTrip ? ` × 2` : ""}` },
                  { label: L("Load", "Chargement", "الحمولة"), value: `${palletCount} ${L("pallets", "palettes", "منصة")}`, sub: cartons ? `${palletCount * cartons} ${L("cartons in total", "cartons au total", "كرتون إجمالًا")}` : "EUR" },
                  { label: L("Estimated total", "Total estimé", "المجموع التقديري"), value: money(totalCost), sub: L("Pedagogical estimate", "Estimation pédagogique", "تقدير تعليمي") },
                ].map(c => (
                  <div key={c.label} className="rounded-2xl bg-[#ffffff] p-4 text-center ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#64748b] dark:text-[#cbd5e1]">{c.label}</p>
                    <p className="mt-1 text-2xl font-black text-[#1e3a8a] dark:text-[#e6f0ff]">{c.value}</p>
                    <p className="mt-1 text-xs text-[#64748b] dark:text-[#cbd5e1]">{c.sub}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 space-y-2 border-t border-[#e2e8f0] pt-4 text-sm dark:border-[#334155]">
                <p className="flex justify-between"><span>{L("Distance", "Distance", "المسافة")} ({totalDistanceKm} km{roundTrip ? ` = ${route.distanceKm} km × 2` : ""} × {fmtNum(RATE_PER_KM, lang === "fr" ? "fr" : "en", 2)} €/km)</span><strong>{money(distanceCost)}</strong></p>
                <p className="flex justify-between"><span>{L("Pallets", "Palettes", "المنصات")} ({palletCount} × {fmtNum(RATE_PER_PALLET, lang === "fr" ? "fr" : "en", 2)} €{roundTrip ? ` × 2 ${L("legs", "trajets", "رحلتين")}` : ""})</span><strong>{money(palletCost)}</strong></p>
                <p className="flex justify-between"><span>{L("Estimated tolls", "Péages estimés", "رسوم الطرق التقديرية")} ({totalDistanceKm} km × {fmtNum(TOLL_PER_KM, lang === "fr" ? "fr" : "en", 2)} €/km)</span><strong>{money(tollCost)}</strong></p>
                <p className="flex justify-between border-t border-[#e2e8f0] pt-2 text-base font-bold dark:border-[#334155]">
                  <span className="text-[#1e3a8a] dark:text-[#e6f0ff]">{L("Estimated total (excl. tax)", "Total estimé (HT)", "المجموع التقديري (دون ضريبة)")}</span>
                  <span>{money(totalCost)}</span>
                </p>
                <p className="pt-1 text-xs text-[#64748b] dark:text-[#cbd5e1]">
                  {L("Simple school tariff: 1.20 €/km + 5 €/pallet + estimated tolls 0.12 €/km. On a round trip, distance and pallets are charged for both legs (same load assumed on the return). A real price also depends on weight, volume/LDM, tolls, fuel, urgency and the market.",
                     "Tarif scolaire simple : 1,20 €/km + 5 €/palette + péages estimés 0,12 €/km. En aller-retour, distance et palettes sont comptées pour les deux trajets (même chargement supposé au retour). Un prix réel dépend aussi du poids, du volume/ML, des péages, du carburant, de l'urgence et du marché.",
                     "تعرفة مدرسية بسيطة (1.20 €/كم + 5 €/منصة). في الذهاب والعودة تُحسب المسافة والمنصات للرحلتين (نفس الحمولة مفترضة في العودة). السعر الحقيقي يعتمد أيضًا على الوزن والحجم ورسوم الطرق والوقود والاستعجال والسوق.")}
                </p>
                <div className="flex flex-wrap gap-3 pt-3">
                  <button onClick={() => window.print()} disabled={!schedule} className="inline-flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white disabled:opacity-50">
                    <Printer className="h-4 w-4" />{L("Print / PDF", "Imprimer / PDF", "طباعة / PDF")}
                  </button>
                  <button onClick={copySummary} disabled={!schedule} className="inline-flex items-center gap-2 rounded-full bg-[#f39c12] px-5 py-3 font-bold text-[#0f172a] disabled:opacity-50">
                    <Copy className="h-4 w-4" />{copied ? L("Copied!", "Copié !", "تم النسخ!") : L("Copy the summary", "Copier le résumé", "انسخ الملخص")}
                  </button>
                  <button onClick={copyShareLink} className="inline-flex items-center gap-2 rounded-full bg-[#1e3a8a] px-5 py-3 font-bold text-white">
                    <Link2 className="h-4 w-4" />{linkCopied ? L("Link copied!", "Lien copié !", "تم نسخ الرابط!") : L("Copy the trip link", "Copier le lien du trajet", "انسخ رابط الرحلة")}
                  </button>
                  <a href="/logistique?section=documents#logistique-documents" className="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-[#162c66] ring-1 ring-[#1e3a8a] transition hover:bg-[#e6f0ff] dark:text-[#f4c06a] dark:ring-[#f4c06a] dark:hover:bg-[#1e293b]">
                    <FileText className="h-4 w-4" />{L("CMR / invoice documents", "Documents CMR / facture", "وثائق CMR / فاتورة")}
                  </a>
                  <button onClick={() => goToSection("sauvegardes")} className="inline-flex items-center gap-2 rounded-full bg-[#1e3a8a] px-5 py-3 font-bold text-white">
                    <Save className="h-4 w-4" />{L("Save or compare this trip", "Sauvegarder ou comparer ce trajet", "حفظ هذه الرحلة أو مقارنتها")}
                  </button>
                  <button onClick={() => goToSection("suivi")} className="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-[#162c66] ring-1 ring-[#1e3a8a] transition hover:bg-[#e6f0ff] dark:text-[#f4c06a] dark:ring-[#f4c06a] dark:hover:bg-[#1e293b]">
                    <MapPin className="h-4 w-4" />{L("Map & tracking", "Carte et suivi", "الخريطة والتتبع")}
                  </button>
                  <button onClick={() => goToSection("chauffeur")} className="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-[#162c66] ring-1 ring-[#1e3a8a] transition hover:bg-[#e6f0ff] dark:text-[#f4c06a] dark:ring-[#f4c06a] dark:hover:bg-[#1e293b]">
                    <Truck className="h-4 w-4" />{L("Driver schedule", "Planning chauffeur", "جدول السائق")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {route && (
            <div className={`${cardCls} mt-6`}>
              <h3 className="flex items-center gap-2 text-lg font-bold"><Scale className="h-5 w-5 text-[#162c66]" />{L("Compare the scenarios", "Comparer les scénarios", "قارن السيناريوهات")}</h3>
              <p className="mt-1 text-sm text-[#64748b] dark:text-[#cbd5e1]">
                {L("Same trip, four ways: one-way or round trip, with or without tolls. “Without tolls” keeps the same distance with tolls at 0 — a real toll-free route would usually be longer and slower.",
                   "Le même trajet de quatre façons : aller simple ou aller-retour, avec ou sans péages. « Sans péages » garde la même distance avec des péages à 0 — un vrai itinéraire sans péage serait en général plus long et plus lent.",
                   "نفس الرحلة بأربع طرق: ذهاب فقط أو ذهاب وعودة، مع أو دون رسوم طرق. «دون رسوم» تُبقي نفس المسافة مع رسوم صفر — المسار الحقيقي دون رسوم أطول وأبطأ عادة.")}
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-left dark:border-[#334155]">
                      <th className="py-2 pe-3 font-bold">{L("Scenario", "Scénario", "السيناريو")}</th>
                      {scenarios.map(sc => (
                        <th key={sc.id} className={`py-2 pe-3 font-bold ${sc.roundTrip === roundTrip && sc.withTolls ? "text-[#1e3a8a] dark:text-[#f4c06a]" : ""}`}>
                          {sc.roundTrip ? L("Round trip", "Aller-retour", "ذهاب وعودة") : L("One-way", "Aller simple", "ذهاب فقط")}
                          {" · "}{sc.withTolls ? L("with tolls", "avec péages", "مع رسوم") : L("no tolls", "sans péages", "دون رسوم")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: L("Distance", "Distance", "المسافة"), value: (sc: typeof scenarios[number]) => `${sc.price.distanceKm} km` },
                      { label: L("Driving", "Conduite", "القيادة"), value: (sc: typeof scenarios[number]) => fmtDur(sc.drivingMin) },
                      { label: L("Distance cost", "Coût distance", "كلفة المسافة"), value: (sc: typeof scenarios[number]) => money(sc.price.distanceCost) },
                      { label: L("Pallets", "Palettes", "المنصات"), value: (sc: typeof scenarios[number]) => money(sc.price.palletCost) },
                      { label: L("Tolls", "Péages", "رسوم الطرق"), value: (sc: typeof scenarios[number]) => money(sc.price.tollCost) },
                      { label: L("Estimated total (excl. tax)", "Total estimé (HT)", "المجموع التقديري"), value: (sc: typeof scenarios[number]) => money(sc.price.totalCost), strong: true },
                      { label: L("CNR cost of revenue", "Coût de revient CNR", "تكلفة CNR"), value: (sc: typeof scenarios[number]) => money(sc.cnr.totalEur) },
                    ].map(row => (
                      <tr key={row.label} className="border-b border-[#e2e8f0]/60 dark:border-[#334155]/60">
                        <td className="py-2 pe-3 text-[#64748b] dark:text-[#cbd5e1]">{row.label}</td>
                        {scenarios.map(sc => (
                          <td key={sc.id} className={`py-2 pe-3 ${row.strong ? "font-black text-[#1e3a8a] dark:text-[#e6f0ff]" : ""}`}>{row.value(sc)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">
                {L("CNR cost with the default values of the profitability calculator below (fuel, driver, daily fixed).", "Coût CNR avec les valeurs par défaut du calculateur de rentabilité ci-dessous (carburant, conducteur, fixes journaliers).", "تكلفة CNR بالقيم الافتراضية لحاسبة الربحية أسفل.")}
                {" "}<a href="/outils/cout-de-revient-cnr" className="font-bold text-[#1e3a8a] underline underline-offset-2 dark:text-[#f4c06a]">{L("CNR tool page", "Page outil CNR", "صفحة أداة CNR")}</a>
              </p>
            </div>
          )}

          <div className="mt-8 border-t border-[#e2e8f0] pt-8 dark:border-[#334155]">
            <Suspense fallback={<div className="min-h-[30vh]" aria-busy="true" />}>
              <RentabiliteModule key={route ? `${totalDistanceKm}-${Math.round(totalCost)}-${schedule ? Math.round((schedule.drivingMin + schedule.otherWorkMin) / 6) : 0}` : "demo"}
                initialDistanceKm={route ? totalDistanceKm : undefined}
                initialPriceEur={route ? totalCost : undefined}
                initialHours={route && schedule ? Math.round(((schedule.drivingMin + schedule.otherWorkMin) / 60) * 10) / 10 : undefined}
                initialTollsEur={route ? Math.round(totalDistanceKm * 0.12) : undefined}
                initialPallets={route ? palletCount * legCount : undefined}
                initialDays={route && schedule ? Math.max(1, Math.ceil(missionMin / 1440)) : undefined} />
            </Suspense>
            {route && <p className="mt-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Distance, price, driver hours (driving + loading/unloading) and tolls (estimated at 0.12 €/km, to adjust) are pre-filled from your calculated trip — change them freely.", "Distance, prix, heures chauffeur (conduite + chargement/déchargement) et péages (estimés à 0,12 €/km, à ajuster) sont pré-remplis depuis votre trajet calculé — modifiez-les librement.", "المسافة والسعر وساعات السائق (قيادة + تحميل/تفريغ) ورسوم الطريق (تقدير 0,12 €/كم، قابلة للتعديل) مملوءة من رحلتك المحسوبة — غيّرها بحرية.")}</p>}
          </div>
        </section>
        )}

        {/* ── Map & tracking ───────────────────────────────────────── */}
        {activeSection === "suivi" && (
        <section id="transport-suivi" className="scroll-mt-28">
          <h2 className="flex items-center gap-2 text-2xl font-bold"><MapPin className="h-6 w-6 text-[#162c66]" />{L("Map & shipment tracking", "Carte et suivi des transports", "الخريطة وتتبع الشحنات")}</h2>
          <p className="mt-2 max-w-3xl text-sm text-[#4b5563] dark:text-[#cbd5e1]">
            {L("One map area, two views: your calculated trip with its milestones, or the example fleet with live-style shipment statuses.",
               "Un seul espace carte, deux vues : votre trajet calculé avec ses étapes, ou la flotte d'exemple avec les statuts des expéditions.",
               "مساحة خريطة واحدة بعرضين: رحلتك المحسوبة بمراحلها، أو الأسطول التجريبي بحالات الشحنات.")}
          </p>
          <div className="mt-4 inline-flex rounded-lg bg-[#e6f0ff] p-1 ring-1 ring-[#cbd5e1] dark:bg-[#1e293b] dark:ring-[#334155]" role="tablist" aria-label={L("Tracking view", "Vue de suivi", "عرض التتبع")}>
            {([
              { id: "trajet" as const, label: L("My trip", "Mon trajet", "رحلتي") },
              { id: "flotte" as const, label: L("Example fleet", "Flotte d'exemple", "الأسطول التجريبي") },
            ]).map(v => (
              <button key={v.id} type="button" role="tab" aria-selected={suiviView === v.id} onClick={() => setSuiviView(v.id)}
                className={`rounded-md px-4 py-2 text-sm font-bold transition ${suiviView === v.id ? "bg-[#1e3a8a] text-white shadow-sm" : "text-[#334155] hover:bg-white dark:text-[#cbd5e1] dark:hover:bg-[#0f1117]"}`}>
                {v.label}
              </button>
            ))}
          </div>
          {suiviView === "flotte" ? (
            <div className="mt-6">
              <Suspense fallback={<div className="min-h-[30vh]" aria-busy="true" />}>
                <SuiviModule />
              </Suspense>
            </div>
          ) : (<>
          <div className="mt-4 grid gap-6 lg:grid-cols-5">
            <div className="overflow-hidden rounded-2xl shadow-sm ring-1 ring-[#e2e8f0] dark:ring-[#334155] lg:col-span-3">
              <div style={{ height: 420 }}>
                <MapContainer center={[46.8, 4.5]} zoom={5} style={{ height: "100%", width: "100%" }} scrollWheelZoom zoomControl={false}>
                  <ZoomControl position="topleft" zoomInTitle="Zoomer" zoomOutTitle="Dézoomer" />
                  <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  {route && (
                    <>
                      <Polyline positions={route.polyline} color="#1e3a8a" weight={4} opacity={0.9} />
                      <FitBounds points={route.polyline} />
                      <Marker position={[route.from.lat, route.from.lon]}><Popup>{route.from.display}</Popup></Marker>
                      <Marker position={[route.to.lat, route.to.lon]}><Popup>{route.to.display}</Popup></Marker>
                      {stopMarkers.map(({ stop, block, pos }) => (
                        <Marker key={stop.blockIndex} position={pos} icon={stopIcon(stop.type)}>
                          <Popup>
                            <strong>{blockLabel(block).title}</strong><br />
                            {L("Stop here after", "Arrêt ici après", "التوقف هنا بعد")} ≈ {stop.drivenKm} km
                            {roundTrip ? ` · ${stop.leg === 2 ? L("return leg", "trajet retour", "رحلة العودة") : L("outbound leg", "trajet aller", "رحلة الذهاب")}` : ""}<br />
                            {L("Arrival at stop", "Arrivée à l'arrêt", "الوصول إلى التوقف")} : {fmtDateTime(block.start, lang)}<br />
                            {L("Departure after", "Départ après", "الانطلاق بعد")} {fmtDur(block.minutes)} : {fmtDateTime(block.end, lang)}<br />
                            <span>{blockLabel(block).detail}</span>
                          </Popup>
                        </Marker>
                      ))}
                    </>
                  )}
                </MapContainer>
              </div>
            </div>
            <div className={`${cardCls} lg:col-span-2`}>
              {stopMarkers.length > 0 && (
                <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-[#4b5563] dark:text-[#cbd5e1]">
                  <span>☕ {L("Break stop on the route (click the marker)", "Arrêt pause sur l'itinéraire (cliquez le marqueur)", "توقف استراحة على المسار (اضغط العلامة)")}</span>
                  <span>☾ {L("Daily-rest stop on the route", "Arrêt repos journalier sur l'itinéraire", "توقف راحة يومية على المسار")}</span>
                </p>
              )}
              <h3 className="flex items-center gap-2 font-bold"><Clock3 className="h-5 w-5 text-[#1e3a8a] dark:text-[#f4c06a]" />{L("Planned tracking", "Suivi prévisionnel", "التتبع المخطط")}</h3>
              <p className="mt-1 text-xs text-[#64748b] dark:text-[#cbd5e1]">
                {L("Planned milestones from your trip — this school site has no live GPS tracking.",
                   "Étapes prévisionnelles de votre trajet — pas de suivi GPS en direct.",
                   "مراحل مخططة من رحلتك — لا يوجد تتبع GPS مباشر هنا.")}
              </p>
              {schedule ? (
                <ol className="mt-4 space-y-3">
                  {milestones.map((m, i) => (
                    <li key={i} className="flex gap-3">
                      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === milestones.length - 1 ? "bg-[#162c66] text-white" : "bg-[#1e3a8a] text-white"}`}>{i + 1}</span>
                      <span className="text-sm">
                        <strong className="block">{m.label}</strong>
                        <span className="text-[#4b5563] dark:text-[#cbd5e1]">{m.at ? fmtDateTime(m.at, lang) : "—"}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-[#4b5563] dark:text-[#cbd5e1]">
                  {L("Calculate a trip to see its milestones: loading, departure, breaks/rests, arrival, delivery.",
                     "Calculez un trajet pour voir ses étapes : chargement, départ, pauses/repos, arrivée, livraison.",
                     "احسب رحلة لرؤية مراحلها: التحميل، الانطلاق، الاستراحات، الوصول، التسليم.")}
                  <button type="button" onClick={() => goToSection("trajet")} className="mt-4 flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white">
                    <Route className="h-4 w-4" />{L("Calculate a trip", "Calculer un trajet", "حساب رحلة")}
                  </button>
                </p>
              )}
            </div>
          </div>
          {route && schedule && (
            <div className={`${cardCls} mt-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xl font-bold"><Clock3 className="h-6 w-6 text-[#162c66] dark:text-[#f4c06a]" />{L("Written timeline of the whole plan", "Planning écrit complet", "الجدول المكتوب الكامل")}</h3>
                <span className="flex flex-wrap gap-2">
                  <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white">
                    <Printer className="h-4 w-4" />{L("Print / PDF", "Imprimer / PDF", "طباعة / PDF")}
                  </button>
                  <button onClick={copySummary} className="inline-flex items-center gap-2 rounded-full bg-[#f39c12] px-5 py-3 font-bold text-[#0f172a]">
                    <Copy className="h-4 w-4" />{copied ? L("Copied!", "Copié !", "تم النسخ!") : L("Copy the summary", "Copier le résumé", "انسخ الملخص")}
                  </button>
                </span>
              </div>
              <p className="mt-1 text-sm text-[#4b5563] dark:text-[#cbd5e1]">
                {route.from.label} → {route.to.label}{roundTrip ? ` → ${route.from.label}` : ""} · {totalDistanceKm} km · {L("every step in order, with times and places", "chaque étape dans l'ordre, avec horaires et lieux", "كل خطوة بالترتيب، مع الأوقات والأماكن")}
              </p>
              <ol className="relative mt-6 space-y-0 border-l-2 border-[#1e3a8a]/30 pl-0 dark:border-[#f4c06a]/40">
                {schedule.blocks.map((b, i) => {
                  const { title, detail } = blockLabel(b);
                  const newDay = i === 0 || schedule.blocks[i - 1].day !== b.day;
                  return (
                    <li key={i} className="relative pb-5 pl-10 last:pb-1">
                      <span className={`absolute -left-[17px] top-0 flex h-8 w-8 items-center justify-center rounded-full ring-2 ring-white dark:ring-[#1e293b] ${b.type === "drive" ? "bg-[#1e3a8a] text-white" : b.type === "break" ? "bg-[#f39c12] text-white" : b.type === "rest" ? "bg-[#162c66] text-white" : "bg-[#f4c06a] text-[#0f172a]"}`}>
                        {b.type === "drive" ? <Truck className="h-4 w-4" /> : b.type === "break" ? <Coffee className="h-4 w-4" /> : b.type === "rest" ? <BedDouble className="h-4 w-4" /> : b.type === "loading" ? <Forklift className="h-4 w-4" /> : <Package className="h-4 w-4" />}
                      </span>
                      {newDay && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#64748b] dark:text-[#cbd5e1]">{L("Day", "Jour", "اليوم")} {b.day} · <span className="capitalize">{fmtDay(b.start, lang)}</span></p>}
                      <p className="flex flex-wrap items-baseline gap-x-3">
                        <strong>{title}</strong>
                        <span className="font-mono text-sm font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">{fmtTime(b.start, lang)} → {fmtTime(b.end, lang)}</span>
                        <span className="text-sm text-[#4b5563] dark:text-[#cbd5e1]">{fmtDur(b.minutes)}{b.km ? ` · ≈ ${b.km} km` : ""}</span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium"><MapPin className="h-3.5 w-3.5 text-[#162c66] dark:text-[#f4c06a]" />{blockPlace(b)}</p>
                      <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#cbd5e1]">{detail}</p>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <div className="mt-6">
            <TripSimulation
              polyline={route?.polyline ?? null}
              blocks={schedule?.blocks.map(b => ({ type: b.type, minutes: b.minutes, km: b.km, leg: b.leg })) ?? null}
              totalKm={route ? totalDistanceKm : null}
              startDate={schedule ? new Date(departure) : null}
              fromLabel={route?.from.label}
              toLabel={route?.to.label}
            />
          </div>
          </>)}
        </section>
        )}

        {/* ── World shipping map ───────────────────────────────────── */}
        {activeSection === "monde" && (
        <section id="transport-monde" className="scroll-mt-28">
          <Suspense fallback={<div className="h-[420px] rounded-3xl bg-[#e6f0ff] dark:bg-[#1e293b] lg:h-[520px]" aria-hidden />}>
            <WorldShippingMap />
          </Suspense>
        </section>
        )}

        {/* ── Saved trips & comparison ─────────────────────────────── */}
        {activeSection === "sauvegardes" && (
        <section id="transport-sauvegardes" className="scroll-mt-28">
          <h2 className="flex items-center gap-2 text-2xl font-bold"><FolderOpen className="h-6 w-6 text-[#162c66]" />{L("Saved trips & comparison", "Trajets sauvegardés et comparaison", "الرحلات المحفوظة والمقارنة")}</h2>
          <div className={`${cardCls} mt-4`}>
            <div className="grid gap-3 md:grid-cols-[1fr_auto]">
              <div>
                <label className={labelCls} htmlFor="tripName">{L("Name for the current trip", "Nom du trajet actuel", "اسم الرحلة الحالية")}</label>
                <input id="tripName" value={tripName} onChange={e=>setTripName(e.target.value)} placeholder={route?`${route.from.label} → ${route.to.label}`:L("Calculate a trip first","Calculez d'abord un trajet","احسب رحلة أولًا")} className={inputCls}/>
              </div>
              <button onClick={saveCurrentTrip} disabled={!route||!schedule} className="inline-flex items-center justify-center gap-2 self-end rounded-full bg-[#1e3a8a] px-6 py-3 font-bold text-white disabled:cursor-not-allowed disabled:bg-[#cbd5e1]">
                <Save className="h-4 w-4"/>{L("Save current trip","Sauvegarder le trajet actuel","حفظ الرحلة الحالية")}
              </button>
            </div>
            <p className="mt-2 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Saved only in this browser (localStorage), up to 30 trips. CO₂ is indicative: Euro VI factor and 500 kg per pallet assumed.", "Sauvegardés uniquement dans ce navigateur (localStorage), jusqu'à 30 trajets. CO₂ indicatif : facteur Euro VI et 500 kg par palette supposés.", "تُحفظ في هذا المتصفح فقط (localStorage) حتى 30 رحلة. CO₂ تقديري: عامل Euro VI و500 كغ لكل منصة.")}</p>
            {saveMessage&&<p className="mt-3 rounded-xl bg-[#1e3a8a]/10 p-3 text-sm font-semibold text-[#1e3a8a] dark:text-[#e6f0ff]" role="status">{saveMessage}</p>}
            {savedTrips.length===0?(
              <p className="mt-6 rounded-2xl bg-[#ffffff] p-5 text-[#4b5563] ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:text-[#cbd5e1]">{L("No saved trip yet. Calculate a route, name it, then save it here to reload or compare it later.", "Aucun trajet sauvegardé. Calculez un itinéraire, nommez-le, puis sauvegardez-le ici pour le recharger ou le comparer.", "لا رحلات محفوظة بعد. احسب مسارًا وسمّه ثم احفظه هنا لإعادة تحميله أو مقارنته.")}</p>
            ):(
              <ul className="mt-6 grid gap-3 md:grid-cols-2">
                {savedTrips.map(t=>(
                  <li key={t.id} className="rounded-2xl bg-[#ffffff] p-4 ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
                    <strong className="block">{t.name}{t.summary.roundTrip || t.inputs.roundTrip ? <span className="ml-2 rounded-full bg-[#1e3a8a] px-2.5 py-0.5 align-middle text-xs font-bold text-white">{L("Round trip", "Aller-retour", "ذهاب وعودة")}</span> : null}</strong>
                    <span className="mt-1 block text-sm text-[#4b5563] dark:text-[#cbd5e1]">{t.summary.distanceKm} km · {money(t.summary.costEur)} · {fmtDur(t.summary.durationMin)} · {t.summary.pallets} {L("pallets","palettes","منصة")}</span>
                    <span className="block text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Arrival","Arrivée","الوصول")} {fmtDateTime(new Date(t.summary.arrivalIso),lang)} · CO₂ ≈ {fmtNum(t.summary.co2Kg, lang === "fr" ? "fr" : "en", 1)} kg</span>
                    <span className="mt-3 flex flex-wrap gap-2">
                      <button onClick={()=>loadTrip(t)} className="inline-flex items-center gap-1.5 rounded-full bg-[#1e3a8a] px-4 py-2 text-sm font-bold text-white"><FolderOpen className="h-4 w-4"/>{L("Load","Charger","تحميل")}</button>
                      <button onClick={()=>duplicateTrip(t)} className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f0ff] px-4 py-2 text-sm font-bold text-[#0f172a] ring-1 ring-[#e2e8f0]"><Copy className="h-4 w-4"/>{L("Duplicate","Dupliquer","نسخ")}</button>
                      <button onClick={()=>deleteTrip(t.id)} className="inline-flex items-center gap-1.5 rounded-full bg-[#162c66]/10 px-4 py-2 text-sm font-bold text-[#9a6206] ring-1 ring-[#162c66]/40 dark:text-[#f9d9a0]"><Trash2 className="h-4 w-4"/>{L("Delete","Supprimer","حذف")}</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-8 border-t border-[#e2e8f0] pt-6 dark:border-[#334155]">
              <h3 className="flex items-center gap-2 text-lg font-bold"><Scale className="h-5 w-5 text-[#162c66]"/>{L("Compare two saved trips","Comparer deux trajets sauvegardés","مقارنة رحلتين محفوظتين")}</h3>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {([[compareA,setCompareA,"A"],[compareB,setCompareB,"B"]] as const).map(([value,setter,label])=>(
                  <label key={label} className="text-sm font-bold">{L("Trip","Trajet","الرحلة")} {label}
                    <select value={value} onChange={e=>setter(e.target.value)} className={`${inputCls} mt-2`}>
                      <option value="">{L("Choose a saved trip…","Choisir un trajet sauvegardé…","اختر رحلة محفوظة…")}</option>
                      {savedTrips.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                    </select></label>
                ))}
              </div>
              {comparedA&&comparedB&&comparedA.id===comparedB.id&&<p className="mt-4 text-sm font-semibold text-[#9a6206]">{L("Choose two different trips.","Choisissez deux trajets différents.","اختر رحلتين مختلفتين.")}</p>}
              {comparison&&comparedA&&comparedB&&(
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead><tr className="border-b border-[#e2e8f0] dark:border-[#334155]"><th className="p-3 text-left">{L("Criterion","Critère","المعيار")}</th><th className="p-3 text-left">{comparedA.name}</th><th className="p-3 text-left">{comparedB.name}</th></tr></thead>
                    <tbody>
                      {[
                        [L("Distance","Distance","المسافة"),`${comparedA.summary.distanceKm} km`,`${comparedB.summary.distanceKm} km`,comparison.winners.distanceKm],
                        [L("Estimated cost","Coût estimé","الكلفة التقديرية"),money(comparedA.summary.costEur),money(comparedB.summary.costEur),comparison.winners.costEur],
                        [L("Total duration","Durée totale","المدة الكلية"),fmtDur(comparedA.summary.durationMin),fmtDur(comparedB.summary.durationMin),comparison.winners.durationMin],
                        [L("Driving","Conduite","القيادة"),fmtDur(comparedA.summary.drivingMin),fmtDur(comparedB.summary.drivingMin),comparison.winners.drivingMin],
                        [L("Breaks","Pauses","الاستراحات"),fmtDur(comparedA.summary.breakMin),fmtDur(comparedB.summary.breakMin),comparison.winners.breakMin],
                        [L("Daily rests","Repos journaliers","الراحة اليومية"),fmtDur(comparedA.summary.restMin),fmtDur(comparedB.summary.restMin),comparison.winners.restMin],
                        [L("Arrival","Arrivée","الوصول"),fmtDateTime(new Date(comparedA.summary.arrivalIso),lang),fmtDateTime(new Date(comparedB.summary.arrivalIso),lang),comparison.arrivalWinner],
                        [L("Load","Chargement","الحمولة"),`${comparedA.summary.pallets} ${L("pallets","palettes","منصة")}${comparedA.summary.cartons?` · ${comparedA.summary.cartons} ${L("cartons","cartons","كرتون")}`:""}`,`${comparedB.summary.pallets} ${L("pallets","palettes","منصة")}${comparedB.summary.cartons?` · ${comparedB.summary.cartons} ${L("cartons","cartons","كرتون")}`:""}`,"tie"],
                        ["CO₂ ≈",`${fmtNum(comparedA.summary.co2Kg, lang === "fr" ? "fr" : "en", 1)} kg`,`${fmtNum(comparedB.summary.co2Kg, lang === "fr" ? "fr" : "en", 1)} kg`,comparison.winners.co2Kg],
                      ].map(([label,a,b,winner])=>(
                        <tr key={label as string} className="border-b border-[#e2e8f0]/70 dark:border-[#334155]/70">
                          <th className="p-3 text-left font-semibold">{label}</th>
                          <td className={`p-3 ${winner==="a"?"font-black text-[#1e3a8a] dark:text-[#e6f0ff]":""}`}>{a}{winner==="a"?" ✓":""}</td>
                          <td className={`p-3 ${winner==="b"?"font-black text-[#9a6206] dark:text-[#f9d9a0]":""}`}>{b}{winner==="b"?" ✓":""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("✓ = lower/earlier on that criterion only. The “best” trip also depends on load, service, tolls, urgency and real carrier prices.", "✓ = plus faible/plus tôt sur ce critère seulement. Le « meilleur » trajet dépend aussi de la charge, du service, des péages, de l'urgence et des prix réels.", "✓ تعني الأقل/الأبكر في هذا المعيار فقط. الرحلة «الأفضل» تعتمد أيضًا على الحمولة والخدمة والرسوم والاستعجال والأسعار الحقيقية.")}</p>
                </div>
              )}
            </div>
          </div>
        </section>
        )}

        {/* ── Driver schedule ──────────────────────────────────────── */}
        {activeSection === "chauffeur" && (
        <section id="transport-chauffeur" className="scroll-mt-28">
          <h2 className="flex items-center gap-2 text-2xl font-bold"><Truck className="h-6 w-6 text-[#162c66]" />{L("Driver schedule (EU rules)", "Planning du chauffeur (règles UE)", "جدول السائق (قواعد الاتحاد الأوروبي)")}</h2>

          <div className="mt-4 flex flex-wrap gap-2">
            {[
              L("Break 45 min after 4h30 driving (or 15 + 30)", "Pause 45 min après 4 h 30 de conduite (ou 15 + 30)", "استراحة 45 دقيقة بعد 4س30 قيادة (أو 15 + 30)"),
              L("Daily driving 9h (10h max twice a week)", "Conduite journalière 9 h (10 h max deux fois par semaine)", "قيادة يومية 9 ساعات (10 كحد أقصى مرتين أسبوعيًا)"),
              L("Daily rest 11h (reduced 9h, max 3 between weekly rests)", "Repos journalier 11 h (réduit 9 h, max 3 entre deux repos hebdomadaires)", "راحة يومية 11 ساعة (مخفّضة 9، 3 كحد أقصى بين راحتين أسبوعيتين)"),
              L("Loading/unloading = other work", "Chargement/déchargement = autre tâche", "التحميل/التفريغ = عمل آخر"),
            ].map(b => (
              <span key={b} className="inline-flex items-center gap-1.5 rounded-full bg-[#1e3a8a]/10 px-3 py-1.5 text-xs font-semibold text-[#1e3a8a] ring-1 ring-[#1e3a8a]/25 dark:bg-[#1e3a8a]/20 dark:text-[#e6f0ff]">
                <CheckCircle2 className="h-3.5 w-3.5" />{b}
              </span>
            ))}
          </div>

          {!route || !schedule ? (
            <p className={`${cardCls} mt-4 text-[#4b5563] dark:text-[#cbd5e1]`}>
              {L("Calculate a trip: the day-by-day timeline (driving blocks, breaks, daily rests, arrival) will be built from your departure time and average speed.",
                 "Calculez un trajet : le planning jour par jour (blocs de conduite, pauses, repos journaliers, arrivée) sera construit à partir de votre heure de départ et de votre vitesse moyenne.",
                 "احسب رحلة: سيُبنى الجدول يومًا بيوم (القيادة والاستراحات والراحة اليومية والوصول) من وقت الانطلاق والسرعة المتوسطة.")}
              <button type="button" onClick={() => goToSection("trajet")} className="mt-4 flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white">
                <Route className="h-4 w-4" />{L("Calculate a trip", "Calculer un trajet", "حساب رحلة")}
              </button>
            </p>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
                {[
                  { label: L("Departure", "Départ", "الانطلاق"), value: fmtDateTime(new Date(departure), lang) },
                  ...(roundTrip
                    ? [
                        { label: L("Arrival at destination", "Arrivée à destination", "الوصول إلى الوجهة"), value: fmtDateTime(schedule.destinationArrival, lang) },
                        { label: L("Back at origin (delivered)", "Retour au départ (livré)", "العودة إلى الانطلاق (تم التسليم)"), value: fmtDateTime(schedule.arrival, lang) },
                      ]
                    : [{ label: L("Arrival (delivered)", "Arrivée (livré)", "الوصول (تم التسليم)"), value: fmtDateTime(schedule.arrival, lang) }]),
                  { label: L("Total mission", "Mission totale", "المهمة الكلية"), value: fmtDur(missionMin) },
                        { label: L("Total driving", "Conduite totale", "القيادة الإجمالية"), value: fmtDur(schedule.drivingMin) },
                  { label: L("Breaks + rests", "Pauses + repos", "الاستراحات + الراحة"), value: `${fmtDur(schedule.breakMin)} + ${fmtDur(schedule.restMin)}` },
                  { label: L("Other work", "Autre tâche", "عمل آخر"), value: fmtDur(schedule.otherWorkMin) },
                ].map(c => (
                  <div key={c.label} className="rounded-2xl bg-[#ffffff] p-4 text-center ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#64748b] dark:text-[#cbd5e1]">{c.label}</p>
                    <p className="mt-1 text-lg font-black text-[#1e3a8a] dark:text-[#e6f0ff]">{c.value}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm text-[#4b5563] dark:text-[#cbd5e1]">
                {route.from.label} → {route.to.label}{roundTrip ? ` → ${route.from.label} (${L("round trip", "aller-retour", "ذهاب وعودة")})` : ""} · {totalDistanceKm} km{roundTrip ? ` (${route.distanceKm} km × 2)` : ""} · {num(avgSpeed)} km/h ·{" "}
                {L("loading", "chargement", "تحميل")} {fmtDur(num(loadingMin))} · {L("unloading", "déchargement", "تفريغ")} {fmtDur(num(unloadingMin))}
                {schedule.extensionsUsed > 0 && <> · {schedule.extensionsUsed} × {L("10h extension used", "extension 10 h utilisée", "تمديد 10 ساعات مستخدم")}</>}
                {schedule.reducedRestsUsed > 0 && <> · {schedule.reducedRestsUsed} × {L("reduced rest used", "repos réduit utilisé", "راحة مخفّضة مستخدمة")}</>}
              </p>

              {/* Horizontal timeline of the whole plan (outbound + turnaround + return) */}
              <div className={`${cardCls} mt-6`}>
                <h3 className="flex items-center gap-2 font-bold"><Clock3 className="h-5 w-5 text-[#162c66] dark:text-[#f4c06a]" />{roundTrip ? L("Full timeline — outbound, turnaround, return", "Planning complet — aller, pause à destination, retour", "الجدول الكامل — ذهاب، استراحة في الوجهة، عودة") : L("Full timeline", "Planning complet", "الجدول الكامل")}</h3>
                <div className="mt-4 flex h-9 w-full overflow-hidden rounded-full ring-1 ring-[#e2e8f0] dark:ring-[#334155]" role="img" aria-label={L("Timeline segments proportional to duration", "Segments du planning proportionnels à la durée", "أجزاء الجدول متناسبة مع المدة")}>
                  {schedule.blocks.map((b, i) => {
                    const total = schedule.blocks.reduce((sum, x) => sum + x.minutes, 0);
                    const color = { loading: "#f4c06a", drive: b.leg === 2 ? "#2f54b8" : "#1e3a8a", break: "#f39c12", rest: "#64748b", unloading: "#f4c06a" }[b.type];
                    return <div key={i} title={`${blockLabel(b).title} · ${fmtTime(b.start, lang)} → ${fmtTime(b.end, lang)} · ${fmtDur(b.minutes)}${b.km ? ` · ≈ ${b.km} km` : ""}`}
                      style={{ width: `${Math.max(0.6, (b.minutes / total) * 100)}%`, background: color }} />;
                  })}
                </div>
                <ol className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs font-semibold">
                  {schedule.blocks.map((b, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className={`rounded-full px-3 py-1.5 ring-1 ${b.type === "drive" ? "bg-[#1e3a8a] text-white ring-[#1e3a8a]" : b.type === "break" ? "bg-[#f39c12]/15 text-[#9a6206] ring-[#f39c12]/50 dark:text-[#f9d9a0]" : b.type === "rest" ? "bg-[#64748b]/15 ring-[#64748b]/40" : "bg-[#f4c06a]/20 ring-[#f4c06a]/60"}`}>
                        {blockLabel(b).title} · {fmtTime(b.start, lang)}–{fmtTime(b.end, lang)}{b.km ? ` · ≈${b.km} km` : ""}
                      </span>
                      {i < schedule.blocks.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-[#64748b]" aria-hidden />}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-6 space-y-6">
                {schedule.days.map(d => (
                  <div key={d.day} className={cardCls}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-lg font-bold">
                        {L("Day", "Jour", "اليوم")} {d.day}
                        <span className="ml-2 text-sm font-medium capitalize text-[#64748b] dark:text-[#cbd5e1]">{fmtDay(d.blocks[0].start, lang)}</span>
                      </h3>
                      <p className="text-sm font-semibold text-[#1e3a8a] dark:text-[#e6f0ff]">
                        {L("Driving", "Conduite", "قيادة")} {fmtDur(d.drivingMin)} / {fmtDur(d.limitMin)}
                      </p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#334155]" aria-hidden>
                      <div className="h-full rounded-full bg-[#1e3a8a] dark:bg-[#2f54b8]" style={{ width: `${Math.min(100, (d.drivingMin / d.limitMin) * 100)}%` }} />
                    </div>
                    <ol className="mt-4 space-y-2">
                      {d.blocks.map((b, i) => {
                        const { title, detail } = blockLabel(b);
                        return (
                          <li key={i} className={`flex items-center gap-3 rounded-2xl border p-3.5 ${blockStyle[b.type]}`}>
                            <span className="shrink-0">{blockIcon[b.type]}</span>
                            <span className="min-w-0 flex-1">
                              <strong className="block text-sm">{title}</strong>
                              <span className="block text-xs text-[#4b5563] dark:text-[#cbd5e1]">{detail}</span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-mono text-sm font-bold">{fmtTime(b.start, lang)} → {fmtTime(b.end, lang)}</span>
                              <span className="block text-xs text-[#64748b] dark:text-[#cbd5e1]">
                                {b.end.getDate() !== b.start.getDate() ? `${fmtDay(b.end, lang)} · ` : ""}{fmtDur(b.minutes)}
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Rules explained accurately */}
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className={cardCls}>
              <h3 className="font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">{L("Breaks and daily driving", "Pauses et conduite journalière", "الاستراحات والقيادة اليومية")}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                {L("After 4h30 of driving, the driver takes a break of at least 45 minutes before driving again. It may be split into a first part of at least 15 minutes and a second part of at least 30 minutes, in that order, completed before the 4h30 is exceeded. Daily driving is at most 9h; it may be extended to 10h at most twice a week. Loading and unloading are “other work”: they are neither driving nor a break, so they do not reset the 4h30 counter, but they do lengthen the working day.",
                   "Après 4 h 30 de conduite, le chauffeur prend une pause d'au moins 45 minutes avant de reprendre le volant. Elle peut être fractionnée en une première partie d'au moins 15 minutes puis une deuxième d'au moins 30 minutes, dans cet ordre, terminées avant de dépasser les 4 h 30. La conduite journalière est de 9 h maximum ; elle peut être portée à 10 h au maximum deux fois par semaine. Le chargement et le déchargement sont une « autre tâche » : ni conduite ni pause, ils ne remettent donc pas le compteur 4 h 30 à zéro, mais ils allongent la journée de travail.",
                   "بعد 4س30 من القيادة يأخذ السائق استراحة لا تقل عن 45 دقيقة قبل القيادة مجددًا. يمكن تقسيمها إلى جزء أول لا يقل عن 15 دقيقة ثم جزء ثانٍ لا يقل عن 30 دقيقة، بهذا الترتيب، على أن تُستكمل قبل تجاوز 4س30. القيادة اليومية 9 ساعات كحد أقصى، ويمكن تمديدها إلى 10 ساعات مرتين كحد أقصى في الأسبوع. التحميل والتفريغ «عمل آخر»: ليسا قيادة ولا استراحة، فلا يعيدان عدّاد 4س30 إلى الصفر، لكنهما يطيلان يوم العمل.")}
              </p>
            </article>
            <article className={cardCls}>
              <h3 className="font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">{L("Daily rest: 11h, or reduced 9h", "Repos journalier : 11 h, ou réduit 9 h", "الراحة اليومية: 11 ساعة أو مخفّضة 9 ساعات")}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                {L("The regular daily rest is at least 11h, completed within 24h of the end of the previous daily or weekly rest (so the day can span at most 13h). It may be reduced to at least 9h, at most 3 times between two weekly rest periods (day spanning at most 15h). Important: no compensation is due for a reduced daily rest itself — compensation rules concern reduced weekly rests, not daily ones. This planner uses 11h by default; tick the option to model 9h rests within the limit of 3.",
                   "Le repos journalier normal est d'au moins 11 h, à terminer dans les 24 h suivant la fin du repos journalier ou hebdomadaire précédent (la journée peut donc durer au maximum 13 h). Il peut être réduit à au moins 9 h, au maximum 3 fois entre deux repos hebdomadaires (journée de 15 h maximum). Important : aucune compensation n'est due pour le repos journalier réduit lui-même — les règles de compensation concernent le repos hebdomadaire réduit, pas le repos journalier. Ce planning utilise 11 h par défaut ; cochez l'option pour simuler des repos de 9 h dans la limite de 3.",
                   "الراحة اليومية العادية 11 ساعة على الأقل، تُستكمل خلال 24 ساعة من نهاية الراحة السابقة (فيكون اليوم 13 ساعة كحد أقصى). يمكن تخفيضها إلى 9 ساعات على الأقل، 3 مرات كحد أقصى بين راحتين أسبوعيتين (يوم من 15 ساعة كحد أقصى). مهم: لا تعويض مستحق عن الراحة اليومية المخفّضة نفسها — قواعد التعويض تخص الراحة الأسبوعية المخفّضة. يستخدم هذا الجدول 11 ساعة افتراضيًا؛ فعّل الخيار لمحاكاة راحة 9 ساعات ضمن حد 3.")}
              </p>
            </article>
            <article className={cardCls}>
              <h3 className="font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">PTRA</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                {L("PTRA (poids total roulant autorisé) is the maximum authorised mass of the whole vehicle combination — tractor + trailer/semi-trailer, load included. It is not the payload: payload = PTRA − empty mass (tare) of the combination, and axle limits and each vehicle's PTAC must also be respected. Example: a combination with a 44t PTRA and 14t tare can carry at most 30t of goods, if the axles allow it.",
                   "Le PTRA (poids total roulant autorisé) est la masse maximale autorisée de l'ensemble routier complet — tracteur + remorque/semi-remorque, chargement compris. Ce n'est pas la charge utile : charge utile = PTRA − masse à vide (tare) de l'ensemble, et il faut aussi respecter les limites par essieu et le PTAC de chaque véhicule. Exemple : un ensemble de 44 t de PTRA et 14 t de tare peut transporter au maximum 30 t de marchandises, si les essieux le permettent.",
                   "الـPTRA (الوزن الكلي المسموح به للمركبة المركّبة) هو الكتلة القصوى المسموحة للمجموعة كاملة — الجرار + المقطورة/نصف المقطورة مع الحمولة. ليس الحمولة الصافية: الحمولة الصافية = PTRA − الوزن الفارغ للمجموعة، مع احترام حدود المحاور وPTAC لكل مركبة. مثال: مجموعة PTRA قدره 44 طنًا ووزنها الفارغ 14 طنًا تحمل 30 طنًا كحد أقصى إذا سمحت المحاور.")}
              </p>
            </article>
            <article className={cardCls}>
              <h3 className="font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">{L("Assumptions of this planner", "Hypothèses de ce planning", "افتراضات هذا الجدول")}</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                <li>{L("Driving time = OSRM distance ÷ your average speed (traffic, tolls and queues are not modelled).", "Temps de conduite = distance OSRM ÷ votre vitesse moyenne (trafic, péages et files d'attente non modélisés).", "وقت القيادة = مسافة OSRM ÷ سرعتك المتوسطة (لا تُنمذج حركة المرور ورسوم الطرق والازدحام).")}</li>
                <li>{L("The departure time is the start of loading; unloading ends the trip.", "L'heure de départ est le début du chargement ; le déchargement termine le trajet.", "وقت الانطلاق هو بدء التحميل؛ وينتهي التفريغ بنهاية الرحلة.")}</li>
                <li>{L("Weekly limits (56h driving, weekly rest) are not modelled: declare extensions/reduced rests already used so the counters stay correct.", "Les limites hebdomadaires (56 h de conduite, repos hebdomadaire) ne sont pas modélisées : déclarez les extensions/repos réduits déjà utilisés pour garder des compteurs justes.", "لا تُنمذج الحدود الأسبوعية (56 ساعة قيادة، الراحة الأسبوعية): صرّح بالتمديدات/الراحات المستخدمة لتبقى العدّادات صحيحة.")}</li>
                <li>{L("Split daily rest (3h + 9h) and multi-manning are not modelled. Educational tool — always check Regulation (EC) No 561/2006 and the tachograph.", "Le repos journalier fractionné (3 h + 9 h) et le double équipage ne sont pas modélisés. Outil pédagogique — vérifiez toujours le règlement (CE) n° 561/2006 et le tachygraphe.", "لا تُنمذج الراحة اليومية المقسّمة (3 + 9 ساعات) ولا الطاقم المزدوج. أداة تعليمية — تحقق دائمًا من اللائحة 561/2006 والتاكوغراف.")}</li>
              </ul>
            </article>
          </div>

          <div className="mt-10 border-t border-[#e2e8f0] pt-8 dark:border-[#334155]">
            <Suspense fallback={<div className="min-h-[30vh]" aria-busy="true" />}>
              <TourneesModule />
            </Suspense>
          </div>
          <div className="mt-10 border-t border-[#e2e8f0] pt-8 dark:border-[#334155]">
            <Suspense fallback={<div className="min-h-[30vh]" aria-busy="true" />}>
              <FlotteModule />
            </Suspense>
          </div>
        </section>
        )}

      {route && schedule && (
        <article className="trip-print" aria-hidden="true">
          <header>
            <p className="trip-print-kicker">Lazard Transport</p>
            <h1>{L("Trip quote & driver plan", "Devis de trajet et planning chauffeur", "عرض الرحلة وجدول السائق")}</h1>
            <p>{route.from.label} → {route.to.label}{roundTrip ? ` → ${route.from.label} (${L("round trip", "aller-retour", "ذهاب وعودة")})` : ""}</p>
          </header>
          <section>
            <h2>{L("Summary", "Résumé", "الملخص")}</h2>
            <table><tbody>
              <tr><th>{roundTrip ? L("Total distance (both legs)", "Distance totale (aller + retour)", "المسافة الكلية (ذهاب + عودة)") : L("Distance", "Distance", "المسافة")}</th><td>{totalDistanceKm} km{roundTrip ? ` (${route.distanceKm} km × 2)` : ""}</td><th>{L("Estimated total excl. tax", "Total estimé HT", "المجموع التقديري دون ضريبة")}</th><td>{money(totalCost)}</td></tr>
              <tr><th>{L("Departure (loading starts)", "Départ (début chargement)", "الانطلاق (بدء التحميل)")}</th><td>{fmtDateTime(new Date(departure), lang)}</td><th>{roundTrip ? L("Arrival at destination / back at origin", "Arrivée à destination / retour au départ", "الوصول إلى الوجهة / العودة إلى الانطلاق") : L("Arrival delivered", "Arrivée livré", "الوصول والتسليم")}</th><td>{roundTrip ? `${fmtDateTime(schedule.destinationArrival, lang)} / ${fmtDateTime(schedule.arrival, lang)}` : fmtDateTime(schedule.arrival, lang)}</td></tr>
              <tr><th>{L("Load", "Chargement", "الحمولة")}</th><td>{palletCount} {L("pallets", "palettes", "منصة")}{cartons ? ` · ${palletCount * cartons} ${L("cartons", "cartons", "كرتون")}` : ""}</td><th>CO₂ ≈</th><td>{co2Kg.toFixed(1)} kg</td></tr>
              <tr><th>{L("Driving / breaks / rests / other work", "Conduite / pauses / repos / autre tâche", "قيادة / استراحات / راحة / عمل آخر")}</th><td colSpan={3}>{fmtDur(schedule.drivingMin)} / {fmtDur(schedule.breakMin)} / {fmtDur(schedule.restMin)} / {fmtDur(schedule.otherWorkMin)}</td></tr>
            </tbody></table>
            <p>{L("Cost assumptions", "Hypothèses de prix", "افتراضات السعر")} : {totalDistanceKm} km × {fmtNum(RATE_PER_KM, lang === "fr" ? "fr" : "en", 2)} €/km + {palletCount} × {fmtNum(RATE_PER_PALLET, lang === "fr" ? "fr" : "en", 2)} € + {L("estimated tolls", "péages estimés", "رسوم تقديرية")} {money(tollCost)}{roundTrip ? ` × 2 ${L("legs (same load assumed on return)", "trajets (même chargement supposé au retour)", "رحلتين (نفس الحمولة مفترضة في العودة)")}` : ""} = {money(totalCost)}. {L("Average speed", "Vitesse moyenne", "السرعة المتوسطة")} {num(avgSpeed)} km/h · {L("loading", "chargement", "تحميل")} {fmtDur(num(loadingMin))} · {L("unloading", "déchargement", "تفريغ")} {fmtDur(num(unloadingMin))}.</p>
          </section>
          <section>
            <h2>{L("Written timeline of the whole plan", "Planning écrit complet", "الجدول المكتوب الكامل")}</h2>
            <ol className="trip-print-timeline">
              {schedule.blocks.map((b, i) => {
                const x = blockLabel(b);
                const newDay = i === 0 || schedule.blocks[i - 1].day !== b.day;
                return (
                  <li key={i}>
                    {newDay && <p className="trip-print-day">{L("Day", "Jour", "اليوم")} {b.day} — {fmtDay(b.start, lang)}</p>}
                    <p><strong>{fmtTime(b.start, lang)} → {fmtTime(b.end, lang)}</strong> · <strong>{x.title}</strong> · {fmtDur(b.minutes)}{b.km ? ` · ≈ ${b.km} km` : ""}</p>
                    <p>{blockPlace(b)} — {x.detail}</p>
                  </li>
                );
              })}
            </ol>
          </section>
          <footer>{L("Estimate only, not a carrier quote or legal advice. Check Regulation (EC) No 561/2006, the tachograph, tolls and real prices.", "Estimation uniquement, pas un devis transporteur ni un avis juridique. Vérifiez le règlement (CE) n° 561/2006, le tachygraphe, les péages et les prix réels.", "تقدير فقط، ليس عرض ناقل ولا استشارة قانونية. تحقق من اللائحة 561/2006 والتاكوغراف والرسوم والأسعار الحقيقية.")}</footer>
        </article>
      )}
      </div>
    </div>
  );
}
