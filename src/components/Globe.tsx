import { useEffect, useRef } from "react";
import { useApp, type Lang } from "@/context/AppContext";

/*
 * Lightweight rotating globe (canvas, no 3D library).
 * Orthographic projection of a lat/lon grid + city points, with arcs from
 * Sarreguemines to world cities. Animates only while visible on screen;
 * static frame when prefers-reduced-motion. Lazy-loaded from Home.
 */

const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

const HOME = { name: "Sarreguemines", lat: 49.11, lon: 7.07 };
const CITIES = [
  { name: "Paris", lat: 48.85, lon: 2.35 },
  { name: "Rotterdam", lat: 51.92, lon: 4.48 },
  { name: "Istanbul", lat: 41.01, lon: 28.98 },
  { name: "Dubai", lat: 25.2, lon: 55.27 },
  { name: "Shanghai", lat: 31.23, lon: 121.47 },
  { name: "Singapore", lat: 1.35, lon: 103.82 },
  { name: "New York", lat: 40.71, lon: -74.0 },
  { name: "Montréal", lat: 45.5, lon: -73.57 },
  { name: "Dakar", lat: 14.72, lon: -17.47 },
  { name: "São Paulo", lat: -23.55, lon: -46.63 },
  { name: "Bagdad", lat: 33.31, lon: 44.36 },
];

const rad = (d: number) => (d * Math.PI) / 180;

/** Orthographic projection; returns [x, y, visible] in unit space. */
function project(lat: number, lon: number, rotLon: number, tiltLat: number): [number, number, boolean] {
  const phi = rad(lat), lam = rad(lon - rotLon), phi0 = rad(tiltLat);
  const cosc = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(lam);
  const x = Math.cos(phi) * Math.sin(lam);
  const y = Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(lam);
  return [x, -y, cosc > 0];
}

/** Great-circle interpolation between two lat/lon points. */
function arcPoints(a: { lat: number; lon: number }, b: { lat: number; lon: number }, n = 48) {
  const toVec = (p: { lat: number; lon: number }) => {
    const phi = rad(p.lat), lam = rad(p.lon);
    return [Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)];
  };
  const va = toVec(a), vb = toVec(b);
  const dot = Math.min(1, Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const omega = Math.acos(dot);
  if (omega < 1e-6) return [a];
  const pts: { lat: number; lon: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s1 = Math.sin((1 - t) * omega) / Math.sin(omega);
    const s2 = Math.sin(t * omega) / Math.sin(omega);
    const v = [s1 * va[0] + s2 * vb[0], s1 * va[1] + s2 * vb[1], s1 * va[2] + s2 * vb[2]];
    pts.push({
      lat: (Math.asin(v[2]) * 180) / Math.PI,
      lon: (Math.atan2(v[1], v[0]) * 180) / Math.PI,
    });
  }
  return pts;
}

export default function Globe() {
  const { lang } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = false;
    let rot = -20; // start facing Europe/Africa
    let last = performance.now();

    const draw = () => {
      const size = Math.min(wrap.clientWidth, 520);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== size * dpr) { canvas.width = size * dpr; canvas.height = size * dpr; }
      canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2, cy = size / 2, R = size / 2 - 14;
      const tilt = 22;
      const dark = document.documentElement.classList.contains("dark");

      // Ocean disc
      const grad = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
      grad.addColorStop(0, dark ? "#24324d" : "#d7e5f7");
      grad.addColorStop(1, dark ? "#16213a" : "#a9c0de");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = dark ? "#475569" : "#7d97b8"; ctx.lineWidth = 1.5; ctx.stroke();

      const xy = (lat: number, lon: number) => {
        const [x, y, vis] = project(lat, lon, rot, tilt);
        return { x: cx + x * R, y: cy + y * R, vis };
      };

      // Graticule
      ctx.strokeStyle = dark ? "rgba(203,213,225,0.22)" : "rgba(30,58,138,0.28)";
      ctx.lineWidth = 1;
      for (let lon = -180; lon < 180; lon += 20) {
        ctx.beginPath(); let started = false;
        for (let lat = -85; lat <= 85; lat += 4) {
          const p = xy(lat, lon);
          if (!p.vis) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      for (let lat = -60; lat <= 60; lat += 20) {
        ctx.beginPath(); let started = false;
        for (let lon = -180; lon <= 180; lon += 4) {
          const p = xy(lat, lon);
          if (!p.vis) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // Arcs from Sarreguemines
      for (const city of CITIES) {
        const pts = arcPoints(HOME, city);
        ctx.beginPath(); let started = false;
        pts.forEach((pt, i) => {
          const p = xy(pt.lat, pt.lon);
          // lift the arc slightly above the surface in the middle
          const lift = Math.sin((i / (pts.length - 1)) * Math.PI) * R * 0.07;
          const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
          const x = p.x + (dx / d) * lift, y = p.y + (dy / d) * lift;
          if (!p.vis) { started = false; return; }
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = dark ? "rgba(244,192,106,0.8)" : "rgba(180,83,9,0.75)"; ctx.lineWidth = 1.7; ctx.stroke();
      }

      // Cities: dots for all, labels only where they fit without
      // overlapping a label already placed (Europe is crowded).
      ctx.font = "600 11px system-ui, sans-serif";
      const placed: { x: number; y: number; w: number }[] = [];
      const label = (text: string, x: number, y: number, bold = false) => {
        ctx.font = `${bold ? "800 12px" : "600 11px"} system-ui, sans-serif`;
        const w = ctx.measureText(text).width;
        const lx = Math.min(x, size - w - 4);
        if (placed.some((b) => Math.abs(b.y - y) < 16 && lx < b.x + b.w + 4 && b.x < lx + w + 4)) return;
        placed.push({ x: lx, y, w });
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = dark ? "rgba(15,17,23,0.85)" : "rgba(255,255,255,0.9)";
        ctx.strokeText(text, lx, y);
        ctx.fillStyle = dark ? "#f8fafc" : "#162c66";
        ctx.fillText(text, lx, y);
      };
      // Home marker
      const home = xy(HOME.lat, HOME.lon);
      if (home.vis) {
        ctx.beginPath(); ctx.arc(home.x, home.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#162c66"; ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
        label(HOME.name, home.x + 9, home.y + 4, true);
      }
      for (const city of CITIES) {
        const p = xy(city.lat, city.lon);
        if (!p.vis) continue;
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#f39c12"; ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.2; ctx.stroke();
        if (city.name === "Rotterdam") label(city.name, p.x - 74, p.y + 16);
        else label(city.name, p.x + 6, p.y - 5);
      }
    };

    const loop = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      if (visible && !reduced) rot += dt * 2.5; // slow rotation, deg/sec
      if (visible) draw();
      raf = requestAnimationFrame(loop);
    };
    draw(); // first frame even before intersection fires
    raf = requestAnimationFrame(loop);
    const io = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) draw(); }, { threshold: 0.05 });
    io.observe(wrap);
    const onResize = () => draw();
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("resize", onResize); };
  }, []);

  return (
    <div ref={wrapRef} className="flex justify-center">
      <canvas ref={canvasRef} role="img"
        aria-label={pick(lang,
          "Rotating globe with routes from Sarreguemines to world cities",
          "Globe en rotation avec des routes de Sarreguemines vers les villes du monde",
          "كرة أرضية دوّارة مع خطوط من سارغومين إلى مدن العالم")} />
    </div>
  );
}
