import { useEffect, useState } from "react";
import { Anchor, Ship } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";

/*
 * World shipping map: simplified schematic world (approximate positions),
 * major ports and straits/canals as clickable points, sea routes as arcs
 * with animated ships. Pure SVG/CSS — no map library, no tiles.
 */

type Tri = { en: string; fr: string; ar: string };
const tri = (en: string, fr: string, ar: string): Tri => ({ en, fr, ar });
const pick = (lang: Lang, t: Tri) => (lang === "ar" ? t.ar : lang === "en" ? t.en : t.fr);

interface Point {
  id: string; lon: number; lat: number; kind: "port" | "passage";
  name: Tri; text: Tri;
}

const POINTS: Point[] = [
  { id: "rotterdam", lon: 4.5, lat: 51.9, kind: "port", name: tri("Rotterdam", "Rotterdam", "روتردام"),
    text: tri("Europe's largest port and the main gateway for containers entering the EU. From here, goods continue by truck, rail and barge — the Rhine corridor serves Germany and France.",
              "Le plus grand port d'Europe et la porte principale des conteneurs vers l'UE. De là, les marchandises continuent par camion, rail et péniche — le corridor du Rhin dessert l'Allemagne et la France.",
              "أكبر ميناء في أوروبا والبوابة الرئيسية للحاويات إلى الاتحاد الأوروبي. من هنا تتابع البضائع بالشاحنة والسكك والصنادل — ممر الراين يخدم ألمانيا وفرنسا.") },
  { id: "gibraltar", lon: -5.4, lat: 35.9, kind: "passage", name: tri("Strait of Gibraltar", "Détroit de Gibraltar", "مضيق جبل طارق"),
    text: tri("The only sea entrance from the Atlantic into the Mediterranean, between Spain and Morocco. Every Asia–Europe ship via Suez passes here.",
              "La seule entrée maritime de l'Atlantique vers la Méditerranée, entre l'Espagne et le Maroc. Tous les navires Asie–Europe via Suez passent ici.",
              "المدخل البحري الوحيد من الأطلسي إلى المتوسط، بين إسبانيا والمغرب. كل سفن آسيا–أوروبا عبر السويس تمر هنا.") },
  { id: "suez", lon: 32.5, lat: 30.4, kind: "passage", name: tri("Suez Canal", "Canal de Suez", "قناة السويس"),
    text: tri("Artificial canal in Egypt linking the Mediterranean to the Red Sea. It avoids the long trip around Africa and carries a large share of Asia–Europe trade.",
              "Canal artificiel en Égypte reliant la Méditerranée à la mer Rouge. Il évite le long détour par l'Afrique et porte une grande part du commerce Asie–Europe.",
              "قناة اصطناعية في مصر تصل المتوسط بالبحر الأحمر. تتجنب الرحلة الطويلة حول أفريقيا وتحمل جزءًا كبيرًا من تجارة آسيا–أوروبا.") },
  { id: "bab", lon: 43.4, lat: 11.8, kind: "passage", name: tri("Bab el-Mandeb", "Bab el-Mandeb", "باب المندب"),
    text: tri("Strait between Yemen and Djibouti, at the southern entrance of the Red Sea. Ships to Suez must pass it; insecurity here forces detours around Africa.",
              "Détroit entre le Yémen et Djibouti, à l'entrée sud de la mer Rouge. Les navires vers Suez doivent le franchir ; l'insécurité ici force des détours par l'Afrique.",
              "مضيق بين اليمن وجيبوتي عند المدخل الجنوبي للبحر الأحمر. يجب على سفن السويس عبوره؛ وانعدام الأمن هنا يفرض الالتفاف حول أفريقيا.") },
  { id: "hormuz", lon: 56.5, lat: 26.6, kind: "passage", name: tri("Strait of Hormuz", "Détroit d'Ormuz", "مضيق هرمز"),
    text: tri("Narrow exit of the Persian Gulf, between Iran and Oman. A huge share of the world's oil and gas exports passes through it.",
              "Sortie étroite du golfe Persique, entre l'Iran et Oman. Une énorme part des exportations mondiales de pétrole et de gaz y passe.",
              "المخرج الضيق للخليج بين إيران وعُمان. يمر عبره جزء ضخم من صادرات النفط والغاز العالمية.") },
  { id: "malacca", lon: 101, lat: 3.5, kind: "passage", name: tri("Strait of Malacca", "Détroit de Malacca", "مضيق ملقا"),
    text: tri("Between Malaysia and Indonesia, the main sea lane between the Indian Ocean and the South China Sea — vital for China, Japan and Korea trade.",
              "Entre la Malaisie et l'Indonésie, la principale voie maritime entre l'océan Indien et la mer de Chine méridionale — vitale pour le commerce de la Chine, du Japon et de la Corée.",
              "بين ماليزيا وإندونيسيا، الممر البحري الرئيسي بين المحيط الهندي وبحر الصين الجنوبي — حيوي لتجارة الصين واليابان وكوريا.") },
  { id: "shanghai", lon: 121.5, lat: 31.2, kind: "port", name: tri("Shanghai", "Shanghai", "شنغهاي"),
    text: tri("The world's busiest container port. Most manufactured goods shipped from China to Europe start here or in nearby ports.",
              "Le port à conteneurs le plus actif du monde. La plupart des produits manufacturés expédiés de Chine vers l'Europe partent d'ici ou de ports voisins.",
              "أكثر ميناء حاويات ازدحامًا في العالم. معظم المنتجات المصنّعة المشحونة من الصين إلى أوروبا تنطلق من هنا أو من موانئ قريبة.") },
  { id: "singapore", lon: 103.8, lat: 1.3, kind: "port", name: tri("Singapore", "Singapour", "سنغافورة"),
    text: tri("Giant transhipment hub at the end of the Malacca Strait: containers change ship here between Asia, Europe and Oceania routes.",
              "Géant du transbordement au bout du détroit de Malacca : les conteneurs y changent de navire entre les routes d'Asie, d'Europe et d'Océanie.",
              "مركز عملاق لإعادة الشحن عند نهاية مضيق ملقا: تغيّر الحاويات السفن هنا بين خطوط آسيا وأوروبا وأوقيانوسيا.") },
  { id: "panama", lon: -79.7, lat: 9.1, kind: "passage", name: tri("Panama Canal", "Canal de Panama", "قناة بنما"),
    text: tri("Canal with locks crossing Panama between the Atlantic and the Pacific. It avoids the long and dangerous route around Cape Horn in South America.",
              "Canal à écluses traversant le Panama entre l'Atlantique et le Pacifique. Il évite la longue et dangereuse route du cap Horn en Amérique du Sud.",
              "قناة بأهوسة تعبر بنما بين الأطلسي والهادئ. تتجنب الطريق الطويل والخطير حول رأس هورن في أمريكا الجنوبية.") },
  { id: "losangeles", lon: -118.2, lat: 33.7, kind: "port", name: tri("Los Angeles / Long Beach", "Los Angeles / Long Beach", "لوس أنجلوس / لونغ بيتش"),
    text: tri("The main US gateway for Asian imports on the Pacific coast. Containers then cross the USA by rail and truck.",
              "La principale porte américaine des importations asiatiques sur la côte Pacifique. Les conteneurs traversent ensuite les États-Unis par rail et camion.",
              "البوابة الأمريكية الرئيسية للواردات الآسيوية على ساحل الهادئ. ثم تعبر الحاويات الولايات المتحدة بالسكك والشاحنات.") },
  { id: "newyork", lon: -74, lat: 40.7, kind: "port", name: tri("New York / New Jersey", "New York / New Jersey", "نيويورك / نيو جيرسي"),
    text: tri("Largest container port complex on the US East Coast, facing Europe across the North Atlantic route.",
              "Plus grand complexe portuaire à conteneurs de la côte Est des États-Unis, face à l'Europe par la route de l'Atlantique Nord.",
              "أكبر مجمع موانئ حاويات على الساحل الشرقي الأمريكي، يقابل أوروبا عبر خط شمال الأطلسي.") },
  { id: "capetown", lon: 18.4, lat: -33.9, kind: "passage", name: tri("Cape of Good Hope", "Cap de Bonne-Espérance", "رأس الرجاء الصالح"),
    text: tri("Southern tip of Africa. The fallback route between Asia and Europe when Suez or the Red Sea is blocked — about 10 extra days at sea.",
              "Pointe sud de l'Afrique. La route de secours entre l'Asie et l'Europe quand Suez ou la mer Rouge sont bloqués — environ 10 jours de mer en plus.",
              "الطرف الجنوبي لأفريقيا. الطريق البديل بين آسيا وأوروبا عند إغلاق السويس أو البحر الأحمر — نحو 10 أيام إضافية في البحر.") },
  { id: "bosphorus", lon: 29, lat: 41.2, kind: "passage", name: tri("Bosphorus", "Bosphore", "البوسفور"),
    text: tri("Strait through Istanbul linking the Black Sea to the Mediterranean via the Dardanelles. Key for grain and energy exports from the Black Sea.",
              "Détroit traversant Istanbul, reliant la mer Noire à la Méditerranée via les Dardanelles. Clé pour les exportations de céréales et d'énergie de la mer Noire.",
              "مضيق يعبر إسطنبول ويصل البحر الأسود بالمتوسط عبر الدردنيل. أساسي لصادرات الحبوب والطاقة من البحر الأسود.") },
  { id: "santos", lon: -46.3, lat: -24, kind: "port", name: tri("Santos (Brazil)", "Santos (Brésil)", "سانتوس (البرازيل)"),
    text: tri("Brazil's largest port, exporting coffee, sugar, soy and meat to Europe and Asia.",
              "Le plus grand port du Brésil, exportant café, sucre, soja et viande vers l'Europe et l'Asie.",
              "أكبر ميناء في البرازيل، يصدّر القهوة والسكر والصويا واللحوم إلى أوروبا وآسيا.") },
];

// Sea routes as sequences of point ids (drawn as smooth arcs).
const ROUTES: string[][] = [
  ["shanghai", "singapore", "malacca", "bab", "suez", "gibraltar", "rotterdam"],
  ["shanghai", "singapore", "capetown", "gibraltar", "rotterdam"],
  ["rotterdam", "newyork"],
  ["newyork", "panama", "losangeles"],
  ["shanghai", "losangeles"],
  ["santos", "gibraltar", "rotterdam"],
  ["hormuz", "bab", "suez"],
  ["bosphorus", "suez"],
];

const W = 1000, H = 500;
const proj = (lon: number, lat: number): [number, number] => [
  ((lon + 180) / 360) * W,
  ((90 - lat) / 180) * H,
];
const byId = (id: string) => POINTS.find(p => p.id === id)!;

/** Smooth arc path through points (quadratic curves, lifted midpoints). */
function arcPath(ids: string[]): string {
  const pts = ids.map(id => { const p = byId(id); return proj(p.lon, p.lat); });
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.14;
    d += ` Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

// Very simplified continent shapes (schematic, approximate).
const LAND = [
  // North America
  "M60,120 L150,70 L260,60 L320,95 L300,140 L255,150 L240,185 L205,215 L185,250 L165,235 L150,200 L110,185 L75,160 Z",
  // South America
  "M215,270 L265,255 L300,290 L290,350 L260,425 L240,440 L228,370 L205,315 Z",
  // Africa
  "M455,205 L545,190 L590,225 L575,300 L540,375 L505,395 L480,330 L450,275 Z",
  // Europe
  "M455,150 L500,105 L560,95 L600,120 L575,155 L540,150 L520,175 L480,180 L455,170 Z",
  // Asia
  "M575,110 L700,70 L850,80 L900,130 L855,175 L800,165 L770,215 L720,255 L695,215 L650,235 L625,190 L585,170 Z",
  // SE Asia / Indonesia blobs
  "M735,265 L800,255 L845,275 L810,295 L750,290 Z",
  // Australia
  "M795,330 L875,320 L900,365 L855,400 L800,385 Z",
];

export default function WorldShippingMap() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, tri(en, fr, ar));
  const [selected, setSelected] = useState<Point>(byId("suez"));
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  return (
    <div>
      <h2 className="flex items-center gap-2 text-2xl font-bold">
        <Ship className="h-6 w-6 text-[#162c66] dark:text-[#f4c06a]" />
        {L("World shipping map", "Carte mondiale du transport maritime", "خريطة الشحن العالمية")}
      </h2>
      <p className="mt-2 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">
        {L("The great sea routes, ports and passages. Tap a point to read why it matters. Simplified schematic map — positions are approximate.",
           "Les grandes routes maritimes, ports et passages. Touchez un point pour lire pourquoi il compte. Carte schématique simplifiée — positions approximatives.",
           "الطرق البحرية الكبرى والموانئ والممرات. اضغط نقطة لقراءة أهميتها. خريطة تخطيطية مبسطة — المواقع تقريبية.")}
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="overflow-hidden rounded-3xl ring-1 ring-[#e2e8f0] dark:ring-[#334155] lg:col-span-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full bg-[#e2e8f0] dark:bg-[#1e293b]" role="img"
            aria-label={L("Schematic world map with sea routes", "Carte du monde schématique avec routes maritimes", "خريطة عالم تخطيطية مع طرق بحرية")}>
            {LAND.map((d, i) => (
              <path key={i} d={d} fill="#d8c9a3" stroke="#a7b3c6" strokeWidth="2" className="dark:fill-[#334155]" />
            ))}
            {ROUTES.map((route, i) => (
              <g key={i}>
                <path id={`sea-route-${i}`} d={arcPath(route)} fill="none"
                  stroke={i === 1 ? "#f39c12" : "#1e3a8a"} strokeWidth="2.5"
                  strokeDasharray="7 6" opacity="0.75" className="sea-route-dash" />
                {!reduced && (
                  <g>
                    <circle r="6" fill="#ffffff" stroke="#162c66" strokeWidth="2.5" />
                    <animateMotion dur={`${26 + i * 7}s`} repeatCount="indefinite" begin={`${-i * 5}s`}>
                      <mpath href={`#sea-route-${i}`} />
                    </animateMotion>
                  </g>
                )}
              </g>
            ))}
            {POINTS.map(p => {
              const [x, y] = proj(p.lon, p.lat);
              const active = selected.id === p.id;
              return (
                <g key={p.id} transform={`translate(${x},${y})`} className="cursor-pointer"
                  role="button" tabIndex={0} aria-label={pick(lang, p.name)}
                  onClick={() => setSelected(p)}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(p); } }}>
                  <circle r={active ? 13 : 9} fill={p.kind === "port" ? "#1e3a8a" : "#f39c12"}
                    stroke="#ffffff" strokeWidth={active ? 4 : 2.5} />
                  <text y="-16" textAnchor="middle" fontSize="15" fontWeight={active ? 800 : 600}
                    fill="currentColor" className="pointer-events-none">
                    {pick(lang, p.name)}
                  </text>
                </g>
              );
            })}
          </svg>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 bg-[#ffffff] px-4 py-3 text-xs font-semibold text-[#4b5563] dark:bg-[#1e293b] dark:text-[#cbd5e1]">
            <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#1e3a8a]" />{L("Major port", "Grand port", "ميناء كبير")}</li>
            <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#f39c12]" />{L("Canal / strait / cape", "Canal / détroit / cap", "قناة / مضيق / رأس")}</li>
            <li className="flex items-center gap-1.5"><span className="h-0.5 w-6 bg-[#1e3a8a]" />{L("Sea route", "Route maritime", "طريق بحري")}</li>
            <li className="flex items-center gap-1.5"><span className="h-0.5 w-6 bg-[#f39c12]" />{L("Detour via the Cape", "Détour par le Cap", "الالتفاف عبر الرأس")}</li>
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
            {POINTS.map(p => (
              <button key={p.id} onClick={() => setSelected(p)} aria-pressed={selected.id === p.id}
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
