import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight, Calculator, FileText, MapPin, Package, Route,
  MessageCircle, Search, Ship, Plane, TrainFront, Truck, Warehouse, LayoutDashboard,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Counter, HeroTruck, Reveal } from "@/components/Alive";
import { BLOG_ARTICLES } from "@/lib/blog";

const Globe = lazy(() => import("@/components/Globe"));

type Lang = "en" | "fr" | "ar";
const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

const MODES = [
  {
    image: "/photos/road.jpg",
    alt: "Trucks crossing a European motorway bridge in the mountains",
    icon: Truck,
    title: ["Road", "Route", "الطريق"],
    text: [
      "Flexible and door-to-door, especially across France and Europe.",
      "Souple et porte-à-porte, surtout en France et en Europe.",
      "مرن ومن الباب إلى الباب، خاصة في فرنسا وأوروبا.",
    ],
  },
  {
    image: "/photos/port.jpg",
    alt: "Container ship berthed at a European port",
    icon: Ship,
    title: ["Sea", "Mer", "البحر"],
    text: [
      "Used for large volumes over long distances.",
      "Utilisé pour les gros volumes sur les longues distances.",
      "الوسيلة الأساسية للأحجام الكبيرة والمسافات الطويلة.",
    ],
  },
  {
    image: "/photos/air-cargo.jpg",
    alt: "Cargo loader beside an aircraft at Zurich Airport",
    icon: Plane,
    title: ["Air", "Aérien", "الجوي"],
    text: [
      "Fast for urgent or high-value goods, but more expensive.",
      "Rapide pour l’urgent et la forte valeur, mais plus coûteux.",
      "سريع للشحنات العاجلة وعالية القيمة، لكنه أغلى.",
    ],
  },
  {
    image: "/photos/rail.jpg",
    alt: "Intermodal freight train carrying containers",
    icon: TrainFront,
    title: ["Rail", "Ferroviaire", "السكك الحديدية"],
    text: [
      "Suitable for heavy loads on regular routes.",
      "Adapté aux charges lourdes sur des itinéraires réguliers.",
      "مناسب للأحمال الثقيلة والممرات القارية المنتظمة.",
    ],
  },
];

const TOOLS = [
  { href: "/pro", icon: LayoutDashboard, title: ["Pro tools — like a real company", "Outils pro — comme une vraie entreprise", "أدوات احترافية — مثل شركة حقيقية"], text: ["Dashboard, tracking, routes, fleet, profit, documents.", "Tableau de bord, suivi, tournées, flotte, rentabilité, documents.", "لوحة قيادة وتتبع ومسارات وأسطول وربحية ووثائق."], keywords: "dashboard tableau de bord suivi tracking tournees flotte rentabilite documents pro" },
  { href: "/transport?section=prix", icon: Calculator, title: ["Transport price", "Prix du transport", "سعر النقل"], text: ["Estimate a pallet shipment.", "Estimer un envoi de palettes.", "تقدير شحنة منصات."], keywords: "prix price cost devis palette" },
  { href: "/transport?section=distance", icon: Route, title: ["Distance & route", "Distance et itinéraire", "المسافة والمسار"], text: ["Check the journey before pricing it.", "Vérifier le trajet avant le prix.", "التحقق من الرحلة قبل السعر."], keywords: "distance route km itineraire trajet" },
  { href: "/logistique?section=outils", icon: Package, title: ["LDM, volume & CO₂", "LDM, volume et CO₂", "LDM والحجم وCO₂"], text: ["The calculations used every day in logistics.", "Les calculs utilisés chaque jour en logistique.", "الحسابات اليومية في اللوجستيك."], keywords: "ldm volume co2 poids taxable palette" },
  { href: "/transport?section=chauffeur", icon: Truck, title: ["Driver rules", "Règles du chauffeur", "قواعد السائق"], text: ["Driving time, breaks and dispatch.", "Temps de conduite, pauses et organisation.", "وقت القيادة والاستراحات والتنظيم."], keywords: "chauffeur driver conduite repos tachygraphe dispatch" },
  { href: "/transport?section=suivi", icon: MapPin, title: ["Tracking", "Suivi", "التتبع"], text: ["Follow a shipment step by step.", "Suivre une expédition étape par étape.", "تتبع الشحنة خطوة بخطوة."], keywords: "suivi tracking colis expedition" },
  { href: "/transport?section=incoterms#transport-incoterms", icon: FileText, title: ["Incoterms & documents", "Incoterms et documents", "إنكوترمز والوثائق"], text: ["CMR, responsibilities and trade terms.", "CMR, responsabilités et conditions de vente.", "CMR والمسؤوليات وشروط البيع."], keywords: "incoterms cmr documents adr douane" },
];


// Definition chips: clicking one asks the chatbot (another component listens
// for the "lazard:ask-chatbot" CustomEvent with detail { question }).
const DEFINITION_CHIPS = [
  { term: ["PTRA", "PTRA", "PTRA"], gloss: ["Max mass of the combination", "Masse max de l'ensemble", "الكتلة القصوى للمجموعة"],
    question: ["What does PTRA mean, and how is payload calculated from it?", "Que signifie PTRA, et comment calcule-t-on la charge utile à partir du PTRA ?", "ماذا يعني PTRA وكيف تُحسب الحمولة الصافية منه؟"] },
  { term: ["CMR", "CMR", "CMR"], gloss: ["Road transport contract", "Contrat de transport routier", "عقد النقل البري"],
    question: ["What is a CMR document and what is it used for?", "Qu'est-ce qu'un document CMR et à quoi sert-il ?", "ما هي وثيقة CMR وما فائدتها؟"] },
  { term: ["LDM / ML", "LDM / ML", "LDM / ML"], gloss: ["Loading metres", "Mètres linéaires de chargement", "المتر الطولي للتحميل"],
    question: ["What is a loading metre (LDM) and how many LDM is one EUR pallet?", "Qu'est-ce qu'un mètre linéaire de chargement (ML) et combien de ML fait une palette EUR ?", "ما هو المتر الطولي للتحميل وكم يساوي لمنصة EUR واحدة؟"] },
  { term: ["Incoterm", "Incoterm", "Incoterm"], gloss: ["Who pays, who bears risk", "Qui paie, qui porte le risque", "من يدفع ومن يتحمل المخاطرة"],
    question: ["What is an Incoterm? Explain the difference between FCA, DAP and CIF simply.", "Qu'est-ce qu'un Incoterm ? Explique simplement la différence entre FCA, DAP et CIF.", "ما هو الإنكوترم؟ اشرح ببساطة الفرق بين FCA وDAP وCIF."] },
  { term: ["ADR", "ADR", "ADR"], gloss: ["Dangerous goods by road", "Marchandises dangereuses par route", "البضائع الخطرة برًا"],
    question: ["What is ADR and what are its main dangerous-goods classes?", "Qu'est-ce que l'ADR et quelles sont ses principales classes de marchandises dangereuses ?", "ما هو ADR وما فئات البضائع الخطرة الرئيسية فيه؟"] },
  { term: ["Reduced daily rest", "Repos journalier réduit", "الراحة اليومية المخفّضة"], gloss: ["9h instead of 11h, max 3 times", "9 h au lieu de 11 h, max 3 fois", "9 ساعات بدل 11، 3 مرات كحد أقصى"],
    question: ["What is a reduced daily rest for a truck driver? Is compensation due for it?", "Qu'est-ce qu'un repos journalier réduit pour un chauffeur routier ? Une compensation est-elle due ?", "ما هي الراحة اليومية المخفّضة لسائق الشاحنة؟ وهل يستحق تعويضًا عنها؟"] },
  { term: ["45-minute break", "Pause de 45 min", "استراحة 45 دقيقة"], gloss: ["After 4h30 of driving", "Après 4 h 30 de conduite", "بعد 4س30 قيادة"],
    question: ["When must a truck driver take a 45-minute break, and can it be split 15 + 30?", "Quand un chauffeur routier doit-il prendre une pause de 45 minutes, et peut-elle être fractionnée 15 + 30 ?", "متى يجب على سائق الشاحنة أخذ استراحة 45 دقيقة، وهل يمكن تقسيمها 15 + 30؟"] },
  { term: ["Poids taxable", "Poids taxable", "Poids taxable"], gloss: ["Chargeable weight", "Poids facturé (réel ou volumétrique)", "الوزن الخاضع للفوترة"],
    question: ["What is chargeable weight (poids taxable) in transport?", "Qu'est-ce que le poids taxable en transport ?", "ما هو الوزن الخاضع للفوترة في النقل؟"] },
];

function askChatbot(question: string) {
  const dispatch = () =>
    window.dispatchEvent(new CustomEvent("lazard:ask-chatbot", { detail: { question } }));
  dispatch();
  // Fallback: if nothing visibly opened, click the chatbot toggle (if any)
  // and ask again once it is open.
  window.setTimeout(() => {
    const open = document.querySelector(
      '[data-chatbot-open="true"], [data-chatbot-panel], [role="dialog"][aria-label*="chat" i]'
    );
    if (open) return;
    const toggle = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
      b => /chat|assistant/i.test(b.getAttribute("aria-label") ?? "") && b.offsetParent !== null
    );
    if (toggle) {
      toggle.click();
      window.setTimeout(dispatch, 400);
    }
  }, 400);
}

export default function Home() {
  const { lang } = useApp();
  const [query, setQuery] = useState("");
  const tools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter(tool =>
      [...tool.title, ...tool.text, tool.keywords].join(" ").toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#0f1117]">
        <div className="alive-blob alive-blob-navy" aria-hidden />
        <div className="alive-blob alive-blob-orange" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-12 pt-10 md:grid-cols-[1.05fr_0.95fr] md:pt-14">
          <div>
            <div className="alive-enter mb-6 flex items-center gap-4">
              <img src="/logo.png" alt="Logo Lazard Transport" className="alive-logo-float h-16 w-16 rounded-full object-contain md:h-20 md:w-20" />
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
                {pick(lang, "Lycée Simon Lazard, Sarreguemines · Bac Pro Transport", "Lycée Simon Lazard, Sarreguemines · Bac Pro Transport", "ثانوية سيمون لازار، سارغومين · بكالوريا مهنية في النقل")}
              </p>
            </div>
            <h1 className="alive-enter text-4xl font-bold leading-[1.05] text-[#0f172a] dark:text-[#f8fafc] md:text-6xl" style={{ animationDelay: "120ms" }}>
              {(() => {
                const headline = pick(lang, "Understand transport, then calculate it.", "Comprendre le transport, puis le calculer.", "افهم النقل، ثم احسبه.");
                const cut = headline.lastIndexOf(" ");
                return (<>{headline.slice(0, cut + 1)}<span className="alive-gradient-text">{headline.slice(cut + 1)}</span></>);
              })()}
            </h1>
            <div className="alive-enter mt-5 h-1 w-16 rounded-full bg-[#f39c12] dark:bg-[#f4c06a]" style={{ animationDelay: "220ms" }} aria-hidden />
            <p className="alive-enter mt-5 max-w-xl text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]" style={{ animationDelay: "300ms" }}>
              {pick(
                lang,
                "A class website from Lycée Simon Lazard in Sarreguemines. It brings together the calculations and documents we use in Bac Pro Organisation du transport de marchandises: pallets, routes, driver times, Incoterms and the CMR.",
                "Un site de classe du Lycée Simon Lazard, à Sarreguemines. Il regroupe les calculs et les documents utilisés en Bac Pro Organisation du transport de marchandises : palettes, itinéraires, temps du chauffeur, Incoterms et CMR.",
                "موقع صفي من ثانوية سيمون لازار في سارغومين. يجمع الحسابات والوثائق التي نستخدمها في البكالوريا المهنية لتنظيم نقل البضائع: المنصات والمسارات وأوقات السائق والإنكوترمز ووثيقة CMR."
              )}
            </p>
            <div className="alive-enter mt-8 flex flex-wrap gap-3" style={{ animationDelay: "400ms" }}>
              <Link href="/transport"
                className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-6 py-3 text-base font-bold text-white transition hover:bg-[#24449e]">
                {pick(lang, "Calculate a shipment", "Calculer un transport", "احسب شحنة")}
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link href="/logistique"
                className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#ffffff] px-6 py-3 text-base font-bold text-[#0f172a] ring-1 ring-[#0f172a]/20 transition hover:ring-[#162c66] dark:bg-[#0f1117] dark:text-[#f8fafc] dark:ring-[#f8fafc]/30">
                {pick(lang, "Explore logistics", "Découvrir la logistique", "اكتشف اللوجستيك")}
              </Link>
            </div>
          </div>
          <figure className="alive-enter relative overflow-hidden rounded-2xl shadow-md ring-1 ring-[#0f172a]/15" style={{ animationDelay: "250ms" }}>
            <HeroTruck />
          </figure>
        </div>
      </section>

      <section className="border-b border-[#e2e8f0] bg-[#f1f5f9] dark:border-[#334155] dark:bg-[#1e293b]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 px-4 py-6 lg:grid-cols-4">
          {[
            { value: 76, label: ["definitions in French, English and Arabic", "définitions en français, anglais et arabe", "تعريفًا بالفرنسية والإنجليزية والعربية"] },
            { value: 36, label: ["Bac Pro quiz questions", "questions de quiz Bac Pro", "سؤالًا في اختبار البكالوريا المهنية"] },
            { value: 11, label: ["Incoterms® 2020 explained", "Incoterms® 2020 expliqués", "إنكوترمز 2020 مشروحة"] },
            { value: 17, label: ["ports and passages on the world map", "ports et passages sur la carte mondiale", "ميناءً وممرًا على خريطة العالم"] },
          ].map((stat, i) => (
            <Reveal key={stat.value} delay={i * 60}>
              <p className="text-base text-[#4b5563] dark:text-[#cbd5e1]">
                <span className="font-display text-2xl font-bold text-[#162c66] dark:text-[#f4c06a]"><Counter value={stat.value} /></span>{" "}
                {pick(lang, stat.label[0], stat.label[1], stat.label[2])}
              </p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a6206] dark:text-[#f4c06a]">Sarreguemines → {pick(lang, "the world", "le monde", "العالم")}</p>
          <h2 className="mt-2 text-3xl font-bold md:text-4xl">
            {pick(lang, "Sarreguemines and the main trade routes", "Sarreguemines et les grandes routes commerciales", "سارغومين وطرق التجارة الرئيسية")}
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "The lines start in Sarreguemines and go to a few large ports and cities. The world shipping map gives the details for Suez, Panama, Malacca and the other passages we study in class.",
              "Les lignes partent de Sarreguemines vers quelques grands ports et grandes villes. La carte mondiale maritime donne le détail pour Suez, Panama, Malacca et les autres passages étudiés en cours.",
              "تبدأ الخطوط من سارغومين وتذهب إلى بعض الموانئ والمدن الكبيرة. وتعطي خريطة الشحن العالمية التفاصيل عن السويس وبنما وملقا والممرات الأخرى التي ندرسها في الصف.")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/transport?section=monde"
              className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#162c66] px-5 py-3 font-bold text-white transition hover:bg-[#101f4d]">
              {pick(lang, "World shipping map", "Carte mondiale maritime", "خريطة الشحن العالمية")}
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link href="/logistique?section=jeu"
              className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#ffffff] px-5 py-3 font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] transition hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:text-[#f8fafc]">
              {pick(lang, "Truck loading game", "Jeu de chargement", "لعبة تحميل الشاحنة")}
            </Link>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <Suspense fallback={<div className="mx-auto aspect-square w-full max-w-[420px] rounded-full bg-[#e2e8f0] dark:bg-[#1e293b]" aria-hidden />}>
            <Globe />
          </Suspense>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <Reveal>
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">Lazard Transport</p>
            <h2 className="mt-2 text-3xl font-bold md:text-4xl">
              {pick(lang, "What do you need to do?", "Que devez-vous faire ?", "ماذا تحتاج أن تفعل؟")}
            </h2>
          </div>
          <label className="relative block w-full md:w-80">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#64748b]" />
            <input value={query} onChange={event => setQuery(event.target.value)}
              placeholder={pick(lang, "Search a tool…", "Rechercher un outil…", "ابحث عن أداة…")}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#ffffff] py-3 pl-12 pr-4 text-[#0f172a] outline-none placeholder:text-[#64748b] focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#1e293b] dark:text-[#f8fafc]" />
          </label>
        </div>
        </Reveal>

        {tools.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool, i) => {
              const Icon = tool.icon;
              return (
                <Reveal key={tool.href} delay={(i % 3) * 110} className="h-full">
                <Link href={tool.href}
                  className="alive-card group block h-full rounded-2xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <span className="alive-icon mb-5 inline-flex rounded-lg bg-[#e6f0ff] p-3 text-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f4c06a]">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="text-xl font-bold">{pick(lang, tool.title[0], tool.title[1], tool.title[2])}</h3>
                  <p className="mt-2 leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                    {pick(lang, tool.text[0], tool.text[1], tool.text[2])}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1 font-bold text-[#1e3a8a] dark:text-[#f4c06a]">
                    {pick(lang, "Open", "Ouvrir", "افتح")} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1.5 rtl:rotate-180" />
                  </span>
                </Link>
                </Reveal>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
            {pick(lang, "No tool matches that search yet.", "Aucun outil ne correspond encore à cette recherche.", "لا توجد أداة تطابق هذا البحث بعد.")}
          </p>
        )}
      </section>

      <section className="border-y border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#1e293b]">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <Reveal>
          <h2 className="text-3xl font-bold md:text-4xl">
            {pick(lang, "The four modes of transport", "Les quatre modes de transport", "وسائل النقل الأربع")}
          </h2>
          <p className="mt-3 max-w-2xl text-lg text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "The right choice depends on distance, volume, urgency, value and the documents available.",
              "Le bon choix dépend de la distance, du volume, de l’urgence, de la valeur et des documents disponibles.",
              "الاختيار الصحيح يعتمد على المسافة والحجم والاستعجال والقيمة والوثائق المتاحة.")}
          </p>
          </Reveal>
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {MODES.map((mode, i) => {
              const Icon = mode.icon;
              return (
                <Reveal key={mode.title[1]} delay={i * 110} className="h-full">
                <article className="alive-card h-full overflow-hidden rounded-[1.4rem] bg-[#ffffff] shadow-sm ring-1 ring-[#e2e8f0] transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-[#0f1117] dark:ring-[#334155]">
                  <div className="overflow-hidden">
                    <img src={mode.image} alt={mode.alt} loading="lazy" className="alive-zoom aspect-[16/10] w-full object-cover object-center" />
                  </div>
                  <div className="p-5">
                    <h3 className="flex items-center gap-2 text-xl font-bold">
                      <Icon className="alive-icon h-5 w-5 text-[#162c66] dark:text-[#f4c06a]" />
                      {pick(lang, mode.title[0], mode.title[1], mode.title[2])}
                    </h3>
                    <p className="mt-2 leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                      {pick(lang, mode.text[0], mode.text[1], mode.text[2])}
                    </p>
                  </div>
                </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-2">
        <Reveal>
          <div className="alive-card overflow-hidden rounded-[1.4rem] shadow-md ring-1 ring-[#0f172a]/15">
            <img src="/photos/warehouse.jpg" alt="Pallet racking inside a modern warehouse" loading="lazy"
              className="alive-zoom aspect-[16/10] w-full object-cover object-center" />
          </div>
        </Reveal>
        <Reveal delay={140}>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
            <Warehouse className="h-4 w-4" />
            {pick(lang, "From the warehouse to the road", "De l’entrepôt à la route", "من المستودع إلى الطريق")}
          </p>
          <h2 className="mt-3 text-3xl font-bold md:text-4xl">
            {pick(lang, "Preparing a shipment, step by step",
              "Préparer une expédition, étape par étape",
              "تجهيز شحنة، خطوة بخطوة")}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "First the pallets are prepared and measured. Then the route and the driving times are worked out. The Incoterm says who pays for each part and who carries the risk if something goes wrong.",
              "On prépare d’abord les palettes et on les mesure. Ensuite, on calcule l’itinéraire et les temps de conduite. L’Incoterm indique qui paie chaque partie et qui porte le risque en cas de problème.",
              "أولًا تُجهَّز المنصات وتُقاس. ثم يُحسب المسار وأوقات القيادة. ويحدد الإنكوترم من يدفع كل جزء ومن يتحمل المخاطرة عند حدوث مشكلة.")}
          </p>
          <Link href="/transport"
            className="alive-btn mt-7 inline-flex items-center gap-2 rounded-lg bg-[#162c66] px-5 py-3 font-bold text-white transition hover:bg-[#101f4d]">
            {pick(lang, "Plan a trip", "Planifier un trajet", "خطّط لرحلة")}
            <ArrowRight className="h-5 w-5" />
          </Link>
          <div className="mt-9">
            <p className="flex items-center gap-2 text-sm font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">
              <MessageCircle className="h-5 w-5 text-[#162c66]" />
              {pick(lang, "A word you don't know? Tap it and ask the assistant.",
                    "Un mot que vous ne connaissez pas ? Touchez-le et demandez à l'assistant.",
                    "كلمة لا تعرفها؟ اضغطها واسأل المساعد.")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DEFINITION_CHIPS.map(chip => (
                <button key={chip.term[1]}
                  onClick={() => askChatbot(pick(lang, chip.question[0], chip.question[1], chip.question[2]))}
                  title={pick(lang, chip.question[0], chip.question[1], chip.question[2])}
                  className="alive-chip rounded-lg bg-[#ffffff] px-4 py-2 text-left text-sm ring-1 ring-[#e2e8f0] hover:ring-[#162c66] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <strong className="text-[#1e3a8a] dark:text-[#f4c06a]">{pick(lang, chip.term[0], chip.term[1], chip.term[2])}</strong>
                  <span className="text-[#4b5563] dark:text-[#cbd5e1]"> — {pick(lang, chip.gloss[0], chip.gloss[1], chip.gloss[2])}</span>
                </button>
              ))}
            </div>
          </div>
        </Reveal>
      </section>
      <section className="border-t border-[#e2e8f0] bg-[#f8fafc] dark:border-[#334155] dark:bg-[#0f1117]">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
                  Blog
                </p>
                <h2 className="mt-2 text-2xl font-bold md:text-3xl">
                  {pick(lang, "Latest articles", "Derniers articles", "أحدث المقالات")}
                </h2>
              </div>
              <Link href="/blog"
                className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#162c66] px-5 py-2.5 font-bold text-white transition hover:bg-[#101f4d]">
                {pick(lang, "See the blog", "Voir le blog", "شوف المدونة")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </div>
          </Reveal>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            {BLOG_ARTICLES.slice(0, 3).map((article, i) => (
              <Reveal key={article.slug} delay={i * 110} className="h-full">
                <article className="alive-card h-full overflow-hidden rounded-2xl bg-[#ffffff] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <Link href={`/blog/${article.slug}`}>
                    <img src={article.image.src} alt={article.image.alt} loading="lazy"
                      className="alive-zoom aspect-[16/8] w-full object-cover object-center" />
                  </Link>
                  <div className="p-5">
                    <h3 className="font-bold leading-snug">
                      <Link href={`/blog/${article.slug}`} className="hover:underline">
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                      {article.description}
                    </p>
                    <Link href={`/blog/${article.slug}`}
                      className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">
                      {pick(lang, "Read", "Lire", "اقرأ")}
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
