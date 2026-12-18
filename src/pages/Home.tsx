import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight, Calculator, FileText, MapPin, Package, Route,
  MessageCircle, Search, Ship, Plane, TrainFront, Truck, Warehouse,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Counter, HeroScene, Reveal } from "@/components/Alive";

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
      "The workhorse for large volumes over long distances.",
      "Le mode des gros volumes sur les longues distances.",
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
      "Strong for heavy loads and regular continental corridors.",
      "Efficace pour les charges lourdes et les corridors réguliers.",
      "مناسب للأحمال الثقيلة والممرات القارية المنتظمة.",
    ],
  },
];

const TOOLS = [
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
  { term: "PTRA", gloss: ["Max mass of the combination", "Masse max de l'ensemble", "الكتلة القصوى للمجموعة"],
    question: ["What does PTRA mean, and how is payload calculated from it?", "Que signifie PTRA, et comment calcule-t-on la charge utile à partir du PTRA ?", "ماذا يعني PTRA وكيف تُحسب الحمولة الصافية منه؟"] },
  { term: "CMR", gloss: ["Road transport contract", "Contrat de transport routier", "عقد النقل البري"],
    question: ["What is a CMR document and what is it used for?", "Qu'est-ce qu'un document CMR et à quoi sert-il ?", "ما هي وثيقة CMR وما فائدتها؟"] },
  { term: "LDM / ML", gloss: ["Loading metres", "Mètres linéaires de chargement", "المتر الطولي للتحميل"],
    question: ["What is a loading metre (LDM) and how many LDM is one EUR pallet?", "Qu'est-ce qu'un mètre linéaire de chargement (ML) et combien de ML fait une palette EUR ?", "ما هو المتر الطولي للتحميل وكم يساوي لمنصة EUR واحدة؟"] },
  { term: "Incoterm", gloss: ["Who pays, who bears risk", "Qui paie, qui porte le risque", "من يدفع ومن يتحمل المخاطرة"],
    question: ["What is an Incoterm? Explain the difference between FCA, DAP and CIF simply.", "Qu'est-ce qu'un Incoterm ? Explique simplement la différence entre FCA, DAP et CIF.", "ما هو الإنكوترم؟ اشرح ببساطة الفرق بين FCA وDAP وCIF."] },
  { term: "ADR", gloss: ["Dangerous goods by road", "Marchandises dangereuses par route", "البضائع الخطرة برًا"],
    question: ["What is ADR and what are its main dangerous-goods classes?", "Qu'est-ce que l'ADR et quelles sont ses principales classes de marchandises dangereuses ?", "ما هو ADR وما فئات البضائع الخطرة الرئيسية فيه؟"] },
  { term: "Repos journalier réduit", gloss: ["9h instead of 11h, max 3 times", "9 h au lieu de 11 h, max 3 fois", "9 ساعات بدل 11، 3 مرات كحد أقصى"],
    question: ["What is a reduced daily rest for a truck driver? Is compensation due for it?", "Qu'est-ce qu'un repos journalier réduit pour un chauffeur routier ? Une compensation est-elle due ?", "ما هي الراحة اليومية المخفّضة لسائق الشاحنة؟ وهل يستحق تعويضًا عنها؟"] },
  { term: "Pause 45 min", gloss: ["After 4h30 of driving", "Après 4 h 30 de conduite", "بعد 4س30 قيادة"],
    question: ["When must a truck driver take a 45-minute break, and can it be split 15 + 30?", "Quand un chauffeur routier doit-il prendre une pause de 45 minutes, et peut-elle être fractionnée 15 + 30 ?", "متى يجب على سائق الشاحنة أخذ استراحة 45 دقيقة، وهل يمكن تقسيمها 15 + 30؟"] },
  { term: "Poids taxable", gloss: ["Chargeable weight", "Poids facturé (réel ou volumétrique)", "الوزن الخاضع للفوترة"],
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
        <div className="alive-blob left-[-120px] top-[-120px] h-80 w-80 bg-[#1e3a8a]/15 dark:bg-[#1e3a8a]/35" aria-hidden />
        <div className="alive-blob right-[-100px] top-24 h-72 w-72 bg-[#f39c12]/20 dark:bg-[#f4c06a]/15" style={{ animationDelay: "-6s" }} aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-14 md:grid-cols-[1.05fr_0.95fr] md:pt-20">
          <div>
            <div className="alive-enter mb-6 flex items-center gap-4">
              <img src="/logo.png" alt="Logo Lazard Transport" className="alive-logo-ring h-20 w-20 rounded-full object-contain md:h-24 md:w-24" />
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
                {pick(lang, "School project · Lycée Simon Lazard", "Projet scolaire · Lycée Simon Lazard", "مشروع مدرسي · ثانوية سيمون لازار")}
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
                "Practical tools for pallets, routes, documents and the choices behind a shipment — made for Bac Pro Transport students.",
                "Des outils concrets pour les palettes, les itinéraires, les documents et les choix derrière une expédition — pensés pour les élèves de Bac Pro Transport.",
                "أدوات عملية للمنصات والمسارات والوثائق والاختيارات وراء كل شحنة — مصممة لطلاب البكالوريا المهنية في النقل."
              )}
            </p>
            <div className="alive-enter mt-8 flex flex-wrap gap-3" style={{ animationDelay: "400ms" }}>
              <Link href="/transport"
                className="alive-btn inline-flex items-center gap-2 rounded-full bg-[#1e3a8a] px-7 py-4 text-base font-bold text-white transition hover:bg-[#24449e]">
                {pick(lang, "Calculate a shipment", "Calculer un transport", "احسب شحنة")}
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link href="/logistique"
                className="alive-btn inline-flex items-center gap-2 rounded-full bg-[#ffffff] px-7 py-4 text-base font-bold text-[#0f172a] ring-1 ring-[#0f172a]/20 transition hover:ring-[#162c66] dark:bg-[#0f1117] dark:text-[#f8fafc] dark:ring-[#f8fafc]/30">
                {pick(lang, "Explore logistics", "Découvrir la logistique", "اكتشف اللوجستيك")}
              </Link>
            </div>
          </div>
          <figure className="alive-enter relative overflow-hidden rounded-[2rem] shadow-2xl ring-1 ring-[#0f172a]/15" style={{ animationDelay: "250ms" }}>
            <img src="/photos/road.jpg" alt="Trucks crossing a European motorway bridge in the mountains"
              className="alive-kenburns aspect-[4/3] w-full object-cover" />
            <span className="alive-float absolute left-4 top-4 rounded-full bg-[#162c66]/90 px-4 py-2 text-sm font-bold text-white shadow-lg backdrop-blur">
              🚛 33 {pick(lang, "EUR pallets", "palettes EUR", "منصة EUR")}
            </span>
            <span className="alive-float-slow absolute bottom-16 right-4 rounded-full bg-[#f39c12] px-4 py-2 text-sm font-bold text-[#0f172a] shadow-lg" style={{ animationDelay: "-3s" }}>
              ⏸ 4 h 30 → 45 min
            </span>
            <figcaption className="bg-[#ffffff] px-5 py-3 text-sm text-[#4b5563] dark:bg-[#0f1117] dark:text-[#cbd5e1]">
              {pick(lang, "Real routes, real constraints: distance, time, documents and cost.",
                "De vrais itinéraires, de vraies contraintes : distance, temps, documents et coût.",
                "مسارات حقيقية وقيود حقيقية: المسافة والوقت والوثائق والتكلفة.")}
            </figcaption>
          </figure>
        </div>
        <HeroScene />
      </section>

      <section className="relative overflow-hidden bg-[#162c66] text-white dark:bg-[#101f4d]">
        <svg className="pointer-events-none absolute inset-x-0 top-1/2 w-full -translate-y-1/2 opacity-25" height="60" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden>
          <path d="M0 42 C 300 6, 700 58, 1200 18" fill="none" stroke="#f4c06a" strokeWidth="2.5" strokeDasharray="3 13" strokeLinecap="round" className="alive-stats-route" />
        </svg>
        <div className="relative mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-10 text-center lg:grid-cols-4">
          {[
            { value: 52, label: ["definitions FR · EN · AR", "définitions FR · EN · AR", "تعريفًا بالفرنسية والإنجليزية والعربية"] },
            { value: 36, label: ["Bac Pro quiz questions", "questions de quiz Bac Pro", "سؤالًا في اختبار البكالوريا"] },
            { value: 11, label: ["Incoterms® 2020 explained", "Incoterms® 2020 expliqués", "إنكوترمز 2020 مشروحة"] },
            { value: 17, label: ["ports & passages on the world map", "ports et passages sur la carte mondiale", "ميناءً وممرًا على خريطة العالم"] },
          ].map((stat, i) => (
            <Reveal key={stat.value} delay={i * 120}>
              <p className="font-display text-4xl font-bold text-[#f4c06a] md:text-5xl"><Counter value={stat.value} /></p>
              <p className="mt-1.5 text-sm font-semibold text-[#dbeafe]">{pick(lang, stat.label[0], stat.label[1], stat.label[2])}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a6206] dark:text-[#f4c06a]">Sarreguemines → {pick(lang, "the world", "le monde", "العالم")}</p>
          <h2 className="mt-2 text-3xl font-bold md:text-4xl">
            {pick(lang, "From our lycée to the world's routes", "De notre lycée aux routes du monde", "من ثانويتنا إلى طرق العالم")}
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "Every shipment connects Sarreguemines to ports, canals and cities far away. Spin the globe, then explore the world shipping map: Suez, Panama, Malacca and the great ports.",
              "Chaque expédition relie Sarreguemines à des ports, des canaux et des villes lointaines. Faites tourner le globe, puis explorez la carte mondiale maritime : Suez, Panama, Malacca et les grands ports.",
              "كل شحنة تربط سارغومين بموانئ وقنوات ومدن بعيدة. أدر الكرة الأرضية ثم استكشف خريطة الشحن العالمية: السويس وبنما وملقا والموانئ الكبرى.")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/transport?section=monde"
              className="alive-btn inline-flex items-center gap-2 rounded-full bg-[#162c66] px-6 py-3.5 font-bold text-white transition hover:bg-[#101f4d]">
              {pick(lang, "World shipping map", "Carte mondiale maritime", "خريطة الشحن العالمية")}
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link href="/logistique?section=jeu"
              className="alive-btn inline-flex items-center gap-2 rounded-full bg-[#ffffff] px-6 py-3.5 font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] transition hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:text-[#f8fafc]">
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
              className="w-full rounded-full border border-[#e2e8f0] bg-[#ffffff] py-3 pl-12 pr-4 text-[#0f172a] outline-none placeholder:text-[#64748b] focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#1e293b] dark:text-[#f8fafc]" />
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
                  className="alive-card group block h-full rounded-3xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <span className="alive-icon mb-5 inline-flex rounded-2xl bg-[#e6f0ff] p-3 text-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f4c06a]">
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
          <p className="rounded-3xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
            {pick(lang, "No tool matches that search yet.", "Aucun outil ne correspond encore à cette recherche.", "لا توجد أداة تطابق هذا البحث بعد.")}
          </p>
        )}
      </section>

      <section className="border-y border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#1e293b]">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <Reveal>
          <h2 className="text-3xl font-bold md:text-4xl">
            {pick(lang, "Four modes, four different jobs", "Quatre modes, quatre usages différents", "أربع وسائل، أربعة استخدامات مختلفة")}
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
                <article className="alive-card h-full overflow-hidden rounded-3xl bg-[#ffffff] ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
                  <div className="overflow-hidden">
                    <img src={mode.image} alt={mode.alt} loading="lazy" className="alive-zoom aspect-[4/3] w-full object-cover" />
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
          <div className="alive-card overflow-hidden rounded-[2rem] ring-1 ring-[#0f172a]/15">
            <img src="/photos/warehouse.jpg" alt="Pallet racking inside a modern warehouse" loading="lazy"
              className="alive-zoom aspect-[4/3] w-full object-cover" />
          </div>
        </Reveal>
        <Reveal delay={140}>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
            <Warehouse className="h-4 w-4" />
            {pick(lang, "From the warehouse to the road", "De l’entrepôt à la route", "من المستودع إلى الطريق")}
          </p>
          <h2 className="mt-3 text-3xl font-bold md:text-4xl">
            {pick(lang, "A shipment is a chain of small decisions.",
              "Une expédition, c’est une chaîne de petites décisions.",
              "الشحنة سلسلة من القرارات الصغيرة.")}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "How the pallets are built changes the space used. The route changes the time. The Incoterm changes who pays and who carries the risk. The tools here make those links visible.",
              "La façon de préparer les palettes change l’espace utilisé. L’itinéraire change le délai. L’Incoterm change qui paie et qui porte le risque. Les outils du site rendent ces liens visibles.",
              "طريقة تجهيز المنصات تغيّر المساحة المستخدمة. المسار يغيّر الوقت. الإنكوترم يغيّر من يدفع ومن يتحمل المخاطرة. أدوات الموقع توضح هذه الروابط.")}
          </p>
          <Link href="/transport"
            className="alive-btn mt-7 inline-flex items-center gap-2 rounded-full bg-[#162c66] px-6 py-3.5 font-bold text-white transition hover:bg-[#101f4d]">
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
                <button key={chip.term}
                  onClick={() => askChatbot(pick(lang, chip.question[0], chip.question[1], chip.question[2]))}
                  title={pick(lang, chip.question[0], chip.question[1], chip.question[2])}
                  className="alive-chip rounded-full bg-[#ffffff] px-4 py-2 text-left text-sm ring-1 ring-[#e2e8f0] hover:ring-[#162c66] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <strong className="text-[#1e3a8a] dark:text-[#f4c06a]">{chip.term}</strong>
                  <span className="text-[#4b5563] dark:text-[#cbd5e1]"> — {pick(lang, chip.gloss[0], chip.gloss[1], chip.gloss[2])}</span>
                </button>
              ))}
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
