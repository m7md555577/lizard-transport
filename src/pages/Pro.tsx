import { useEffect, useMemo, useState } from "react";
import {
  MapPin, Truck, FileText, Plus, Trash2, Printer, CheckCircle2,
  AlertTriangle, Clock,
} from "lucide-react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, ZoomControl } from "react-leaflet";
import Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { useApp } from "@/context/AppContext";
import { optimiseTour, tripProfit, dueStatus, type TourStop } from "@/lib/pro";
import { cnrBreakdown, CNR_DEFAULTS } from "@/lib/cnr";
import CopyReportButton from "@/components/CopyReportButton";

type Lang = "en" | "fr" | "ar";
const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;
const fmt = (n: number, digits = 0) =>
  n.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/* ------------------------------------------------------------------ */
/* Demo data — clearly labelled "exemple" everywhere on the page.     */
/* ------------------------------------------------------------------ */

type ShipStatus = "en-route" | "livree" | "chargement" | "retard";
interface Shipment {
  ref: string; from: string; to: string;
  fromXY: [number, number]; toXY: [number, number]; posXY: [number, number];
  status: ShipStatus; progress: number; pallets: number; vehicle: string; eta: string;
}
const SHIPMENTS: Shipment[] = [
  { ref: "LT-1042", from: "Sarreguemines", to: "Strasbourg", fromXY: [49.11, 7.07], toXY: [48.57, 7.75], posXY: [48.85, 7.45], status: "en-route", progress: 62, pallets: 12, vehicle: "LT-01", eta: "14:30" },
  { ref: "LT-1043", from: "Metz", to: "Luxembourg", fromXY: [49.12, 6.18], toXY: [49.61, 6.13], posXY: [49.36, 6.17], status: "en-route", progress: 45, pallets: 8, vehicle: "LT-02", eta: "15:10" },
  { ref: "LT-1039", from: "Nancy", to: "Metz", fromXY: [48.69, 6.18], toXY: [49.12, 6.18], posXY: [49.12, 6.18], status: "livree", progress: 100, pallets: 20, vehicle: "LT-03", eta: "—" },
  { ref: "LT-1044", from: "Forbach", to: "Saarbrücken", fromXY: [49.19, 6.9], toXY: [49.24, 7.0], posXY: [49.19, 6.9], status: "chargement", progress: 5, pallets: 6, vehicle: "LT-04", eta: "16:00" },
  { ref: "LT-1040", from: "Sarreguemines", to: "Reims", fromXY: [49.11, 7.07], toXY: [49.26, 4.03], posXY: [49.2, 5.4], status: "retard", progress: 55, pallets: 15, vehicle: "LT-05", eta: "18:45" },
  { ref: "LT-1041", from: "Thionville", to: "Nancy", fromXY: [49.36, 6.17], toXY: [48.69, 6.18], posXY: [48.69, 6.18], status: "livree", progress: 100, pallets: 10, vehicle: "LT-06", eta: "—" },
];

const STATUS_META: Record<ShipStatus, { en: string; fr: string; ar: string; cls: string; dot: string }> = {
  "en-route": { en: "On the road", fr: "En route", ar: "في الطريق", cls: "bg-[#e6f0ff] text-[#1e3a8a] dark:bg-[#162c66] dark:text-[#bfdbfe]", dot: "#1e3a8a" },
  livree: { en: "Delivered", fr: "Livrée", ar: "تم التسليم", cls: "bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]", dot: "#f39c12" },
  chargement: { en: "Loading", fr: "Chargement", ar: "قيد التحميل", cls: "bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]", dot: "#f39c12" },
  retard: { en: "Delayed", fr: "En retard", ar: "متأخرة", cls: "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200", dot: "#ea580c" },
};

const WEEK_KM = [1240, 1480, 1310, 1690, 1520, 940, 620]; // Mon..Sun demo
const WEEK_COST = [890, 1040, 960, 1210, 1085, 660, 430];

const CITY_STOPS: TourStop[] = [
  { id: "metz", name: "Metz", lat: 49.12, lng: 6.18 },
  { id: "nancy", name: "Nancy", lat: 48.69, lng: 6.18 },
  { id: "strasbourg", name: "Strasbourg", lat: 48.57, lng: 7.75 },
  { id: "luxembourg", name: "Luxembourg", lat: 49.61, lng: 6.13 },
  { id: "forbach", name: "Forbach", lat: 49.19, lng: 6.9 },
  { id: "thionville", name: "Thionville", lat: 49.36, lng: 6.17 },
  { id: "reims", name: "Reims", lat: 49.26, lng: 4.03 },
  { id: "dijon", name: "Dijon", lat: 47.32, lng: 5.04 },
  { id: "saarbrucken", name: "Saarbrücken", lat: 49.24, lng: 7.0 },
  { id: "epinal", name: "Épinal", lat: 48.17, lng: 6.45 },
];
const DEPOT: TourStop = { id: "depot", name: "Sarreguemines (dépôt)", lat: 49.11, lng: 7.07 };

interface Vehicle {
  id: string; model: string; km: number;
  maintenanceInDays: number; insuranceInDays: number; inspectionInDays: number;
}
const FLEET: Vehicle[] = [
  { id: "LT-01", model: "Porteur 19 t", km: 284500, maintenanceInDays: 64, insuranceInDays: 120, inspectionInDays: 45 },
  { id: "LT-02", model: "Semi-remorque bâchée", km: 512300, maintenanceInDays: 12, insuranceInDays: 200, inspectionInDays: 90 },
  { id: "LT-03", model: "Porteur 12 t", km: 198700, maintenanceInDays: 90, insuranceInDays: 18, inspectionInDays: 150 },
  { id: "LT-04", model: "Fourgon 3,5 t", km: 96500, maintenanceInDays: -6, insuranceInDays: 80, inspectionInDays: 60 },
  { id: "LT-05", model: "Semi-remorque frigo", km: 430900, maintenanceInDays: 30, insuranceInDays: 95, inspectionInDays: -14 },
  { id: "LT-06", model: "Porteur 26 t", km: 351200, maintenanceInDays: 140, insuranceInDays: 260, inspectionInDays: 25 },
];
const isoInDays = (days: number) => {
  const d = new Date(); d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

/* ------------------------- small UI pieces ------------------------- */

function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl bg-white p-5 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] ${className}`}>
      {title && <h3 className="mb-4 text-base font-bold">{title}</h3>}
      {children}
    </section>
  );
}

function StatusBadge({ status, lang }: { status: ShipStatus; lang: Lang }) {
  const m = STATUS_META[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${m.cls}`}>
    <span className="h-2 w-2 rounded-full" style={{ background: m.dot }} />
    {pick(lang, m.en, m.fr, m.ar)}
  </span>;
}

function Progress({ value }: { value: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#334155]" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-[#f39c12] dark:bg-[#f4c06a]" style={{ width: `${value}%` }} />
    </div>
  );
}

function NumField({ label, value, onChange, suffix, step = 1 }: {
  label: string; value: number; onChange: (n: number) => void; suffix?: string; step?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#475569] dark:text-[#cbd5e1]">{label}</span>
      <span className="flex items-center gap-2">
        <input type="number" inputMode="decimal" step={step} value={value}
          onChange={e => onChange(Number(e.target.value) || 0)}
          className="w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 font-semibold outline-none focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#0f1117]" />
        {suffix && <span className="shrink-0 text-sm text-[#64748b]">{suffix}</span>}
      </span>
    </label>
  );
}

function PanTo({ pos }: { pos: [number, number] }) {
  const map = useMap();
  useEffect(() => { map.panTo(pos); }, [map, pos]);
  return null;
}


/* Truck badge marker (icon + vehicle id), coloured by status — replaces plain dots. */
const TRUCK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18h-5"/><path d="M15 8h4l3 5v4a1 1 0 0 1-1 1h-2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>`;
function truckIcon(vehicle: string, color: string, selected: boolean) {
  return Leaflet.divIcon({
    className: "truck-marker-wrap",
    html: `<div class="truck-marker${selected ? " selected" : ""}" style="--tm:${color}">${TRUCK_SVG}<span>${vehicle}</span></div>`,
    iconSize: [0, 0],
  });
}
const statusColor = (st: ShipStatus) =>
  st === "retard" ? "#f39c12" : st === "en-route" ? "#f39c12" : st === "chargement" ? "#f4c06a" : "#94a3b8";

/* --------------------------- 1. Dashboard -------------------------- */
/* Layout modelled on a professional TMS: left module sidebar (page
   shell), large central map with trucks + coloured routes, right
   Fleet Status / Route Optimization panels, bottom Performance +
   Live Alerts + Alert Feed. Demo data, Lazard branding. */

function MiniBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-white/70">
        <span>{label}</span><span className="text-white">{value} %</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

function Dashboard({ lang }: { lang: Lang }) {
  const [selected, setSelected] = useState(SHIPMENTS[0].ref);
  const current = SHIPMENTS.find(s => s.ref === selected) ?? SHIPMENTS[0];
  const moving = SHIPMENTS.filter(s => s.status === "en-route").length;
  const delayed = SHIPMENTS.filter(s => s.status === "retard").length;
  const delivered = SHIPMENTS.filter(s => s.status === "livree").length;
  const alerts = [
    { icon: AlertTriangle, color: "#f39c12", text: pick(lang, "LT-1040 delayed on Sarreguemines → Reims (traffic)", "LT-1040 en retard Sarreguemines → Reims (trafic)", "LT-1040 متأخرة سارغومين ← ريمس (ازدحام)"), time: pick(lang, "12 min ago", "il y a 12 min", "قبل 12 دقيقة") },
    { icon: Truck, color: "#f4c06a", text: pick(lang, "LT-04 maintenance overdue by 6 days", "Entretien LT-04 en retard de 6 jours", "صيانة LT-04 متأخرة 6 أيام"), time: pick(lang, "1 h ago", "il y a 1 h", "قبل ساعة") },
    { icon: CheckCircle2, color: "#34d399", text: pick(lang, "LT-1039 delivered in Metz, signed", "LT-1039 livrée à Metz, signée", "LT-1039 سُلّمت في ميتز ووقّعت"), time: pick(lang, "2 h ago", "il y a 2 h", "قبل ساعتين") },
    { icon: Clock, color: "#93c5fd", text: pick(lang, "LT-02 service due in 12 days", "Révision LT-02 dans 12 jours", "مراجعة LT-02 بعد 12 يومًا"), time: pick(lang, "today", "aujourd'hui", "اليوم") },
  ];
  const panel = "rounded-xl bg-[#16213d] p-4 ring-1 ring-white/10";
  const panelTitle = "text-xs font-bold uppercase tracking-[0.14em] text-white/60";
  return (
    <div className="overflow-hidden rounded-2xl bg-[#0f1117] p-3 shadow-sm text-white ring-1 ring-[#1e3a8a]/60 sm:p-4">
      {/* top strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Logo Lazard Transport" className="h-10 w-10 rounded-full object-contain" />
          <div>
            <p className="font-bold leading-tight">Lazard Transport</p>
            <p className="text-xs text-white/60">{pick(lang, "Operations centre — demo", "Centre d'exploitation — démo", "مركز العمليات — تجريبي")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-[#f39c12]/15 px-3 py-1 text-[#f4c06a]">● {moving} {pick(lang, "moving", "en mouvement", "تتحرك")}</span>
          <span className="rounded-full bg-orange-500/15 px-3 py-1 text-orange-300">● {delayed} {pick(lang, "delayed", "en retard", "متأخرة")}</span>
          <span className="rounded-full bg-[#f4c06a]/15 px-3 py-1 text-[#f4c06a]">● {delivered} {pick(lang, "delivered", "livrées", "سُلّمت")}</span>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[1fr_300px]">
        {/* central map */}
        <div className="relative overflow-hidden rounded-xl ring-1 ring-white/10">
          <MapContainer center={[49.05, 6.55]} zoom={8} scrollWheelZoom={false} zoomControl={false} style={{ height: 460, width: "100%", background: "#0f1117" }}>
            <ZoomControl position="topleft" zoomInTitle="Zoomer" zoomOutTitle="Dézoomer" />
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" className="osm-tiles-dark" />
            <PanTo pos={current.posXY} />
            {SHIPMENTS.map(s => {
              const color = statusColor(s.status);
              return (
                <span key={s.ref}>
                  <Polyline positions={[s.fromXY, s.toXY]}
                    pathOptions={{ color, weight: s.ref === selected ? 3.5 : 2, opacity: s.ref === selected ? 0.95 : 0.55 }} />
                  <Marker position={s.posXY} icon={truckIcon(s.vehicle, color, s.ref === selected)}
                    eventHandlers={{ click: () => setSelected(s.ref) }}>
                    <Popup>{s.ref} · {s.vehicle} — {s.from} → {s.to}<br />{pick(lang, STATUS_META[s.status].en, STATUS_META[s.status].fr, STATUS_META[s.status].ar)} · ETA {s.eta}</Popup>
                  </Marker>
                </span>
              );
            })}
          </MapContainer>
          <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-xl bg-[#0f1117]/85 px-3 py-2 text-xs font-semibold ring-1 ring-white/15">
            {current.ref} · {current.from} → {current.to} · {current.progress} % · ETA {current.eta}
          </div>
        </div>

        {/* right panels */}
        <div className="space-y-3">
          <section className={panel}>
            <h3 className={panelTitle}>{pick(lang, "Fleet status", "État de la flotte", "حالة الأسطول")}</h3>
            <p className="mt-2 text-3xl font-bold">{FLEET.length} <span className="text-sm font-semibold text-white/60">{pick(lang, "vehicles total", "véhicules au total", "مركبات بالمجموع")}</span></p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <div className="rounded-lg bg-white/5 py-2"><p className="text-lg text-[#f4c06a]">{moving + delivered}</p>{pick(lang, "Active", "Actifs", "نشطة")}</div>
              <div className="rounded-lg bg-white/5 py-2"><p className="text-lg text-white/80">1</p>{pick(lang, "Loading", "Chargement", "تحميل")}</div>
              <div className="rounded-lg bg-white/5 py-2"><p className="text-lg text-orange-300">1</p>{pick(lang, "Maintenance", "Entretien", "صيانة")}</div>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {SHIPMENTS.filter(s => s.status === "en-route" || s.status === "retard").map(s => (
                <li key={s.ref}>
                  <button onClick={() => setSelected(s.ref)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-white/5 rtl:text-right">
                    <span className="flex items-center gap-2"><Truck className="h-4 w-4" style={{ color: s.status === "retard" ? "#f39c12" : "#f39c12" }} />{s.vehicle} · {s.to}</span>
                    <span className="text-white/60">{s.status === "retard" ? pick(lang, "delayed", "en retard", "متأخرة") : "72 km/h"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className={panel}>
            <h3 className={panelTitle}>{pick(lang, "Route optimisation", "Optimisation des tournées", "تحسين المسارات")}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <div className="rounded-lg bg-white/5 py-2"><p className="text-lg">128</p>{pick(lang, "Routes", "Tournées", "مسارات")}</div>
              <div className="rounded-lg bg-white/5 py-2"><p className="text-lg text-[#f4c06a]">96</p>{pick(lang, "Optimised", "Optimisées", "محسّنة")}</div>
              <div className="rounded-lg bg-white/5 py-2"><p className="text-lg text-white/80">32</p>{pick(lang, "Scheduled", "Planifiées", "مجدولة")}</div>
            </div>
            <div className="mt-3 space-y-3">
              <MiniBar label={pick(lang, "Fuel savings", "Économie de carburant", "توفير الوقود")} value={18} color="#f39c12" />
              <MiniBar label={pick(lang, "Time savings", "Gain de temps", "توفير الوقت")} value={24} color="#f4c06a" />
            </div>
          </section>
        </div>
      </div>

      {/* bottom panels */}
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <section className={panel}>
          <h3 className={panelTitle}>{pick(lang, "Performance overview", "Aperçu des performances", "نظرة على الأداء")}</h3>
          <div className="mt-3 space-y-3">
            <MiniBar label={pick(lang, "On-time delivery", "Livraison à l'heure", "التسليم في الوقت")} value={94} color="#f39c12" />
            <MiniBar label={pick(lang, "Fleet utilisation", "Utilisation de la flotte", "استخدام الأسطول")} value={87} color="#f39c12" />
            <MiniBar label={pick(lang, "Fill rate", "Taux de remplissage", "نسبة الامتلاء")} value={82} color="#93c5fd" />
          </div>
          <p className="mt-3 text-xs text-white/50">{fmt(WEEK_KM.reduce((a, b) => a + b, 0))} km · {fmt(WEEK_COST.reduce((a, b) => a + b, 0))} € {pick(lang, "this week (example)", "cette semaine (exemple)", "هذا الأسبوع (مثال)")}</p>
        </section>
        <section className={panel}>
          <h3 className={panelTitle}>{pick(lang, "Live alerts", "Alertes en direct", "تنبيهات مباشرة")}</h3>
          <p className="mt-2 text-3xl font-bold text-orange-300">{alerts.length}</p>
          <p className="text-sm text-white/60">{pick(lang, "1 delay · 1 overdue maintenance · 2 notices", "1 retard · 1 entretien en retard · 2 infos", "تأخير واحد · صيانة متأخرة · إشعاران")}</p>
          <div className="mt-3"><MiniBar label={pick(lang, "On-time today", "À l'heure aujourd'hui", "في الوقت اليوم")} value={91} color="#f39c12" /></div>
        </section>
        <section className={panel}>
          <h3 className={panelTitle}>{pick(lang, "Alert feed", "Flux d'alertes", "سجل التنبيهات")}</h3>
          <ul className="mt-3 space-y-2.5 text-sm">
            {alerts.map((a, i) => (
              <li key={i} className="flex gap-2.5">
                <a.icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: a.color }} />
                <span className="flex-1 leading-snug">{a.text}<span className="block text-xs text-white/45">{a.time}</span></span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* recent shipments strip */}
      <section className={`${panel} mt-3`}>
        <h3 className={panelTitle}>{pick(lang, "Recent shipments — tap to locate on the map", "Expéditions récentes — touchez pour localiser", "الشحنات الأخيرة — اضغط لتحديدها على الخريطة")}</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SHIPMENTS.map(s => (
            <button key={s.ref} onClick={() => setSelected(s.ref)}
              className={`rounded-xl p-3 text-left ring-1 transition rtl:text-right ${s.ref === selected ? "bg-white/10 ring-[#f39c12]" : "bg-white/5 ring-white/10 hover:ring-white/30"}`}>
              <span className="flex items-center justify-between gap-2">
                <strong className="text-[#f4c06a]">{s.ref}</strong>
                <StatusBadge status={s.status} lang={lang} />
              </span>
              <span className="mt-1 block text-sm font-semibold">{s.from} → {s.to}</span>
              <span className="mt-2 block"><Progress value={s.progress} /></span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------------------------- 2. Suivi ----------------------------- */

function Suivi({ lang }: { lang: Lang }) {
  const [selected, setSelected] = useState(SHIPMENTS[0].ref);
  const current = SHIPMENTS.find(s => s.ref === selected) ?? SHIPMENTS[0];
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-3" title={pick(lang, "Live map (demo positions)", "Carte en direct (positions d'exemple)", "خريطة مباشرة (مواقع تجريبية)")}>
        <div className="overflow-hidden rounded-xl ring-1 ring-[#e2e8f0] dark:ring-[#334155]">
          <MapContainer center={[49.05, 6.6]} zoom={8} scrollWheelZoom={false} zoomControl={false} style={{ height: 380, width: "100%" }}>
            <ZoomControl position="topleft" zoomInTitle="Zoomer" zoomOutTitle="Dézoomer" />
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <PanTo pos={current.posXY} />
            {SHIPMENTS.map(s => (
              <span key={s.ref}>
                <Polyline positions={[s.fromXY, s.toXY]}
                  pathOptions={{ color: s.ref === selected ? "#f39c12" : "#1e3a8a", weight: s.ref === selected ? 3.5 : 2, opacity: s.ref === selected ? 0.95 : 0.45 }} />
                <Marker position={s.posXY} icon={truckIcon(s.vehicle, statusColor(s.status), s.ref === selected)}
                  eventHandlers={{ click: () => setSelected(s.ref) }}>
                  <Popup>{s.ref} · {s.vehicle} — {s.from} → {s.to}<br />{pick(lang, STATUS_META[s.status].en, STATUS_META[s.status].fr, STATUS_META[s.status].ar)} · ETA {s.eta}</Popup>
                </Marker>
              </span>
            ))}
          </MapContainer>
        </div>
        <p className="mt-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
          {pick(lang, "Tap a shipment in the list or on the map to highlight its route.",
            "Touchez une expédition dans la liste ou sur la carte pour mettre son trajet en avant.",
            "اضغط شحنة في القائمة أو على الخريطة لإبراز مسارها.")}
        </p>
      </Card>
      <div className="space-y-3 lg:col-span-2">
        {SHIPMENTS.map(s => (
          <button key={s.ref} onClick={() => setSelected(s.ref)}
            className={`block w-full rounded-2xl bg-white p-4 text-left ring-1 transition rtl:text-right dark:bg-[#1e293b] ${s.ref === selected ? "ring-2 ring-[#f39c12]" : "ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:ring-[#334155]"}`}>
            <span className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-[#1e3a8a] dark:text-[#f4c06a]">{s.ref}</strong>
              <StatusBadge status={s.status} lang={lang} />
            </span>
            <span className="mt-1 block font-semibold">{s.from} → {s.to}</span>
            <span className="mt-2 block"><Progress value={s.progress} /></span>
            <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
              <span>{s.pallets} {pick(lang, "pallets", "palettes", "منصة")}</span>
              <span>{pick(lang, "Vehicle", "Véhicule", "المركبة")} {s.vehicle}</span>
              <span>ETA {s.eta}</span>
              <span>{s.progress} %</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------- 3. Tournées ----------------------------- */

function Tournees({ lang }: { lang: Lang }) {
  const [stopIds, setStopIds] = useState<string[]>(["forbach", "metz", "thionville", "luxembourg", "nancy"]);
  const [toAdd, setToAdd] = useState("");
  const stops = stopIds.map(id => CITY_STOPS.find(c => c.id === id)!).filter(Boolean);
  const tour = useMemo(() => optimiseTour(DEPOT, stops), [stopIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const naiveKm = useMemo(() => {
    // Same stops in the order they were added, for comparison.
    let total = 0; let prev: TourStop = DEPOT;
    for (const s of [...stops, DEPOT]) {
      const dLat = (s.lat - prev.lat) * 111;
      const dLng = (s.lng - prev.lng) * 111 * Math.cos((prev.lat * Math.PI) / 180);
      total += Math.hypot(dLat, dLng) * 1.25; prev = s;
    }
    return total;
  }, [stopIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = Math.max(0, naiveKm - tour.totalKm);
  const hours = Math.floor(tour.drivingMin / 60);
  const minutes = Math.round(tour.drivingMin % 60);
  const available = CITY_STOPS.filter(c => !stopIds.includes(c.id));

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-2" title={pick(lang, "Delivery stops", "Points de livraison", "نقاط التسليم")}>
        <p className="mb-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
          {pick(lang, "Departure and return: Sarreguemines depot. Add or remove stops, the order is recalculated instantly.",
            "Départ et retour : dépôt de Sarreguemines. Ajoutez ou retirez des arrêts, l'ordre est recalculé aussitôt.",
            "الانطلاق والعودة: مستودع سارغومين. أضف أو احذف نقاطًا، ويُعاد حساب الترتيب فورًا.")}
        </p>
        <ul className="space-y-2">
          {stops.map(s => (
            <li key={s.id} className="flex items-center justify-between rounded-lg bg-[#f8fafc] px-3 py-2 ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
              <span className="flex items-center gap-2 font-semibold"><MapPin className="h-4 w-4 text-[#f39c12]" />{s.name}</span>
              <button onClick={() => setStopIds(stopIds.filter(id => id !== s.id))}
                aria-label={`${pick(lang, "Remove", "Retirer", "احذف")} ${s.name}`}
                className="rounded-md p-1.5 text-[#64748b] hover:bg-orange-100 hover:text-orange-700 dark:hover:bg-orange-900/40">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
          {stops.length === 0 && <li className="text-sm text-[#64748b]">{pick(lang, "No stop yet — add one below.", "Aucun arrêt — ajoutez-en un ci-dessous.", "لا نقاط بعد — أضف واحدة بالأسفل.")}</li>}
        </ul>
        <div className="mt-4 flex gap-2">
          <select value={toAdd} onChange={e => setToAdd(e.target.value)}
            className="w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 font-semibold outline-none focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#0f1117]">
            <option value="">{pick(lang, "Choose a city…", "Choisir une ville…", "اختر مدينة…")}</option>
            {available.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button disabled={!toAdd}
            onClick={() => { setStopIds([...stopIds, toAdd]); setToAdd(""); }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1e3a8a] px-4 py-2 font-bold text-white transition hover:bg-[#24449e] disabled:opacity-40">
            <Plus className="h-4 w-4" />{pick(lang, "Add", "Ajouter", "أضف")}
          </button>
        </div>
      </Card>

      <div className="space-y-5 lg:col-span-3">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: pick(lang, "Optimised distance", "Distance optimisée", "المسافة المحسّنة"), value: `${fmt(tour.totalKm)} km` },
            { label: pick(lang, "Total time (driving + stops)", "Temps total (conduite + arrêts)", "الوقت الكلي"), value: `${hours} h ${String(minutes).padStart(2, "0")}` },
            { label: pick(lang, "Fuel estimate", "Carburant estimé", "الوقود التقديري"), value: `${fmt(tour.fuelLitres)} L` },
            { label: pick(lang, "Saved vs added order", "Économisé vs ordre saisi", "التوفير"), value: saved > 1 ? `−${fmt(saved)} km` : "0 km" },
          ].map(k => (
            <div key={k.label} className="rounded-2xl bg-white p-4 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
              <p className="text-2xl font-bold text-[#1e3a8a] dark:text-[#f4c06a]">{k.value}</p>
              <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">{k.label}</p>
            </div>
          ))}
        </div>
        <Card title={pick(lang, "Best order found (nearest neighbour)", "Meilleur ordre trouvé (plus proche voisin)", "أفضل ترتيب (الأقرب أولًا)")}>
          <ol className="space-y-0">
            {tour.order.map((s, i) => (
              <li key={`${s.id}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                {i < tour.order.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-24px)] w-0.5 bg-[#e2e8f0] dark:bg-[#334155] rtl:left-auto rtl:right-[13px]" aria-hidden />}
                <span className={`z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${i === 0 || i === tour.order.length - 1 ? "bg-[#f39c12]" : "bg-[#1e3a8a]"}`}>
                  {i === 0 || i === tour.order.length - 1 ? "⌂" : i}
                </span>
                <span className="flex flex-1 flex-wrap items-baseline justify-between gap-2 pt-0.5">
                  <strong>{s.name}</strong>
                  {i < tour.legs.length && <span className="text-sm text-[#64748b]">→ {fmt(tour.legs[i].km)} km</span>}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
            {pick(lang, "Teaching estimate: straight-line distance × 1.25 for roads, 55 km/h average, 28 L/100 km, 20 min per stop.",
              "Estimation pédagogique : distance à vol d'oiseau × 1,25 pour la route, 55 km/h de moyenne, 28 L/100 km, 20 min par arrêt.",
              "تقدير تعليمي: المسافة المستقيمة × 1,25 للطريق، 55 كم/ساعة، 28 لتر/100 كم، 20 دقيقة لكل نقطة.")}
          </p>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------- 4. Flotte ------------------------------ */

function DueBadge({ days, lang }: { days: number; lang: Lang }) {
  const { status } = dueStatus(isoInDays(days), isoInDays(0));
  if (status === "late")
    return <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold text-orange-800 dark:bg-orange-900/50 dark:text-orange-200">
      <AlertTriangle className="h-3.5 w-3.5" />{pick(lang, `Overdue ${-days} d`, `En retard ${-days} j`, `متأخر ${-days} يوم`)}</span>;
  if (status === "soon")
    return <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-bold text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]">
      <Clock className="h-3.5 w-3.5" />{pick(lang, `In ${days} d`, `Dans ${days} j`, `بعد ${days} يوم`)}</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-bold text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]">
    <CheckCircle2 className="h-3.5 w-3.5" />OK</span>;
}

function Flotte({ lang }: { lang: Lang }) {
  const alerts = FLEET.flatMap(v => [v.maintenanceInDays, v.insuranceInDays, v.inspectionInDays]).filter(d => d <= 30).length;
  const rows: { key: keyof Vehicle; en: string; fr: string; ar: string }[] = [
    { key: "maintenanceInDays", en: "Maintenance", fr: "Entretien", ar: "الصيانة" },
    { key: "insuranceInDays", en: "Insurance", fr: "Assurance", ar: "التأمين" },
    { key: "inspectionInDays", en: "Technical inspection", fr: "Contrôle technique", ar: "الفحص التقني" },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#162c66] p-5 text-white">
        <Truck className="h-8 w-8 text-[#f4c06a]" />
        <p className="text-lg font-bold">
          {pick(lang, `${FLEET.length} vehicles · ${alerts} deadlines within 30 days or overdue`,
            `${FLEET.length} véhicules · ${alerts} échéances sous 30 jours ou en retard`,
            `${FLEET.length} مركبات · ${alerts} مواعيد خلال 30 يومًا أو متأخرة`)}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FLEET.map(v => (
          <article key={v.id} className="rounded-xl bg-white p-5 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#1e3a8a] dark:text-[#f4c06a]">{v.id}</h3>
                <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">{v.model}</p>
              </div>
              <span className="rounded-lg bg-[#e6f0ff] p-2 text-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f4c06a]"><Truck className="h-5 w-5" /></span>
            </div>
            <p className="mt-3 text-sm"><strong>{fmt(v.km)} km</strong> {pick(lang, "on the clock", "au compteur", "على العداد")}</p>
            <ul className="mt-3 space-y-2 border-t border-[#f1f5f9] pt-3 dark:border-[#334155]/60">
              {rows.map(r => {
                const days = v[r.key] as number;
                return (
                  <li key={r.key} className="flex items-center justify-between gap-2 text-sm">
                    <span>{pick(lang, r.en, r.fr, r.ar)}<span className="block text-xs text-[#94a3b8]">{new Date(isoInDays(days)).toLocaleDateString("fr-FR")}</span></span>
                    <DueBadge days={days} lang={lang} />
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ----------------------- 5. Rentabilité ---------------------------- */

function Rentabilite({ lang, initialDistanceKm, initialPriceEur, initialHours, initialTollsEur, initialPallets, initialDays }: {
  lang: Lang; initialDistanceKm?: number; initialPriceEur?: number;
  initialHours?: number; initialTollsEur?: number;
  initialPallets?: number; initialDays?: number;
}) {
  const fromTrip = Boolean(initialDistanceKm && initialDistanceKm > 0);
  const [distance, setDistance] = useState(fromTrip ? initialDistanceKm! : 420);
  const [consumption, setConsumption] = useState(CNR_DEFAULTS.consumptionL100);
  const [fuelPrice, setFuelPrice] = useState(CNR_DEFAULTS.fuelPriceEur);
  // From a calculated trip: tolls estimated from distance (0,12 €/km),
  // driver hours = driving + loading/unloading. Both stay editable.
  // Tolls enter the trinôme once, inside CK — never counted twice.
  const [tolls, setTolls] = useState(initialTollsEur !== undefined ? initialTollsEur : 64);
  const [variablePerKm, setVariablePerKm] = useState(CNR_DEFAULTS.variablePerKmEur);
  const [wage, setWage] = useState(CNR_DEFAULTS.driverHourEur);
  const [hours, setHours] = useState(initialHours !== undefined && initialHours > 0 ? initialHours : 7.5);
  const [dailyFixed, setDailyFixed] = useState(CNR_DEFAULTS.dailyFixedEur);
  const [days, setDays] = useState(initialDays !== undefined && initialDays > 0 ? initialDays : 1);
  const [pallets, setPallets] = useState(initialPallets !== undefined && initialPallets > 0 ? initialPallets : 12);
  const [targetMargin, setTargetMargin] = useState(CNR_DEFAULTS.targetMarginPct);
  const [price, setPrice] = useState(initialPriceEur && initialPriceEur > 0 ? Math.round(initialPriceEur) : 780);

  // Trinôme CNR: CK (kilométrique) + CC (conducteur) + CJ (journalier).
  const cnr = cnrBreakdown({
    distanceKm: distance, consumptionL100: consumption, fuelPriceEur: fuelPrice,
    tollsEur: tolls, variablePerKmEur: variablePerKm,
    driverHourEur: wage, driverHours: hours,
    dailyFixedEur: dailyFixed, days, pallets, targetMarginPct: targetMargin,
  });
  // Net profit vs the price charged, on the same CNR total cost:
  // tripProfit's "other" carries pneumatiques/entretien + CJ so its total
  // is exactly CK + CC + CJ (fuel + tolls + wage + other).
  const r = tripProfit({
    distanceKm: distance, consumptionL100: consumption, fuelPriceEur: fuelPrice,
    tollsEur: tolls, wageEurPerHour: wage, hours,
    otherEur: cnr.variableEur + cnr.cjEur, priceChargedEur: price,
  });
  const terms = [
    {
      code: "CK", color: "#1e3a8a", value: cnr.ckEur, pct: cnr.ckPct,
      title: pick(lang, "Kilometre cost", "Coût kilométrique", "التكلفة الكيلومترية"),
      explain: pick(lang, "Grows with every kilometre driven.", "Augmente à chaque kilomètre roulé.", "تزيد مع كل كيلومتر."),
      lines: [
        [pick(lang, "Fuel", "Carburant", "الوقود"), cnr.fuelEur],
        [pick(lang, "Tolls (once, here)", "Péages (une seule fois, ici)", "رسوم الطريق (مرة واحدة، هنا)"), cnr.tollsEur],
        [pick(lang, "Tyres + variable maintenance", "Pneumatiques + entretien variable", "إطارات + صيانة متغيرة"), cnr.variableEur],
      ] as [string, number][],
    },
    {
      code: "CC", color: "#f39c12", value: cnr.ccEur, pct: cnr.ccPct,
      title: pick(lang, "Driver cost", "Coût conducteur", "تكلفة السائق"),
      explain: pick(lang, "Salary + charges × service hours (driving + loading/unloading).", "Salaire + charges × heures de service (conduite + chargement/déchargement).", "الأجر + الأعباء × ساعات الخدمة (قيادة + تحميل/تفريغ)."),
      lines: [
        [`${fmt(wage, 2)} €/h × ${fmt(hours, 1)} h`, cnr.ccEur],
      ] as [string, number][],
    },
    {
      code: "CJ", color: "#94a3b8", value: cnr.cjEur, pct: cnr.cjPct,
      title: pick(lang, "Daily fixed cost", "Coût journalier (fixes)", "التكلفة اليومية الثابتة"),
      explain: pick(lang, "Vehicle, insurance and structure, paid every day the truck is committed.", "Véhicule, assurance et structure, payés chaque jour d'engagement du camion.", "المركبة والتأمين والهيكل، تُدفع كل يوم التزام."),
      lines: [
        [`${fmt(dailyFixed)} €/${pick(lang, "day", "jour", "يوم")} × ${fmt(days, days % 1 ? 1 : 0)} ${pick(lang, "day(s)", "jour(s)", "يوم")}`, cnr.cjEur],
      ] as [string, number][],
    },
  ];
  const positive = r.netEur >= 0;
  const report = [
    pick(lang, "CNR cost breakdown (CK + CC + CJ) — Lazard Transport", "Coût de revient trinôme CNR (CK + CC + CJ) — Lazard Transport", "تفكيك تكلفة CNR (CK + CC + CJ) — Lazard Transport"),
    `${pick(lang, "Distance", "Distance", "المسافة")} : ${fmt(distance)} km · ${fmt(pallets)} ${pick(lang, "pallets", "palettes", "منصة")} · ${fmt(hours, 1)} h · ${fmt(days, days % 1 ? 1 : 0)} ${pick(lang, "day(s)", "jour(s)", "يوم")}`,
    `CK ${pick(lang, "kilometre", "kilométrique", "كيلومتري")} : ${fmt(cnr.ckEur, 2)} € (${pick(lang, "fuel", "carburant", "وقود")} ${fmt(cnr.fuelEur, 2)} € + ${pick(lang, "tolls", "péages", "رسوم")} ${fmt(cnr.tollsEur, 2)} € + ${pick(lang, "tyres/maintenance", "pneus/entretien", "إطارات/صيانة")} ${fmt(cnr.variableEur, 2)} €)`,
    `CC ${pick(lang, "driver", "conducteur", "سائق")} : ${fmt(cnr.ccEur, 2)} €`,
    `CJ ${pick(lang, "daily fixed", "journalier", "يومي")} : ${fmt(cnr.cjEur, 2)} €`,
    `${pick(lang, "Total cost", "Coût total", "التكلفة الكلية")} : ${fmt(cnr.totalEur, 2)} € · ${fmt(cnr.costPerKm, 2)} €/km · ${fmt(cnr.costPerPallet, 2)} €/${pick(lang, "pallet", "palette", "منصة")}`,
    `${pick(lang, "Advised selling price", "Prix de vente conseillé", "سعر البيع المقترح")} (${pick(lang, "target margin", "marge cible", "الهامش المستهدف")} ${fmt(targetMargin)} %) : ${fmt(cnr.advisedPriceEur, 2)} €`,
  ].join("\n");
  const groupHead = (code: string, title: string) => (
    <p className="col-span-2 mt-1 flex items-center gap-2 text-xs font-black uppercase tracking-wide text-[#162c66] dark:text-[#f4c06a]">
      <span className="rounded bg-[#162c66] px-1.5 py-0.5 text-white dark:bg-[#f39c12] dark:text-[#0f172a]">{code}</span>{title}
    </p>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-2" title={pick(lang, "Trip inputs — CNR trinôme", "Données du trajet — trinôme CNR", "بيانات الرحلة — ثلاثية CNR")}>
        <div className="grid grid-cols-2 gap-4">
          <NumField label={pick(lang, "Distance", "Distance", "المسافة")} value={distance} onChange={setDistance} suffix="km" />
          <NumField label={pick(lang, "Pallets carried", "Palettes transportées", "المنصات المنقولة")} value={pallets} onChange={setPallets} suffix="pal." />
          {groupHead("CK", pick(lang, "Kilometre cost", "Coût kilométrique", "التكلفة الكيلومترية"))}
          <NumField label={pick(lang, "Consumption", "Consommation", "الاستهلاك")} value={consumption} onChange={setConsumption} suffix="L/100" />
          <NumField label={pick(lang, "Fuel price", "Prix du carburant", "سعر الوقود")} value={fuelPrice} onChange={setFuelPrice} suffix="€/L" step={0.01} />
          <NumField label={pick(lang, "Tolls (whole trip)", "Péages (trajet entier)", "رسوم الطريق (الرحلة كاملة)")} value={tolls} onChange={setTolls} suffix="€" />
          <NumField label={pick(lang, "Tyres + maintenance", "Pneus + entretien variable", "إطارات + صيانة")} value={variablePerKm} onChange={setVariablePerKm} suffix="€/km" step={0.01} />
          {groupHead("CC", pick(lang, "Driver cost", "Coût conducteur", "تكلفة السائق"))}
          <NumField label={pick(lang, "Driver salary + charges", "Conducteur salaire + charges", "السائق أجر + أعباء")} value={wage} onChange={setWage} suffix="€/h" step={0.5} />
          <NumField label={pick(lang, "Service hours", "Heures de service", "ساعات الخدمة")} value={hours} onChange={setHours} suffix="h" step={0.5} />
          {groupHead("CJ", pick(lang, "Daily fixed cost", "Coût journalier (fixes)", "التكلفة اليومية الثابتة"))}
          <NumField label={pick(lang, "Vehicle + insurance + structure", "Véhicule + assurance + structure", "مركبة + تأمين + هيكل")} value={dailyFixed} onChange={setDailyFixed} suffix="€/j" step={5} />
          <NumField label={pick(lang, "Mission days", "Jours de mission", "أيام المهمة")} value={days} onChange={setDays} suffix="j" step={0.5} />
          {groupHead("€", pick(lang, "Selling price", "Prix de vente", "سعر البيع"))}
          <NumField label={pick(lang, "Target margin", "Marge cible", "الهامش المستهدف")} value={targetMargin} onChange={setTargetMargin} suffix="%" step={1} />
          <NumField label={pick(lang, "Price charged", "Prix facturé au client", "السعر للزبون")} value={price} onChange={setPrice} suffix="€" step={10} />
        </div>
        <p className="mt-3 text-xs text-[#64748b] dark:text-[#94a3b8]">
          {pick(lang,
            "Default values to adjust (40 t semi): 28 L/100 km, fuel 1.72 €/L, tyres + maintenance 0.10 €/km, driver 21 €/h charges included, fixed costs 180 €/day, target margin 10 % of the selling price.",
            "Valeurs par défaut à ajuster (semi 40 t) : 28 L/100 km, carburant 1,72 €/L, pneus + entretien 0,10 €/km, conducteur 21 €/h charges comprises, fixes 180 €/jour, marge cible 10 % du prix de vente.",
            "قيم افتراضية قابلة للتعديل (مقطورة 40 طن): 28 لتر/100 كم، وقود 1,72 €/لتر، إطارات + صيانة 0,10 €/كم، سائق 21 €/ساعة شامل الأعباء، ثابت 180 €/يوم، هامش مستهدف 10٪ من سعر البيع.")}
        </p>
        {fromTrip && (
          <p className="mt-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
            {pick(lang,
              `From your trip: distance, pallets, service hours (driving + loading/unloading, ${fmt(hours, 1)} h), mission days and tolls estimated at 0.12 €/km are pre-filled — adjust the tolls to the real amount. Price rounded to the nearest euro${initialPriceEur ? ` (${fmt(initialPriceEur, 2)} € → ${fmt(Math.round(initialPriceEur))} €)` : ""}.`,
              `Depuis votre trajet : distance, palettes, heures de service (conduite + chargement/déchargement, ${fmt(hours, 1)} h), jours de mission et péages estimés à 0,12 €/km sont pré-remplis — ajustez les péages au montant réel. Prix arrondi à l'euro${initialPriceEur ? ` (${fmt(initialPriceEur, 2)} € → ${fmt(Math.round(initialPriceEur))} €)` : ""}.`,
              `من رحلتك: المسافة والمنصات وساعات الخدمة (قيادة + تحميل/تفريغ، ${fmt(hours, 1)} س) وأيام المهمة ورسوم الطريق المقدّرة بـ0,12 €/كم مملوءة مسبقًا — عدّل الرسوم حسب المبلغ الحقيقي.`)}
          </p>
        )}
      </Card>
      <div className="space-y-5 lg:col-span-3">
        <div className={`rounded-2xl p-5 text-white ${positive ? "bg-[#162c66]" : "bg-[#9a3412]"}`}>
          <p className="text-sm font-semibold uppercase tracking-wide opacity-80">
            {pick(lang, "Net profit on this trip", "Bénéfice net du trajet", "الربح الصافي للرحلة")}
          </p>
          <p className="mt-1 text-4xl font-bold">{positive ? "+" : ""}{fmt(r.netEur, 2)} €</p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm opacity-90">
            <span>{pick(lang, "Margin", "Marge", "الهامش")} : <strong>{fmt(r.marginPct, 1)} %</strong></span>
            <span>{pick(lang, "Break-even price", "Prix d'équilibre", "سعر التعادل")} : <strong>{fmt(r.breakEvenEur, 2)} €</strong></span>
          </p>
        </div>
        <Card title={pick(lang, "CNR trinôme: CK + CC + CJ", "Trinôme CNR : CK + CC + CJ", "ثلاثية CNR: ‏CK + CC + CJ")}>
          <div className="flex h-5 w-full overflow-hidden rounded-full" role="img" aria-label={pick(lang, "CK CC CJ stacked bar", "Barre empilée CK CC CJ", "شريط CK CC CJ")}>
            {terms.map(t => (
              <div key={t.code} style={{ width: `${cnr.totalEur ? (t.value / cnr.totalEur) * 100 : 0}%`, background: t.color }} />
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {terms.map(t => (
              <div key={t.code} className="rounded-xl bg-[#f8fafc] p-3 ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
                <p className="flex items-center gap-2 text-sm font-black text-[#162c66] dark:text-[#f4c06a]">
                  <span className="h-3 w-3 rounded" style={{ background: t.color }} />
                  {t.code} · {t.title}
                </p>
                <p className="mt-1 text-xl font-bold">{fmt(t.value, 2)} € <span className="text-sm font-semibold text-[#64748b]">({fmt(t.pct, 0)} %)</span></p>
                <p className="mt-1 text-xs leading-snug text-[#64748b] dark:text-[#94a3b8]">{t.explain}</p>
                <ul className="mt-2 space-y-1 border-t border-[#e2e8f0] pt-2 text-xs dark:border-[#334155]">
                  {t.lines.map(([label, value]) => (
                    <li key={label} className="flex items-baseline justify-between gap-2">
                      <span className="text-[#475569] dark:text-[#cbd5e1]">{label}</span>
                      <strong className="shrink-0">{fmt(value, 2)} €</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: pick(lang, "Total cost (CK+CC+CJ)", "Coût total (CK+CC+CJ)", "التكلفة الكلية"), value: `${fmt(cnr.totalEur, 2)} €` },
              { label: pick(lang, "Cost per km", "Coût au km", "التكلفة للكم"), value: `${fmt(cnr.costPerKm, 2)} €/km` },
              { label: pick(lang, "Cost per pallet", "Coût par palette", "التكلفة للمنصة"), value: `${fmt(cnr.costPerPallet, 2)} €` },
              { label: `${pick(lang, "Advised price", "Prix de vente conseillé", "سعر البيع المقترح")} (${fmt(targetMargin)} %)`, value: `${fmt(cnr.advisedPriceEur, 2)} €` },
            ].map(k => (
              <div key={k.label} className="rounded-xl bg-[#e6f0ff] p-3 text-center dark:bg-[#162c66]/50">
                <p className="text-lg font-black text-[#162c66] dark:text-[#f4c06a]">{k.value}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1]">{k.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
            {pick(lang,
              "Advised price = total cost ÷ (1 − target margin): the margin kept is that share of the selling price. Tolls are counted once, inside CK.",
              "Prix conseillé = coût total ÷ (1 − marge cible) : la marge gardée vaut cette part du prix de vente. Les péages sont comptés une seule fois, dans CK.",
              "السعر المقترح = التكلفة الكلية ÷ (1 − الهامش المستهدف): الهامش المحفوظ هو تلك الحصة من سعر البيع. رسوم الطريق تُحسب مرة واحدة داخل CK.")}
            {" "}
            {positive
              ? pick(lang, "The price charged covers all costs.", "Le prix facturé couvre tous les coûts.", "السعر للزبون يغطي كل التكاليف.")
              : pick(lang, "Warning: at the price charged, the trip loses money.", "Attention : au prix facturé, le trajet perd de l'argent.", "انتبه: بالسعر الحالي تخسر الرحلة.")}
          </p>
          <div className="mt-4">
            <CopyReportButton
              report={report}
              label={pick(lang, "Copy the report", "Copier le rapport", "انسخ التقرير")}
              copiedLabel={pick(lang, "Copied!", "Copié !", "تم النسخ!")}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------ 6. Documents ----------------------------- */

const DOC_TYPES = [
  { id: "cmr", title: "Lettre de voiture CMR", desc: ["International road consignment note: proof of the transport contract.", "Contrat de transport routier international : preuve du contrat.", "عقد النقل البري الدولي: دليل عقد النقل."] },
  { id: "bl", title: "Bon de livraison", desc: ["Delivery note signed by the receiver on arrival.", "Document signé par le destinataire à la livraison.", "وثيقة يوقّعها المستلم عند التسليم."] },
  { id: "facture", title: "Facture de transport", desc: ["Invoice for the transport service, with VAT.", "Facture de la prestation de transport, avec TVA.", "فاتورة خدمة النقل مع الضريبة."] },
  { id: "lv", title: "Lettre de voiture nationale", desc: ["National consignment note for domestic transport.", "Lettre de voiture pour le transport intérieur.", "وثيقة نقل للشحنات الداخلية."] },
] as const;

function DocumentsPro({ lang }: { lang: Lang }) {
  const [docId, setDocId] = useState<(typeof DOC_TYPES)[number]["id"]>("cmr");
  const [sender, setSender] = useState("Lazard Transport — Sarreguemines");
  const [receiver, setReceiver] = useState("Client — Strasbourg");
  const [goods, setGoods] = useState("12 palettes EUR — cartons");
  const [weight, setWeight] = useState(4800);
  const [fromCity, setFromCity] = useState("Sarreguemines");
  const [toCity, setToCity] = useState("Strasbourg");
  const [amount, setAmount] = useState(780);
  const [reference, setReference] = useState("LT-2026-001");
  const [docTitle, setDocTitle] = useState("");
  const doc = DOC_TYPES.find(d => d.id === docId)!;
  const today = new Date().toLocaleDateString("fr-FR");
  const tva = amount * 0.2;
  const textField = (label: string, value: string, set: (v: string) => void) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#475569] dark:text-[#cbd5e1]">{label}</span>
      <input value={value} onChange={e => set(e.target.value)}
        className="w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 font-semibold outline-none focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#0f1117]" />
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {DOC_TYPES.map(d => (
          <button key={d.id} onClick={() => setDocId(d.id)}
            className={`rounded-2xl bg-white p-4 text-left ring-1 transition rtl:text-right dark:bg-[#1e293b] ${docId === d.id ? "ring-2 ring-[#f39c12]" : "ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:ring-[#334155]"}`}>
            <FileText className="mb-2 h-6 w-6 text-[#1e3a8a] dark:text-[#f4c06a]" />
            <strong className="block">{d.title}</strong>
            <span className="mt-1 block text-sm text-[#64748b] dark:text-[#94a3b8]">{pick(lang, d.desc[0], d.desc[1], d.desc[2])}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2" title={pick(lang, "Fill in the document", "Remplir le document", "املأ الوثيقة")}>
          <div className="space-y-4">
            {textField(pick(lang, "Sender", "Expéditeur", "المرسِل"), sender, setSender)}
            {textField(pick(lang, "Receiver", "Destinataire", "المستلم"), receiver, setReceiver)}
            <div className="grid grid-cols-2 gap-3">
              {textField(pick(lang, "From", "Départ", "من"), fromCity, setFromCity)}
              {textField(pick(lang, "To", "Arrivée", "إلى"), toCity, setToCity)}
            </div>
            {textField(pick(lang, "Goods", "Marchandise", "البضاعة"), goods, setGoods)}
            <div className="grid grid-cols-2 gap-3">
              {textField(pick(lang, "Reference", "Référence", "المرجع"), reference, setReference)}
              {textField(pick(lang, "Document title (optional)", "Titre du document (optionnel)", "عنوان الوثيقة (اختياري)"), docTitle, setDocTitle)}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumField label={pick(lang, "Weight", "Poids", "الوزن")} value={weight} onChange={setWeight} suffix="kg" step={100} />
              <NumField label={pick(lang, "Amount excl. VAT", "Montant HT", "المبلغ بدون ضريبة")} value={amount} onChange={setAmount} suffix="€" step={10} />
            </div>
            <button onClick={() => window.print()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-3 font-bold text-white transition hover:bg-[#24449e]">
              <Printer className="h-5 w-5" />
              {pick(lang, "Print / save as PDF", "Imprimer / enregistrer en PDF", "اطبع / احفظ PDF")}
            </button>
          </div>
        </Card>

        <div className="lg:col-span-3">
          <div className="pro-doc-print rounded-2xl bg-white p-6 text-[#0f172a] ring-1 ring-[#e2e8f0] dark:ring-[#334155] sm:p-8">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b-[3px] border-[#1e3a8a] pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#162c66]">Lazard Transport</p>
                <h3 className="mt-1 text-2xl font-bold text-[#1e3a8a]">{docTitle.trim() || doc.title}</h3>
              </div>
              <p className="rounded-md bg-[#fef3c7] px-2.5 py-1 text-xs font-bold text-[#92400e]">
                {pick(lang, "Teaching model — not an official document", "Modèle pédagogique — document non officiel", "نموذج تعليمي — ليست وثيقة رسمية")}
              </p>
            </header>
            <dl className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              {[
                [pick(lang, "Date", "Date", "التاريخ"), today],
                [pick(lang, "Reference", "Référence", "المرجع"), reference],
                [pick(lang, "Sender", "Expéditeur", "المرسِل"), sender],
                [pick(lang, "Receiver", "Destinataire", "المستلم"), receiver],
                [pick(lang, "Loading place", "Lieu de chargement", "مكان التحميل"), fromCity],
                [pick(lang, "Delivery place", "Lieu de livraison", "مكان التسليم"), toCity],
                [pick(lang, "Goods", "Marchandise", "البضاعة"), goods],
                [pick(lang, "Gross weight", "Poids brut", "الوزن الإجمالي"), `${fmt(weight)} kg`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-[#f1f5f9] pb-2">
                  <dt className="font-semibold text-[#64748b]">{k}</dt><dd className="text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            {docId === "facture" && (
              <table className="mt-5 w-full text-sm">
                <tbody>
                  <tr className="border-b border-[#e2e8f0]"><td className="py-2">{pick(lang, "Transport service excl. VAT", "Prestation de transport HT", "خدمة النقل بدون ضريبة")}</td><td className="py-2 text-right font-bold">{fmt(amount, 2)} €</td></tr>
                  <tr className="border-b border-[#e2e8f0]"><td className="py-2">TVA 20 %</td><td className="py-2 text-right font-bold">{fmt(tva, 2)} €</td></tr>
                  <tr><td className="py-2 font-bold">Total TTC</td><td className="py-2 text-right text-lg font-bold text-[#1e3a8a]">{fmt(amount + tva, 2)} €</td></tr>
                </tbody>
              </table>
            )}
            {docId !== "facture" && (
            <div className="mt-8 grid grid-cols-2 gap-8 text-sm">
              <div><p className="font-semibold text-[#64748b]">{pick(lang, "Sender signature", "Signature expéditeur", "توقيع المرسِل")}</p>
                <div className="mt-10 border-t border-[#cbd5e1]" /></div>
              <div><p className="font-semibold text-[#64748b]">{pick(lang, "Receiver signature", "Signature destinataire", "توقيع المستلم")}</p>
                <div className="mt-10 border-t border-[#cbd5e1]" /></div>
            </div>
            )}
            <footer className="mt-8 border-t-2 border-[#162c66] pt-3 text-xs text-[#64748b]">
              {pick(lang, "Example generated on Lazard Transport. Real CMR / invoices follow official forms.",
                "Exemple généré sur Lazard Transport. Les vrais CMR et factures suivent les formulaires officiels.",
                "مثال من موقع Lazard Transport. الوثائق الرسمية تتبع نماذج رسمية.")}
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------- Individual modules, merged into their sections ------------- */
/* No grouped "Outils pro" shell: each module lives with what it relates to
   (dashboard on the Transport overview, suivi with the trip map, tournées +
   flotte with the driver, rentabilité with price, documents with Incoterms). */

function ModuleHead({ title, sub, lang }: { title: [string, string, string]; sub: [string, string, string]; lang: Lang }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 className="text-xl font-bold text-[#0f172a] dark:text-[#f8fafc]">{pick(lang, title[0], title[1], title[2])}</h3>
        <p className="mt-1 max-w-2xl text-sm text-[#4b5563] dark:text-[#cbd5e1]">{pick(lang, sub[0], sub[1], sub[2])}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#fef3c7] px-2.5 py-1 text-xs font-bold text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]">
        <AlertTriangle className="h-3.5 w-3.5" />
        {pick(lang, "Demo data (example)", "Données d'exemple", "بيانات تجريبية (مثال)")}
      </span>
    </div>
  );
}

export function DashboardModule() {
  const { lang } = useApp();
  return (
    <div>
      <ModuleHead lang={lang}
        title={["Operations dashboard", "Tableau de bord d'exploitation", "لوحة قيادة العمليات"]}
        sub={["Fleet, routes, performance and alerts at a glance — like a real transport company.",
              "Flotte, tournées, performances et alertes en un coup d'œil — comme une vraie entreprise de transport.",
              "الأسطول والمسارات والأداء والتنبيهات بنظرة واحدة — مثل شركة نقل حقيقية."]} />
      <Dashboard lang={lang} />
    </div>
  );
}

export function SuiviModule() {
  const { lang } = useApp();
  return (
    <div>
      <ModuleHead lang={lang}
        title={["Shipment tracking", "Suivi des transports", "تتبع الشحنات"]}
        sub={["Example fleet on the map: tap a shipment to highlight its route and status.",
              "Flotte d'exemple sur la carte : touchez une expédition pour voir son trajet et son statut.",
              "أسطول تجريبي على الخريطة: اضغط شحنة لإبراز مسارها وحالتها."]} />
      <Suivi lang={lang} />
    </div>
  );
}

export function TourneesModule() {
  const { lang } = useApp();
  return (
    <div>
      <ModuleHead lang={lang}
        title={["Route optimisation", "Optimisation des tournées", "تحسين المسارات"]}
        sub={["Order the stops of a round trip: best order, distance, time and fuel.",
              "Ordonnez les arrêts d'une tournée : meilleur ordre, distance, temps et carburant.",
              "رتّب محطات جولة: أفضل ترتيب ومسافة ووقت ووقود."]} />
      <Tournees lang={lang} />
    </div>
  );
}

export function FlotteModule() {
  const { lang } = useApp();
  return (
    <div>
      <ModuleHead lang={lang}
        title={["Fleet management", "Gestion de flotte", "إدارة الأسطول"]}
        sub={["Vehicles with maintenance, insurance and technical-inspection due dates.",
              "Véhicules avec échéances d'entretien, d'assurance et de contrôle technique.",
              "مركبات مع مواعيد الصيانة والتأمين والفحص التقني."]} />
      <Flotte lang={lang} />
    </div>
  );
}

export function RentabiliteModule({ initialDistanceKm, initialPriceEur, initialHours, initialTollsEur, initialPallets, initialDays }: {
  initialDistanceKm?: number; initialPriceEur?: number; initialHours?: number; initialTollsEur?: number;
  initialPallets?: number; initialDays?: number;
}) {
  const { lang } = useApp();
  return (
    <div>
      <ModuleHead lang={lang}
        title={["Profitability calculator", "Calculateur de rentabilité", "حاسبة الربحية"]}
        sub={["CNR trinôme CK + CC + CJ: kilometre, driver and daily costs, cost per km and per pallet, advised selling price.",
              "Trinôme CNR CK + CC + CJ : coûts kilométrique, conducteur et journalier, coût au km et par palette, prix de vente conseillé.",
              "ثلاثية CNR ‏CK + CC + CJ: تكاليف كيلومترية وسائق ويومية، تكلفة الكم والمنصة، وسعر البيع المقترح."]} />
      <Rentabilite lang={lang} initialDistanceKm={initialDistanceKm} initialPriceEur={initialPriceEur} initialHours={initialHours} initialTollsEur={initialTollsEur} initialPallets={initialPallets} initialDays={initialDays} />
    </div>
  );
}

export function DocumentsModule() {
  const { lang } = useApp();
  return (
    <div>
      <ModuleHead lang={lang}
        title={["Transport documents", "Documents de transport", "وثائق النقل"]}
        sub={["Generate a CMR, delivery note or invoice, edit every label, then print it.",
              "Générez un CMR, un bon de livraison ou une facture, modifiez chaque libellé, puis imprimez-le.",
              "أنشئ CMR أو وثيقة تسليم أو فاتورة، عدّل كل عنوان، ثم اطبعها."]} />
      <DocumentsPro lang={lang} />
    </div>
  );
}
