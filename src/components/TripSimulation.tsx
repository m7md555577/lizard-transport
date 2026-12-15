import { useEffect, useMemo, useRef, useState } from "react";
import { BedDouble, Coffee, Forklift, Package, Pause, Play, RotateCcw, Truck } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import { pointAlongPolyline, routeStops, simulationAt, type SimBlock } from "@/lib/visuals";

/*
 * Animated trip simulation: a truck moves along the route while a time
 * slider / play button walks through the driver timeline. The truck only
 * advances during driving blocks; it stops for breaks and nightly rest.
 * Without a calculated trip, a demo route is shown so the feature is visible.
 */

const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

export interface TripSimulationProps {
  /** [lat, lon][] route polyline, or null for the demo route */
  polyline: [number, number][] | null;
  blocks: SimBlock[] | null;
  totalKm: number | null;
  startDate: Date | null;
  fromLabel?: string;
  toLabel?: string;
}

// Demo: Sarreguemines → Nancy → Dijon → Lyon (approximate waypoints).
const DEMO_POLYLINE: [number, number][] = [
  [49.11, 7.07], [48.95, 6.85], [48.69, 6.18], [48.35, 5.9], [47.9, 5.6],
  [47.32, 5.04], [46.85, 4.9], [46.3, 4.83], [45.76, 4.83],
];
const DEMO_BLOCKS: SimBlock[] = [
  { type: "loading", minutes: 30 },
  { type: "drive", minutes: 270, km: 300 },
  { type: "break", minutes: 45 },
  { type: "drive", minutes: 180, km: 200 },
  { type: "rest", minutes: 660 },
  { type: "drive", minutes: 90, km: 95 },
  { type: "unloading", minutes: 30 },
];
const DEMO_KM = 595;

const BLOCK_COLOR: Record<SimBlock["type"], string> = {
  loading: "#f4c06a", drive: "#1e3a8a", break: "#f39c12", rest: "#64748b", unloading: "#f4c06a",
};

export default function TripSimulation(props: TripSimulationProps) {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, en, fr, ar);
  const isDemo = !props.polyline?.length || !props.blocks?.length;
  const polyline = isDemo ? DEMO_POLYLINE : props.polyline!;
  const blocks = isDemo ? DEMO_BLOCKS : props.blocks!;
  const totalKm = isDemo ? DEMO_KM : (props.totalKm ?? 0);
  const start = useMemo(() => {
    if (!isDemo && props.startDate) return props.startDate;
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(6, 0, 0, 0); return d;
  }, [isDemo, props.startDate]);

  const totalMin = blocks.reduce((s, b) => s + b.minutes, 0);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);

  // Reset when a new trip arrives.
  useEffect(() => { setElapsed(0); setPlaying(false); }, [polyline, blocks]);

  useEffect(() => {
    if (!playing) return;
    lastRef.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastRef.current) / 1000;
      lastRef.current = now;
      // Full trip plays in ~30 seconds.
      setElapsed(prev => {
        const next = prev + dt * (totalMin / 30);
        if (next >= totalMin) { setPlaying(false); return totalMin; }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [playing, totalMin]);

  const state = simulationAt(blocks, elapsed, totalKm);
  const now = new Date(start.getTime() + elapsed * 60000);
  const fmtClock = (d: Date) => d.toLocaleString(
    lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR",
    { weekday: "short", hour: "2-digit", minute: "2-digit" });

  // Project polyline into an SVG viewBox (simple equirectangular fit).
  const { path, truckXY, fromXY, toXY, stops } = useMemo(() => {
    const W = 800, H = 360, pad = 46;
    const lats = polyline.map(p => p[0]), lons = polyline.map(p => p[1]);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const spanLat = Math.max(0.2, maxLat - minLat), spanLon = Math.max(0.2, maxLon - minLon);
    const scale = Math.min((W - 2 * pad) / spanLon, (H - 2 * pad) / spanLat);
    const ox = (W - spanLon * scale) / 2, oy = (H - spanLat * scale) / 2;
    const proj = (p: [number, number]): [number, number] => [
      ox + (p[1] - minLon) * scale,
      oy + (maxLat - p[0]) * scale,
    ];
    const pts = polyline.map(proj);
    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const truck = pointAlongPolyline(polyline, state.fraction);
    const stops = routeStops(blocks, totalKm).map(stop => {
      const at = pointAlongPolyline(polyline, stop.fraction);
      return { ...stop, xy: at ? proj(at) : pts[0] };
    });
    return { path: d, truckXY: truck ? proj(truck) : pts[0], fromXY: pts[0], toXY: pts[pts.length - 1], stops };
  }, [polyline, state.fraction, blocks, totalKm]);

  const status = (() => {
    if (state.finished) return { icon: <Package className="h-5 w-5" />, text: blocks.some(b => b.leg === 2) ? L("Back at origin — round trip finished.", "Retour au départ — aller-retour terminé.", "عاد إلى الانطلاق — انتهت رحلة الذهاب والعودة.") : L("Delivered — trip finished.", "Livré — trajet terminé.", "تم التسليم — انتهت الرحلة.") };
    switch (state.block?.type) {
      case "loading": return { icon: <Forklift className="h-5 w-5" />, text: state.block.leg === 2 ? L("Return loading at destination…", "Chargement retour à destination…", "جارٍ تحميل العودة في الوجهة…") : L("Loading at the warehouse…", "Chargement à l'entrepôt…", "جارٍ التحميل في المستودع…") };
      case "drive": return { icon: <Truck className="h-5 w-5" />, text: state.block.leg === 2 ? L("Driving back to origin.", "Conduite retour vers le départ.", "يقود عائدًا إلى الانطلاق.") : L("Driving on the road.", "En route, le chauffeur conduit.", "على الطريق، السائق يقود.") };
      case "break": return { icon: <Coffee className="h-5 w-5" />, text: L("Break — truck stopped (45 min rule).", "Pause — camion arrêté (règle des 45 min).", "استراحة — الشاحنة متوقفة (قاعدة 45 دقيقة).") };
      case "rest": return { icon: <BedDouble className="h-5 w-5" />, text: L("Daily rest — driver sleeping, truck parked.", "Repos journalier — le chauffeur dort, camion garé.", "راحة يومية — السائق نائم والشاحنة متوقفة.") };
      case "unloading": return { icon: <Package className="h-5 w-5" />, text: L("Unloading at destination…", "Déchargement à destination…", "جارٍ التفريغ في الوجهة…") };
      default: return { icon: <Truck className="h-5 w-5" />, text: "" };
    }
  })();

  const blockName = (t: SimBlock["type"]) => ({
    loading: L("Loading", "Chargement", "تحميل"),
    drive: L("Driving", "Conduite", "قيادة"),
    break: L("Break", "Pause", "استراحة"),
    rest: L("Daily rest", "Repos journalier", "راحة يومية"),
    unloading: L("Unloading", "Déchargement", "تفريغ"),
  }[t]);

  return (
    <div className="rounded-3xl bg-[#ffffff] p-5 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xl font-bold">
          <Truck className="h-6 w-6 text-[#162c66] dark:text-[#f4c06a]" />
          {L("Animated trip simulation", "Simulation animée du trajet", "محاكاة متحركة للرحلة")}
        </h3>
        {isDemo && (
          <span className="rounded-full bg-[#e6f0ff] px-3 py-1 text-xs font-bold text-[#4b5563] dark:bg-[#0f1117] dark:text-[#cbd5e1]">
            {L("Demo route Sarreguemines → Lyon — calculate a trip to simulate yours", "Trajet de démo Sarreguemines → Lyon — calculez un trajet pour simuler le vôtre", "مسار تجريبي سارغومين ← ليون — احسب رحلة لمحاكاة رحلتك")}
          </span>
        )}
      </div>

      <svg viewBox="0 0 800 360" className="mt-4 w-full rounded-2xl bg-[#f1f5f9] dark:bg-[#0f1117]" role="img"
        aria-label={L("Schematic route with the truck position", "Itinéraire schématique avec la position du camion", "مسار تخطيطي مع موقع الشاحنة")}>
        <path d={path} fill="none" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d={path} fill="none" stroke="#1e3a8a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray="1 0" opacity="0.85" />
        <circle cx={fromXY[0]} cy={fromXY[1]} r="9" fill="#ffffff" stroke="#162c66" strokeWidth="4" />
        <circle cx={toXY[0]} cy={toXY[1]} r="9" fill="#f39c12" stroke="#ffffff" strokeWidth="3" />
        <text x={fromXY[0]} y={fromXY[1] - 18} textAnchor="middle" fontSize="17" fontWeight="700" fill="currentColor">
          {isDemo ? "Sarreguemines" : (props.fromLabel ?? "")}
        </text>
        <text x={toXY[0]} y={toXY[1] - 18} textAnchor="middle" fontSize="17" fontWeight="700" fill="currentColor">
          {isDemo ? "Lyon" : (props.toLabel ?? "")}
        </text>
        {stops.map(stop => {
          const arrive = new Date(start.getTime() + stop.startOffsetMin * 60000);
          const leave = new Date(start.getTime() + stop.endOffsetMin * 60000);
          const label = stop.type === "break"
            ? L(`Break ${stop.minutes} min`, `Pause ${stop.minutes} min`, `استراحة ${stop.minutes} دقيقة`)
            : L(`Daily rest ${Math.round(stop.minutes / 60)}h`, `Repos journalier ${Math.round(stop.minutes / 60)} h`, `راحة يومية ${Math.round(stop.minutes / 60)} ساعات`);
          return (
            <g key={stop.blockIndex} transform={`translate(${stop.xy[0]},${stop.xy[1]})`}>
              <title>{`${label} · ≈ ${stop.drivenKm} km · ${fmtClock(arrive)} → ${fmtClock(leave)}`}</title>
              <circle r="14" fill={stop.type === "break" ? "#f39c12" : "#162c66"} stroke="#ffffff" strokeWidth="2.5" />
              <text textAnchor="middle" dy="5" fontSize="13" fontWeight="700" fill="#ffffff">{stop.type === "break" ? "☕" : "☾"}</text>
              <text y="-20" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="currentColor">{label} · {fmtClock(arrive)}</text>
            </g>
          );
        })}
        <g transform={`translate(${truckXY[0]},${truckXY[1]})`}>
          <circle r="21" fill="#162c66" stroke="#ffffff" strokeWidth="3" />
          <g fill="#ffffff"><rect x="-13" y="-8" width="16" height="11" rx="1.5"/><path d="M3,-4 h6 l4,4 v3 h-10 z"/><circle cx="-8" cy="5" r="3" fill="#0f172a"/><circle cx="8" cy="5" r="3" fill="#0f172a"/></g>
        </g>
      </svg>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button"
          onClick={() => { if (state.finished) setElapsed(0); setPlaying(p => !p); }}
          className="inline-flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white transition hover:bg-[#101f4d]"
          aria-label={playing ? L("Pause", "Pause", "إيقاف مؤقت") : L("Play", "Lecture", "تشغيل")}>
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {playing ? L("Pause", "Pause", "إيقاف") : L("Play", "Lecture", "تشغيل")}
        </button>
        <button type="button" onClick={() => { setElapsed(0); setPlaying(false); }}
          className="inline-flex items-center gap-2 rounded-full bg-[#e6f0ff] px-4 py-3 font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:text-[#f8fafc]">
          <RotateCcw className="h-4 w-4" />{L("Restart", "Recommencer", "من البداية")}
        </button>
        <p className="flex items-center gap-2 font-semibold text-[#162c66] dark:text-[#f4c06a]" role="status">
          {status.icon}{status.text}
        </p>
      </div>

      <label className="mt-4 block text-sm font-bold">
        {L("Time", "Heure", "الوقت")} : <span className="capitalize">{fmtClock(now)}</span>
        {" · "}{Math.round(state.drivenKm)} / {totalKm} km
        {" · "}{Math.round(state.progressFraction * 100)} %
        <input type="range" min={0} max={totalMin} step={1} value={Math.round(elapsed)}
          onChange={e => { setPlaying(false); setElapsed(Number(e.target.value)); }}
          className="mt-2 w-full accent-[#1e3a8a]"
          aria-label={L("Trip time slider", "Curseur de temps du trajet", "منزلق وقت الرحلة")} />
      </label>

      {/* Timeline segments */}
      <div className="mt-2 flex h-7 w-full overflow-hidden rounded-full ring-1 ring-[#e2e8f0] dark:ring-[#334155]" aria-hidden>
        {blocks.map((b, i) => (
          <div key={i} title={`${blockName(b.type)} — ${b.minutes} min`}
            style={{ width: `${(b.minutes / totalMin) * 100}%`, background: b.type === "drive" && b.leg === 2 ? "#2f54b8" : BLOCK_COLOR[b.type], opacity: i === state.blockIndex ? 1 : 0.45 }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-[#4b5563] dark:text-[#cbd5e1]">
        {(Object.keys(BLOCK_COLOR) as SimBlock["type"][]).map(t => (
          <li key={t} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ background: BLOCK_COLOR[t] }} />{blockName(t)}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">
        {L("Move the slider to see where the driver is at a given time. The truck stops during breaks and daily rest.",
           "Déplacez le curseur pour voir où est le chauffeur à une heure donnée. Le camion s'arrête pendant les pauses et le repos journalier.",
           "حرّك المنزلق لترى أين السائق في وقت معيّن. تتوقف الشاحنة أثناء الاستراحات والراحة اليومية.")}
      </p>
    </div>
  );
}
