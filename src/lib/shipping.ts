/*
 * World shipping map data: major ports and passages at their real
 * coordinates, and sea routes as polylines through realistic maritime
 * waypoints (straits, canals, traffic separation schemes, open-sea legs).
 * Pure data + geometry helpers so tests can verify them without a browser.
 */

export type Tri = { en: string; fr: string; ar: string };
const tri = (en: string, fr: string, ar: string): Tri => ({ en, fr, ar });

export interface ShipPoint {
  id: string;
  lat: number;
  lng: number;
  kind: "port" | "passage";
  name: Tri;
  text: Tri;
}

export const SHIP_POINTS: ShipPoint[] = [
  { id: "rotterdam", lat: 51.95, lng: 4.14, kind: "port", name: tri("Rotterdam", "Rotterdam", "روتردام"),
    text: tri("Europe's largest port and the main gateway for containers entering the EU. From here, goods continue by truck, rail and barge — the Rhine corridor serves Germany and France.",
              "Le plus grand port d'Europe et la porte principale des conteneurs vers l'UE. De là, les marchandises continuent par camion, rail et péniche — le corridor du Rhin dessert l'Allemagne et la France.",
              "أكبر ميناء في أوروبا والبوابة الرئيسية للحاويات إلى الاتحاد الأوروبي. من هنا تتابع البضائع بالشاحنة والسكك والصنادل — ممر الراين يخدم ألمانيا وفرنسا.") },
  { id: "hamburg", lat: 53.54, lng: 9.99, kind: "port", name: tri("Hamburg", "Hambourg", "هامبورغ"),
    text: tri("Germany's largest seaport, 100 km up the Elbe from the North Sea. A major container gateway for Central and Eastern Europe.",
              "Le plus grand port maritime d'Allemagne, à 100 km de la mer du Nord sur l'Elbe. Grande porte à conteneurs pour l'Europe centrale et orientale.",
              "أكبر ميناء بحري في ألمانيا، على بعد 100 كم من بحر الشمال عبر نهر الإلبه. بوابة حاويات كبرى لأوروبا الوسطى والشرقية.") },
  { id: "gibraltar", lat: 36.14, lng: -5.35, kind: "passage", name: tri("Strait of Gibraltar", "Détroit de Gibraltar", "مضيق جبل طارق"),
    text: tri("The only sea entrance from the Atlantic into the Mediterranean, between Spain and Morocco. Every Asia–Europe ship via Suez passes here.",
              "La seule entrée maritime de l'Atlantique vers la Méditerranée, entre l'Espagne et le Maroc. Tous les navires Asie–Europe via Suez passent ici.",
              "المدخل البحري الوحيد من الأطلسي إلى المتوسط، بين إسبانيا والمغرب. كل سفن آسيا–أوروبا عبر السويس تمر هنا.") },
  { id: "bosphorus", lat: 41.22, lng: 29.07, kind: "passage", name: tri("Bosphorus", "Bosphore", "البوسفور"),
    text: tri("Strait through Istanbul linking the Black Sea to the Mediterranean via the Dardanelles. Key for grain and energy exports from the Black Sea.",
              "Détroit traversant Istanbul, reliant la mer Noire à la Méditerranée via les Dardanelles. Clé pour les exportations de céréales et d'énergie de la mer Noire.",
              "مضيق يعبر إسطنبول ويصل البحر الأسود بالمتوسط عبر الدردنيل. أساسي لصادرات الحبوب والطاقة من البحر الأسود.") },
  { id: "suez", lat: 31.15, lng: 32.35, kind: "passage", name: tri("Suez Canal", "Canal de Suez", "قناة السويس"),
    text: tri("Artificial canal in Egypt linking the Mediterranean to the Red Sea. It avoids the long trip around Africa and carries a large share of Asia–Europe trade.",
              "Canal artificiel en Égypte reliant la Méditerranée à la mer Rouge. Il évite le long détour par l'Afrique et porte une grande part du commerce Asie–Europe.",
              "قناة اصطناعية في مصر تصل المتوسط بالبحر الأحمر. تتجنب الرحلة الطويلة حول أفريقيا وتحمل جزءًا كبيرًا من تجارة آسيا–أوروبا.") },
  { id: "bab", lat: 12.58, lng: 43.33, kind: "passage", name: tri("Bab el-Mandeb", "Bab el-Mandeb", "باب المندب"),
    text: tri("Strait between Yemen and Djibouti, at the southern entrance of the Red Sea. Ships to Suez must pass it; insecurity here forces detours around Africa.",
              "Détroit entre le Yémen et Djibouti, à l'entrée sud de la mer Rouge. Les navires vers Suez doivent le franchir ; l'insécurité ici force des détours par l'Afrique.",
              "مضيق بين اليمن وجيبوتي عند المدخل الجنوبي للبحر الأحمر. يجب على سفن السويس عبوره؛ وانعدام الأمن هنا يفرض الالتفاف حول أفريقيا.") },
  { id: "hormuz", lat: 26.56, lng: 56.25, kind: "passage", name: tri("Strait of Hormuz", "Détroit d'Ormuz", "مضيق هرمز"),
    text: tri("Narrow exit of the Persian Gulf, between Iran and Oman. A huge share of the world's oil and gas exports passes through it.",
              "Sortie étroite du golfe Persique, entre l'Iran et Oman. Une énorme part des exportations mondiales de pétrole et de gaz y passe.",
              "المخرج الضيق للخليج بين إيران وعُمان. يمر عبره جزء ضخم من صادرات النفط والغاز العالمية.") },
  { id: "jebelali", lat: 25.01, lng: 55.06, kind: "port", name: tri("Jebel Ali (Dubai)", "Jebel Ali (Dubaï)", "جبل علي (دبي)"),
    text: tri("The largest port in the Middle East, in Dubai. A hub where containers are redistributed across the Gulf, India and East Africa.",
              "Le plus grand port du Moyen-Orient, à Dubaï. Un hub où les conteneurs sont redistribués vers le Golfe, l'Inde et l'Afrique de l'Est.",
              "أكبر ميناء في الشرق الأوسط، في دبي. مركز تُعاد فيه توزيع الحاويات نحو الخليج والهند وشرق أفريقيا.") },
  { id: "malacca", lat: 2.9, lng: 100.9, kind: "passage", name: tri("Strait of Malacca", "Détroit de Malacca", "مضيق ملقا"),
    text: tri("Between Malaysia and Indonesia, the main sea lane between the Indian Ocean and the South China Sea — vital for China, Japan and Korea trade.",
              "Entre la Malaisie et l'Indonésie, la principale voie maritime entre l'océan Indien et la mer de Chine méridionale — vitale pour le commerce de la Chine, du Japon et de la Corée.",
              "بين ماليزيا وإندونيسيا، الممر البحري الرئيسي بين المحيط الهندي وبحر الصين الجنوبي — حيوي لتجارة الصين واليابان وكوريا.") },
  { id: "singapore", lat: 1.26, lng: 103.82, kind: "port", name: tri("Singapore", "Singapour", "سنغافورة"),
    text: tri("Giant transhipment hub at the end of the Malacca Strait: containers change ship here between Asia, Europe and Oceania routes.",
              "Géant du transbordement au bout du détroit de Malacca : les conteneurs y changent de navire entre les routes d'Asie, d'Europe et d'Océanie.",
              "مركز عملاق لإعادة الشحن عند نهاية مضيق ملقا: تغيّر الحاويات السفن هنا بين خطوط آسيا وأوروبا وأوقيانوسيا.") },
  { id: "hongkong", lat: 22.32, lng: 114.16, kind: "port", name: tri("Hong Kong", "Hong Kong", "هونغ كونغ"),
    text: tri("Historic gateway to southern China and a major transhipment port on the Asia–Europe and trans-Pacific routes.",
              "Porte historique du sud de la Chine et grand port de transbordement sur les routes Asie–Europe et transpacifiques.",
              "بوابة تاريخية لجنوب الصين وميناء كبير لإعادة الشحن على خطوط آسيا–أوروبا وعبر الهادئ.") },
  { id: "shanghai", lat: 31.1, lng: 121.9, kind: "port", name: tri("Shanghai", "Shanghai", "شنغهاي"),
    text: tri("The world's busiest container port. Most manufactured goods shipped from China to Europe start here or in nearby ports.",
              "Le port à conteneurs le plus actif du monde. La plupart des produits manufacturés expédiés de Chine vers l'Europe partent d'ici ou de ports voisins.",
              "أكثر ميناء حاويات ازدحامًا في العالم. معظم المنتجات المصنّعة المشحونة من الصين إلى أوروبا تنطلق من هنا أو من موانئ قريبة.") },
  { id: "panama", lat: 9.12, lng: -79.75, kind: "passage", name: tri("Panama Canal", "Canal de Panama", "قناة بنما"),
    text: tri("Canal with locks crossing Panama between the Atlantic and the Pacific. It avoids the long and dangerous route around Cape Horn in South America.",
              "Canal à écluses traversant le Panama entre l'Atlantique et le Pacifique. Il évite la longue et dangereuse route du cap Horn en Amérique du Sud.",
              "قناة بأهوسة تعبر بنما بين الأطلسي والهادئ. تتجنب الطريق الطويل والخطير حول رأس هورن في أمريكا الجنوبية.") },
  { id: "losangeles", lat: 33.73, lng: -118.26, kind: "port", name: tri("Los Angeles / Long Beach", "Los Angeles / Long Beach", "لوس أنجلوس / لونغ بيتش"),
    text: tri("The main US gateway for Asian imports on the Pacific coast. Containers then cross the USA by rail and truck.",
              "La principale porte américaine des importations asiatiques sur la côte Pacifique. Les conteneurs traversent ensuite les États-Unis par rail et camion.",
              "البوابة الأمريكية الرئيسية للواردات الآسيوية على ساحل الهادئ. ثم تعبر الحاويات الولايات المتحدة بالسكك والشاحنات.") },
  { id: "newyork", lat: 40.68, lng: -74.02, kind: "port", name: tri("New York / New Jersey", "New York / New Jersey", "نيويورك / نيو جيرسي"),
    text: tri("Largest container port complex on the US East Coast, facing Europe across the North Atlantic route.",
              "Plus grand complexe portuaire à conteneurs de la côte Est des États-Unis, face à l'Europe par la route de l'Atlantique Nord.",
              "أكبر مجمع موانئ حاويات على الساحل الشرقي الأمريكي، يقابل أوروبا عبر خط شمال الأطلسي.") },
  { id: "capetown", lat: -34.35, lng: 18.47, kind: "passage", name: tri("Cape of Good Hope", "Cap de Bonne-Espérance", "رأس الرجاء الصالح"),
    text: tri("Southern tip of Africa. The fallback route between Asia and Europe when Suez or the Red Sea is blocked — about 10 extra days at sea.",
              "Pointe sud de l'Afrique. La route de secours entre l'Asie et l'Europe quand Suez ou la mer Rouge sont bloqués — environ 10 jours de mer en plus.",
              "الطرف الجنوبي لأفريقيا. الطريق البديل بين آسيا وأوروبا عند إغلاق السويس أو البحر الأحمر — نحو 10 أيام إضافية في البحر.") },
  { id: "santos", lat: -23.98, lng: -46.31, kind: "port", name: tri("Santos (Brazil)", "Santos (Brésil)", "سانتوس (البرازيل)"),
    text: tri("Brazil's largest port, exporting coffee, sugar, soy and meat to Europe and Asia.",
              "Le plus grand port du Brésil, exportant café, sucre, soja et viande vers l'Europe et l'Asie.",
              "أكبر ميناء في البرازيل، يصدّر القهوة والسكر والصويا واللحوم إلى أوروبا وآسيا.") },
];

export type LatLng = [number, number];

export interface SeaRoute {
  id: string;
  /** Accent routes (the Cape detour) are drawn in orange/gold. */
  accent?: boolean;
  /** Ordered sea waypoints [lat, lng], following real shipping lanes. */
  waypoints: LatLng[];
}

/*
 * Routes follow the lanes ships actually use: Taiwan Strait and South
 * China Sea, Malacca, south of Sri Lanka, Gulf of Aden, Red Sea, Suez,
 * Sicily Channel, Gibraltar, up the Portuguese coast, Ushant, Dover
 * Strait. The Pacific route is split at the antimeridian so it never
 * streaks across the map.
 */
export const SEA_ROUTES: SeaRoute[] = [
  {
    id: "asia-europe",
    waypoints: [
      [31.1, 121.9], [28.5, 122.8], [25.5, 120.5], [23.5, 118.5], [22.32, 114.16],
      [20, 113], [16, 111.5], [11, 109.5], [7, 107.5], [3.5, 105], [1.26, 103.82],
      [1.6, 102.8], [2.9, 100.9], [4.5, 98.5], [5.8, 95], [5.9, 88], [5.9, 80.5],
      [7.5, 74], [10, 65], [11.8, 55], [12.3, 48.5], [12.58, 43.33], [14.5, 42],
      [18, 40.5], [22, 38.5], [26, 35.5], [29.2, 32.9], [31.15, 32.35], [32, 31],
      [33.5, 27], [35.2, 20], [36.5, 14.5], [37.2, 10], [37.5, 4], [36.6, -2],
      [36.14, -5.35], [36.2, -7.5], [37.5, -9.8], [40, -10], [43.2, -9.6],
      [46.5, -6.5], [48.7, -4.8], [49.8, -2], [50.7, 1.2], [51.4, 2.8], [51.95, 4.14],
    ],
  },
  {
    id: "rotterdam-hamburg",
    waypoints: [[51.95, 4.14], [52.6, 4.6], [53.6, 5.8], [54.1, 7.8], [53.9, 8.7], [53.54, 9.99]],
  },
  {
    id: "cape-detour",
    accent: true,
    waypoints: [
      [1.26, 103.82], [1.6, 102.8], [2.9, 100.9], [4.5, 98.5], [5.5, 94], [3, 88],
      [-2, 82], [-8, 75], [-15, 66], [-22, 55], [-29, 42], [-34, 28], [-35.5, 20],
      [-34.35, 18.47], [-32, 14], [-26, 12], [-18, 10], [-10, 7], [-3, 3], [3, -4],
      [8, -13], [14, -18], [21, -20], [28, -16], [34, -11], [37.5, -9.8], [40, -10],
      [43.2, -9.6], [46.5, -6.5], [48.7, -4.8], [49.8, -2], [50.7, 1.2], [51.4, 2.8],
      [51.95, 4.14],
    ],
  },
  {
    id: "hormuz-branch",
    waypoints: [
      [25.01, 55.06], [25.8, 55.8], [26.56, 56.25], [25.5, 57.5], [23.5, 59.5],
      [20, 60], [16, 58], [12.8, 54], [12.3, 48.5],
    ],
  },
  {
    id: "bosphorus-suez",
    waypoints: [
      [41.22, 29.07], [40.6, 28.6], [40.1, 26.4], [38.5, 25.5], [36.5, 26.5],
      [34.8, 28.5], [33, 30.5], [32, 31.5], [31.15, 32.35],
    ],
  },
  {
    id: "transatlantic",
    waypoints: [
      [51.95, 4.14], [51.4, 2.8], [50.7, 1.2], [49.8, -2], [48.7, -4.8], [48.5, -10],
      [47.5, -18], [46, -28], [44.5, -38], [42.5, -50], [41, -62], [40.68, -74.02],
    ],
  },
  {
    id: "newyork-panama-losangeles",
    waypoints: [
      [40.68, -74.02], [37, -73.5], [33, -75.5], [29, -78.5], [25.5, -80.5],
      [23.8, -83], [22.5, -86], [20, -87], [17, -86], [14, -82.5], [11.5, -80],
      [9.8, -79.8], [9.12, -79.75], [8.2, -79.4], [6.5, -81.5], [8, -86], [11, -92],
      [14.5, -97], [18, -103], [22, -108], [27, -113.5], [31.5, -117.5], [33.73, -118.26],
    ],
  },
  {
    id: "pacific-west",
    waypoints: [
      [31.1, 121.9], [30.5, 127], [31.5, 133], [34, 140], [37, 150], [40.5, 160],
      [43, 170], [44.5, 179.9],
    ],
  },
  {
    id: "pacific-east",
    waypoints: [
      [44.5, -179.9], [44, -170], [42.5, -158], [39.5, -146], [36, -134],
      [34.2, -124], [33.73, -118.26],
    ],
  },
  {
    id: "santos-rotterdam",
    waypoints: [
      [-23.98, -46.31], [-21, -40], [-16, -36.5], [-9, -34.5], [-2, -31], [4, -28],
      [10, -25], [17, -22], [24, -19], [30, -14.5], [35, -10.5], [37.5, -9.8],
      [40, -10], [43.2, -9.6], [46.5, -6.5], [48.7, -4.8], [49.8, -2], [50.7, 1.2],
      [51.4, 2.8], [51.95, 4.14],
    ],
  },
];

/**
 * Chaikin corner-cutting: turns the waypoint polyline into a smooth curve.
 * Endpoints are kept. Dense waypoints near straits/canals keep the curve
 * in the water.
 */
export function smoothRoute(points: LatLng[], iterations = 2): LatLng[] {
  let pts = points;
  for (let it = 0; it < iterations; it++) {
    const out: LatLng[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [aLat, aLng] = pts[i];
      const [bLat, bLng] = pts[i + 1];
      out.push([aLat * 0.75 + bLat * 0.25, aLng * 0.75 + bLng * 0.25]);
      out.push([aLat * 0.25 + bLat * 0.75, aLng * 0.25 + bLng * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}
