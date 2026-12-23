import { lazy, Suspense } from "react";
import { Link } from "wouter";
import {
  ArrowRight, Calculator, FileText, Package, Route,
  MessageCircle, Ship, Plane, TrainFront, Truck, Warehouse, LayoutDashboard,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Counter, HeroTruck, Reveal } from "@/components/Alive";
import { BLOG_ARTICLES, readingTimeMinutes } from "@/lib/blog";

const Globe = lazy(() => import("@/components/Globe"));

type Lang = "en" | "fr" | "ar";
const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

const MODES = [
  {
    image: "/photos/road.jpg",
    pos: "18% 92%", zoom: "scale-[1.7] origin-[18%_92%]",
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
    pos: "30% 8%", zoom: "scale-[1.8] origin-[30%_8%]",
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
    pos: "28% 62%", zoom: "scale-[1.5] origin-[28%_62%]",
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
    pos: "22% 38%", zoom: "scale-[1.8] origin-[22%_38%]",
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
  { href: "/transport", icon: LayoutDashboard, title: ["Dashboard", "Tableau de bord", "لوحة القيادة"], hint: ["Fleet & alerts (demo)", "Flotte et alertes (démo)", "أسطول وتنبيهات (تجريبي)"] },
  { href: "/transport?section=trajet", icon: Route, title: ["Trip & price", "Trajet et prix", "الرحلة والسعر"], hint: ["Route, km, price", "Itinéraire, km, prix", "مسار وكيلومترات وسعر"] },
  { href: "/logistique?section=outils", icon: Package, title: ["LDM & CO₂", "LDM et CO₂", "LDM وCO₂"], hint: ["Volume calculations", "Calculs de volume", "حسابات الحجم"] },
  { href: "/transport?section=chauffeur", icon: Truck, title: ["Driver rules", "Règles chauffeur", "قواعد السائق"], hint: ["Driving & rest", "Conduite et repos", "قيادة وراحة"] },
  { href: "/transport?section=incoterms#transport-incoterms", icon: FileText, title: ["Incoterms", "Incoterms", "إنكوترمز"], hint: ["11 rules + simulator", "11 règles + simulateur", "11 قاعدة + محاكي"] },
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

  return (
    <div>
      <section className="relative overflow-hidden border-b border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#0f1117]">
        <div className="alive-blob alive-blob-navy" aria-hidden />
        <div className="alive-blob alive-blob-orange" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 pb-8 pt-8 md:grid-cols-[1.05fr_0.95fr] md:pt-14">
          <div>
            {/* No badge logo here: header + trailer + billemax already carry it. */}
            <div className="alive-enter mb-6 flex items-center gap-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
                {pick(lang, "Transport · Logistics", "Transport · Logistique", "النقل · اللوجستيك")}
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
                "The calculations and documents of transport, in one place: pallets, routes, driver times, Incoterms and the CMR.",
                "Les calculs et les documents du transport, au même endroit : palettes, itinéraires, temps du chauffeur, Incoterms et CMR.",
                "حسابات ووثائق النقل في مكان واحد: المنصات والمسارات وأوقات السائق والإنكوترمز ووثيقة CMR."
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
            { value: 75, label: ["definitions in French, English and Arabic", "définitions en français, anglais et arabe", "تعريفًا بالفرنسية والإنجليزية والعربية"] },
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

      <section className="mx-auto grid max-w-6xl items-center gap-5 px-4 py-8 md:grid-cols-2">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a6206] dark:text-[#f4c06a]">Sarreguemines → {pick(lang, "the world", "le monde", "العالم")}</p>
          <h2 className="mt-2 text-2xl font-bold md:text-3xl">
            {pick(lang, "Sarreguemines and the main trade routes", "Sarreguemines et les grandes routes commerciales", "سارغومين وطرق التجارة الرئيسية")}
          </h2>
          <p className="mt-2 text-base leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "The lines start in Sarreguemines and go to a few large ports and cities. The world shipping map gives the details for Suez, Panama, Malacca and the other passages we study in class.",
              "Les lignes partent de Sarreguemines vers quelques grands ports et grandes villes. La carte mondiale maritime donne le détail pour Suez, Panama, Malacca et les autres passages étudiés en cours.",
              "تبدأ الخطوط من سارغومين وتذهب إلى بعض الموانئ والمدن الكبيرة. وتعطي خريطة الشحن العالمية التفاصيل عن السويس وبنما وملقا والممرات الأخرى التي ندرسها في الصف.")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link href="/transport?section=monde"
              className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#162c66] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#101f4d]">
              {pick(lang, "World shipping map", "Carte mondiale maritime", "خريطة الشحن العالمية")}
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link href="/logistique?section=jeu"
              className="alive-btn inline-flex items-center gap-2 rounded-lg bg-[#ffffff] px-4 py-2.5 text-sm font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] transition hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:text-[#f8fafc]">
              {pick(lang, "Truck loading game", "Jeu de chargement", "لعبة تحميل الشاحنة")}
            </Link>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <Suspense fallback={<div className="mx-auto aspect-square w-full max-w-[280px] rounded-full bg-[#e2e8f0] dark:bg-[#1e293b]" aria-hidden />}>
            <div className="mx-auto w-full max-w-[280px] md:max-w-[340px]"><Globe /></div>
          </Suspense>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="text-xl font-bold md:text-2xl">
          {pick(lang, "Tools", "Outils", "الأدوات")}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {TOOLS.map((tool, i) => {
            const Icon = tool.icon;
            return (
              <Link key={tool.href} href={tool.href}
                className={`group flex items-center gap-3 rounded-xl bg-[#ffffff] px-3.5 py-3 ring-1 ring-[#e2e8f0] transition hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155] ${i === TOOLS.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}>
                <span className="inline-flex shrink-0 rounded-lg bg-[#e6f0ff] p-2 text-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f4c06a]">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold leading-tight">{pick(lang, tool.title[0], tool.title[1], tool.title[2])}</span>
                  <span className="block truncate text-xs text-[#64748b] dark:text-[#94a3b8]">{pick(lang, tool.hint[0], tool.hint[1], tool.hint[2])}</span>
                </span>
                <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-[#1e3a8a] transition group-hover:translate-x-0.5 rtl:rotate-180 dark:text-[#f4c06a]" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-y border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#1e293b]">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <Reveal>
          <h2 className="text-2xl font-bold md:text-3xl">
            {pick(lang, "The four modes of transport", "Les quatre modes de transport", "وسائل النقل الأربع")}
          </h2>
          <p className="mt-2 max-w-2xl text-base text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "The right choice depends on distance, volume, urgency, value and the documents available.",
              "Le bon choix dépend de la distance, du volume, de l’urgence, de la valeur et des documents disponibles.",
              "الاختيار الصحيح يعتمد على المسافة والحجم والاستعجال والقيمة والوثائق المتاحة.")}
          </p>
          </Reveal>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {MODES.map((mode, i) => {
              const Icon = mode.icon;
              return (
                <Reveal key={mode.title[1]} delay={i * 110} className="h-full">
                <article className="alive-card h-full overflow-hidden rounded-xl bg-[#ffffff] shadow-sm ring-1 ring-[#e2e8f0] transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-[#0f1117] dark:ring-[#334155]">
                  <div className="overflow-hidden">
                    <img src={mode.image} alt={mode.alt} loading="lazy" className={`aspect-[4/3] w-full object-cover ${mode.zoom}`} style={{ objectPosition: mode.pos }} />
                  </div>
                  <div className="p-3">
                    <h3 className="flex items-center gap-1.5 text-base font-bold">
                      <Icon className="alive-icon h-4 w-4 shrink-0 text-[#162c66] dark:text-[#f4c06a]" />
                      {pick(lang, mode.title[0], mode.title[1], mode.title[2])}
                    </h3>
                    <p className="mt-1 text-[13px] leading-snug text-[#4b5563] dark:text-[#cbd5e1]">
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

      <section className="mx-auto grid max-w-6xl items-center gap-5 px-4 py-8 md:grid-cols-2">
        <Reveal>
          <div className="alive-card overflow-hidden rounded-xl shadow-md ring-1 ring-[#0f172a]/15">
            <img src="/photos/warehouse.jpg" alt="Pallet racking inside a modern warehouse" loading="lazy"
              className="alive-zoom h-44 w-full object-cover object-center md:h-64" />
          </div>
        </Reveal>
        <Reveal delay={140}>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
            <Warehouse className="h-4 w-4" />
            {pick(lang, "From the warehouse to the road", "De l’entrepôt à la route", "من المستودع إلى الطريق")}
          </p>
          <h2 className="mt-2 text-2xl font-bold md:text-3xl">
            {pick(lang, "Preparing a shipment, step by step",
              "Préparer une expédition, étape par étape",
              "تجهيز شحنة، خطوة بخطوة")}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(lang,
              "First the pallets are prepared and measured. Then the route and the driving times are worked out. The Incoterm says who pays for each part and who carries the risk if something goes wrong.",
              "On prépare d’abord les palettes et on les mesure. Ensuite, on calcule l’itinéraire et les temps de conduite. L’Incoterm indique qui paie chaque partie et qui porte le risque en cas de problème.",
              "أولًا تُجهَّز المنصات وتُقاس. ثم يُحسب المسار وأوقات القيادة. ويحدد الإنكوترم من يدفع كل جزء ومن يتحمل المخاطرة عند حدوث مشكلة.")}
          </p>
          <Link href="/transport?section=trajet#transport-trajet"
            className="alive-btn mt-5 inline-flex items-center gap-2 rounded-lg bg-[#162c66] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#101f4d]">
            {pick(lang, "Plan a trip", "Planifier un trajet", "خطّط لرحلة")}
            <ArrowRight className="h-5 w-5" />
          </Link>
          <div className="mt-6">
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
                  className="alive-chip rounded-lg bg-[#ffffff] px-3 py-1.5 text-left text-xs ring-1 ring-[#e2e8f0] hover:ring-[#162c66] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <strong className="text-[#1e3a8a] dark:text-[#f4c06a]">{pick(lang, chip.term[0], chip.term[1], chip.term[2])}</strong>
                  <span className="text-[#4b5563] dark:text-[#cbd5e1]"> — {pick(lang, chip.gloss[0], chip.gloss[1], chip.gloss[2])}</span>
                </button>
              ))}
            </div>
          </div>
        </Reveal>
      </section>
      <section className="border-t border-[#e2e8f0] bg-[#f8fafc] dark:border-[#334155] dark:bg-[#0f1117]">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
                  Blog
                </p>
                <h2 className="mt-1 text-xl font-bold md:text-2xl">
                  {pick(lang, "Latest articles", "Derniers articles", "أحدث المقالات")}
                </h2>
              </div>
              <Link href="/blog"
                className="alive-btn inline-flex items-center gap-1.5 rounded-lg bg-[#162c66] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#101f4d]">
                {pick(lang, "See the blog", "Voir le blog", "شوف المدونة")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </div>
          </Reveal>
          <div className="mt-4 grid gap-2.5 lg:grid-cols-3">
            {BLOG_ARTICLES.slice(0, 3).map((article, i) => (
              <Reveal key={article.slug} delay={i * 110} className="h-full">
                <article className="alive-card flex h-full overflow-hidden rounded-xl bg-[#ffffff] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]">
                  <Link href={`/blog/${article.slug}`} className="shrink-0">
                    <img src={article.image.src} alt={article.image.alt} loading="lazy"
                      className="h-full w-20 object-cover object-center sm:w-28" />
                  </Link>
                  <div className="min-w-0 p-3">
                    <h3 className="line-clamp-3 text-[14px] font-bold leading-snug sm:text-[15px]">
                      <Link href={`/blog/${article.slug}`} className="hover:underline">
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-1 line-clamp-1 hidden text-[13px] leading-snug sm:block text-[#4b5563] dark:text-[#cbd5e1]">
                      {article.description}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[#9a6206] dark:text-[#f4c06a]">{article.category} · {readingTimeMinutes(article)} min</p>
                    <Link href={`/blog/${article.slug}`} aria-label={`${pick(lang, "Read", "Lire", "اقرأ")} : ${article.title}`}
                      className="mt-1 inline-flex items-center gap-1 text-[13px] font-bold text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">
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
