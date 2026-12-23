import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, Tooltip, useMap, ZoomControl } from "react-leaflet";
import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Anchor, Ship } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import { SHIP_POINTS, SEA_ROUTES, smoothRoute, type ShipPoint, type Tri } from "@/lib/shipping";

/*
 * World shipping map on a real basemap (Leaflet + free OpenStreetMap
 * standard tiles, no API key; dark mode darkens the tiles with a CSS
 * filter on the tile images only): ports and passages at their true
 * coordinates, sea routes drawn through realistic maritime waypoints.
 * Zoom/pan enabled; scroll wheel zoom only after clicking the map so
 * the page never gets trapped.
 */

const pick = (lang: Lang, t: Tri) => (lang === "ar" ? t.ar : lang === "en" ? t.en : t.fr);
const byId = (id: string) => SHIP_POINTS.find(p => p.id === id)!;

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
/** Major points that get a permanent label once zoomed in enough. */
const LABELED = new Set(["rotterdam", "suez", "singapore", "shanghai", "newyork", "panama", "losangeles", "santos"]);

/** Fits the whole shipping world on first load, whatever the screen width. */
function FitWorld() {
  const map = useMap();
  useEffect(() => {
    map.fitBounds([[-42, -128], [64, 148]], { padding: [8, 8] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** Reports zoom changes so labels can appear only when there is room. */
function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMap();
  useEffect(() => {
    const report = () => onZoom(map.getZoom());
    report();
    map.on("zoomend", report);
    return () => {
      map.off("zoomend", report);
    };
  }, [map, onZoom]);
  return null;
}

/** Enables wheel zoom only while the map is focused/hovered after a click. */
function WheelZoomOnFocus() {
  const map = useMap();
  useEffect(() => {
    const enable = () => map.scrollWheelZoom.enable();
    const disable = () => map.scrollWheelZoom.disable();
    map.on("click focus", enable);
    map.on("mouseout blur", disable);
    return () => {
      map.off("click focus", enable);
      map.off("mouseout blur", disable);
    };
  }, [map]);
  return null;
}

export default function WorldShippingMap() {
  const { lang, theme } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, { en, fr, ar });
  const [selected, setSelected] = useState<ShipPoint>(byId("suez"));
  const [reduced, setReduced] = useState(false);
  const [zoom, setZoom] = useState(2);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  const routes = useMemo(
    () => SEA_ROUTES.map(r => ({ ...r, positions: smoothRoute(r.waypoints) })),
    [],
  );

  const dark = theme === "dark";
  const portColor = dark ? "#7aa2e8" : "#1e3a8a";
  const passageColor = dark ? "#f4c06a" : "#f39c12";
  const routeColor = dark ? "#7aa2e8" : "#1e3a8a";
  const accentColor = dark ? "#f4c06a" : "#d97706";

  const choose = (p: ShipPoint, fly = false) => {
    setSelected(p);
    if (fly && mapRef.current) {
      mapRef.current.flyTo([p.lat, p.lng], Math.max(mapRef.current.getZoom(), 4), {
        animate: !reduced,
      });
    }
  };

  return (
    <div>
      <h2 className="flex items-center gap-2 text-2xl font-bold">
        <Ship className="h-6 w-6 text-[#162c66] dark:text-[#f4c06a]" />
        {L("World shipping map", "Carte mondiale du transport maritime", "خريطة الشحن العالمية")}
      </h2>
      <p className="mt-2 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">
        {L("The great sea routes, ports and passages on a real world map. Zoom, move the map and tap a point to read why it matters.",
           "Les grandes routes maritimes, ports et passages sur une vraie carte du monde. Zoomez, déplacez la carte et touchez un point pour lire pourquoi il compte.",
           "الطرق البحرية الكبرى والموانئ والممرات على خريطة عالم حقيقية. كبّر وحرّك الخريطة واضغط نقطة لقراءة أهميتها.")}
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="overflow-hidden rounded-3xl ring-1 ring-[#e2e8f0] dark:ring-[#334155] lg:col-span-2">
          <div className="relative z-0">
            <MapContainer
              ref={mapRef}
              center={[22, 12]}
              zoom={2}
              minZoom={1}
              maxZoom={8}
              maxBounds={[[-62, -185], [86, 185]]}
              maxBoundsViscosity={0.8}
              worldCopyJump
              scrollWheelZoom={false}
              zoomControl={false}
              className="h-[70vh] min-h-[420px] w-full lg:h-[560px]"
              style={{ background: dark ? "#0f1117" : "#e6f0ff" }}
              aria-label={L("World map with sea routes", "Carte du monde avec routes maritimes", "خريطة عالم مع طرق بحرية")}
            >
              <TileLayer
                key={theme}
                url={TILES}
                attribution={ATTRIBUTION}
                className={dark ? "osm-tiles-dark" : undefined}
              />
              <FitWorld />
              <ZoomControl position="topleft" zoomInTitle="Zoomer" zoomOutTitle="Dézoomer" />
              <ZoomWatcher onZoom={setZoom} />
              <WheelZoomOnFocus />
              {routes.map(route => (
                <Polyline
                  key={`${route.id}-casing`}
                  positions={route.positions}
                  pathOptions={{
                    color: dark ? "#0f1117" : "#ffffff",
                    weight: route.accent ? 7 : 6,
                    opacity: 0.55,
                    lineCap: "round",
                  }}
                />
              ))}
              {routes.map(route => (
                <Polyline
                  key={route.id}
                  positions={route.positions}
                  pathOptions={{
                    color: route.accent ? accentColor : routeColor,
                    weight: route.accent ? 4 : 3.5,
                    opacity: 0.95,
                    dashArray: "8 6",
                    lineCap: "round",
                    className: reduced ? undefined : "sea-route-dash",
                  }}
                />
              ))}
              {SHIP_POINTS.map(p => {
                const active = selected.id === p.id;
                return (
                  <CircleMarker
                    key={p.id}
                    center={[p.lat, p.lng]}
                    radius={active ? 12 : 9}
                    pathOptions={{
                      color: "#ffffff",
                      weight: active ? 3.5 : 2.5,
                      fillColor: p.kind === "port" ? portColor : passageColor,
                      fillOpacity: 1,
                    }}
                    eventHandlers={{ click: () => choose(p) }}
                  >
                    <Tooltip
                      direction="top"
                      offset={[0, -10]}
                      opacity={0.95}
                      permanent={zoom >= 3 && LABELED.has(p.id)}
                      className="ship-point-label"
                    >
                      {pick(lang, p.name)}
                    </Tooltip>
                    <Popup>
                      <strong>{pick(lang, p.name)}</strong>
                      <br />
                      {pick(lang, p.text)}
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 bg-[#ffffff] px-4 py-3 text-xs font-semibold text-[#4b5563] dark:bg-[#1e293b] dark:text-[#cbd5e1]">
            <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#1e3a8a] dark:bg-[#7aa2e8]" />{L("Major port", "Grand port", "ميناء كبير")}</li>
            <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#f39c12] dark:bg-[#f4c06a]" />{L("Canal / strait / cape", "Canal / détroit / cap", "قناة / مضيق / رأس")}</li>
            <li className="flex items-center gap-1.5"><span className="h-0.5 w-6 bg-[#1e3a8a] dark:bg-[#7aa2e8]" />{L("Sea route", "Route maritime", "طريق بحري")}</li>
            <li className="flex items-center gap-1.5"><span className="h-0.5 w-6 bg-[#d97706] dark:bg-[#f4c06a]" />{L("Detour via the Cape", "Détour par le Cap", "الالتفاف عبر الرأس")}</li>
          </ul>
        </div>

        <article className="rounded-3xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]" aria-live="polite">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#9a6206] dark:text-[#f4c06a]">
            <Anchor className="h-4 w-4" />
            {selected.kind === "port" ? L("Major port", "Grand port", "ميناء كبير") : L("Passage", "Passage", "ممر")}
          </p>
          <h3 className="mt-2 text-2xl font-bold">{pick(lang, selected.name)}</h3>
          <p className="mt-3 leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{pick(lang, selected.text)}</p>
          <div className="mt-5 flex flex-wrap gap-1.5">
            {SHIP_POINTS.map(p => (
              <button key={p.id} onClick={() => choose(p, true)} aria-pressed={selected.id === p.id}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${selected.id === p.id
                  ? "bg-[#162c66] text-white"
                  : "bg-[#e6f0ff] text-[#0f172a] hover:ring-1 hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc]"}`}>
                {pick(lang, p.name)}
              </button>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
