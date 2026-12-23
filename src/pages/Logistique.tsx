import { lazy, Suspense, useEffect, useState } from "react";
import {
  AlertTriangle, BookOpen, Calculator, FileText, Forklift, Globe, GraduationCap,
} from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import LogisticsTools from "@/pages/LogisticsTools";
import Documents from "@/pages/Documents";
import Glossary from "@/components/Glossary";
import BacProQuiz from "@/components/BacProQuiz";
import LoadingGame from "@/components/LoadingGame";
import GeoChallenge from "@/components/GeoChallenge";
import { SectionBar, SectionHub, pickTri, triText, type HubSection } from "@/components/SectionHub";
import { resolveLogistiqueSection, type LogistiqueSection } from "@/lib/sections";
const DocumentsModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.DocumentsModule })));

/*
 * Logistique is a hub of clickable subsections. The landing view shows only
 * the cards; choosing one opens only that subsection (?section=...).
 */

const SECTIONS: HubSection<LogistiqueSection>[] = [
  {
    id: "outils", icon: Calculator,
    label: triText("Logistics tools", "Outils logistiques", "أدوات اللوجستيك"),
    description: triText("Pallets, volume, LDM, cost, CO₂ and dispatch — all the calculators in one place.", "Palettes, volume, mètres linéaires, coût, CO₂ et dispatch — tous les calculateurs au même endroit.", "المنصات والحجم والمتر الطولي والكلفة وCO₂ وتنظيم النقل — كل الحاسبات في مكان واحد."),
  },
  {
    id: "documents", icon: FileText,
    label: triText("Documents, CMR & ADR", "Documents, CMR et ADR", "الوثائق وCMR وADR"),
    description: triText("CMR, quotations, delivery notes and dangerous-goods classes in one place.", "CMR, devis, bons de livraison et classes ADR au même endroit.", "CMR وعروض الأسعار ووصول التسليم وفئات البضائع الخطرة في مكان واحد."),
  },
  {
    id: "definitions", icon: BookOpen,
    label: triText("Definitions", "Définitions", "التعريفات"),
    description: triText("The transport and logistics glossary, in three languages.", "Le glossaire transport et logistique, en trois langues.", "معجم النقل واللوجستيك بثلاث لغات."),
  },
  {
    id: "quiz", icon: GraduationCap,
    label: triText("Quiz & practice", "Quiz et entraînement", "الاختبار والتدريب"),
    description: triText("Bac Pro quiz, truck loading game and geo challenge together.", "Quiz Bac Pro, jeu de chargement et défi géo réunis.", "اختبار البكالوريا ولعبة تحميل الشاحنة وتحدي الجغرافيا معًا."),
  },
];

function sectionFromUrl(): LogistiqueSection | null {
  const params = new URLSearchParams(window.location.search);
  return resolveLogistiqueSection(params.get("section") ?? params.get("tab"));
}

export default function Logistique() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pickTri(lang, triText(en, fr, ar));
  const [active, setActive] = useState<LogistiqueSection | null>(sectionFromUrl);

  useEffect(() => {
    // Deep link to a tool section: scroll to it, clearing the header.
    if (!active) return;
    const timers = [60, 300, 700].map(ms => window.setTimeout(() => {
      document.getElementById("logistique-section-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [active]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("section") === "incoterms" || params.get("tab") === "incoterms") {
      window.location.replace("/transport?section=incoterms#transport-incoterms");
      return;
    }
    setActive(sectionFromUrl());
    const onPop = () => setActive(sectionFromUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const choose = (id: LogistiqueSection | null) => {
    setActive(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("section", id);
    else url.searchParams.delete("section");
    url.searchParams.delete("tab");
    url.hash = "";
    window.history.pushState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <div className="border-b border-[#e2e8f0] bg-[#e6f0ff] dark:border-[#334155] dark:bg-[#1e293b]">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-10">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">Lazard Transport</p>
          <h1 className="text-4xl font-bold text-[#0f172a] dark:text-[#f8fafc] md:text-5xl">
            {L("Logistics", "Logistique", "اللوجستيك")}
          </h1>
          <p className="mt-3 max-w-3xl text-lg text-[#4b5563] dark:text-[#cbd5e1]">
            {L("Choose a subsection below. Only the part you open is displayed — no giant page to scroll through. The Incoterms table lives in Transport.",
               "Choisissez une sous-section ci-dessous. Seule la partie ouverte s'affiche — pas de page géante à faire défiler. La table des Incoterms est dans Transport.",
               "اختر قسمًا فرعيًا أدناه. يظهر فقط الجزء الذي تفتحه — دون صفحة ضخمة للتمرير. جدول الإنكوترمز موجود في النقل.")}
          </p>
        </div>
      </div>

      <div id="logistique-section-top" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10">
        {active === null ? (
          <SectionHub<LogistiqueSection>
            sections={SECTIONS}
            onChoose={choose}
            heading={triText("Logistics subsections", "Sous-sections Logistique", "أقسام اللوجستيك الفرعية")}
            intro={triText("Four clear entries: calculators, documents + ADR, glossary, quiz + practice.", "Quatre entrées claires : calculateurs, documents + ADR, glossaire, quiz + entraînement.", "أربعة مداخل واضحة: الحاسبات، الوثائق + ADR، المعجم، الاختبار + التدريب.")}
          />
        ) : (
          <>
            <SectionBar<LogistiqueSection>
              sections={SECTIONS}
              active={active === "co2" || active === "dispatch" ? "outils" : active === "adr" ? "documents" : active === "entrainement" ? "quiz" : active}
              onChoose={choose}
              onBack={() => choose(null)}
              backLabel={triText("All Logistics subsections", "Toutes les sous-sections Logistique", "كل أقسام اللوجستيك الفرعية")}
              ariaLabel={triText("Logistics subsections", "Sous-sections Logistique", "أقسام اللوجستيك الفرعية")}
            />
            {(active === "outils" || active === "co2" || active === "dispatch") && (
              <div id="logistique-outils" className="scroll-mt-28"><LogisticsTools key={active} initialTab={active === "outils" ? undefined : active} /></div>
            )}
            {(active === "documents" || active === "adr") && (
              <div id="logistique-documents" className="scroll-mt-28 space-y-12">
                <Documents />
                <Suspense fallback={<div className="min-h-[30vh]" aria-busy="true" />}>
                  <DocumentsModule />
                </Suspense>
                <LogisticsTools tool="adr" />
              </div>
            )}
            {active === "definitions" && <div id="logistique-definitions" className="scroll-mt-28"><Glossary /></div>}
            {(active === "quiz" || active === "entrainement") && (<div id="logistique-quiz" className="scroll-mt-28 space-y-12"><BacProQuiz /><Entrainement /></div>)}
          </>
        )}
      </div>
    </div>
  );
}

/** Practice area: loading game + geo challenge behind one hub card. */
function Entrainement() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pickTri(lang, triText(en, fr, ar));
  const [tab, setTab] = useState<"jeu" | "geo">("jeu");
  const btn = (id: "jeu" | "geo", icon: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1e3a8a]/40 ${
        tab === id
          ? "bg-[#1e3a8a] text-white dark:bg-[#2f54b8]"
          : "bg-[#ffffff] text-[#0f172a] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc] dark:ring-[#334155]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {btn("jeu", <Forklift className="h-4 w-4" />, L("Truck loading game", "Jeu de chargement", "لعبة تحميل الشاحنة"))}
        {btn("geo", <Globe className="h-4 w-4" />, L("Geo challenge", "Géo Challenge", "تحدي الجغرافيا"))}
      </div>
      {tab === "jeu" ? <LoadingGame /> : <GeoChallenge />}
    </div>
  );
}
