import { useEffect, useState } from "react";
import {
  AlertTriangle, BookOpen, Calculator, FileText, Forklift, Globe, GraduationCap, Leaf, Truck,
} from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import LogisticsTools from "@/pages/LogisticsTools";
import Documents from "@/pages/Documents";
import Glossary from "@/components/Glossary";
import BacProQuiz from "@/components/BacProQuiz";
import LoadingGame from "@/components/LoadingGame";
import { SectionBar, SectionHub, pickTri, triText, type HubSection } from "@/components/SectionHub";
import { resolveLogistiqueSection, type LogistiqueSection } from "@/lib/sections";

/*
 * Logistique is a hub of clickable subsections. The landing view shows only
 * the cards; choosing one opens only that subsection (?section=...).
 */

const SECTIONS: HubSection<LogistiqueSection>[] = [
  {
    id: "outils", icon: Calculator,
    label: triText("Logistics tools", "Outils logistiques", "أدوات اللوجستيك"),
    description: triText("Truck bed, pallets, volume, LDM and cost simulation.", "Plateau camion, palettes, volume, mètres linéaires et simulation de coût.", "صندوق الشاحنة والمنصات والحجم والمتر الطولي ومحاكاة الكلفة."),
  },
  {
    id: "documents", icon: FileText,
    label: triText("Documents & CMR", "Documents et CMR", "الوثائق وCMR"),
    description: triText("Create CMR, quotations and delivery notes.", "Créer une CMR, un devis et un bon de livraison.", "إنشاء CMR وعرض سعر ووصل تسليم."),
  },
  {
    id: "adr", icon: AlertTriangle,
    label: triText("ADR", "ADR", "ADR"),
    description: triText("Dangerous-goods classes, UN numbers and documents.", "Classes de marchandises dangereuses, numéros ONU et documents.", "فئات البضائع الخطرة وأرقام ONU والوثائق."),
  },
  {
    id: "definitions", icon: BookOpen,
    label: triText("Definitions", "Définitions", "التعريفات"),
    description: triText("The transport and logistics glossary, in three languages.", "Le glossaire transport et logistique, en trois langues.", "معجم النقل واللوجستيك بثلاث لغات."),
  },
  {
    id: "quiz", icon: GraduationCap,
    label: triText("Bac Pro quiz", "Quiz Bac Pro", "اختبار البكالوريا"),
    description: triText("Train on Incoterms, CMR, ADR, driving time and calculations.", "S'entraîner aux Incoterms, à la CMR, à l'ADR, aux temps de conduite et aux calculs.", "تدرّب على الإنكوترمز وCMR وADR وأوقات القيادة والحسابات."),
  },
  {
    id: "co2", icon: Leaf,
    label: triText("CO₂", "CO₂", "CO₂"),
    description: triText("Compare emissions by transport mode.", "Comparer les émissions selon le mode de transport.", "مقارنة الانبعاثات حسب وسيلة النقل."),
  },
  {
    id: "dispatch", icon: Truck,
    label: triText("Dispatch simulation", "Simulation dispatch", "محاكاة التنظيم"),
    description: triText("Organise drivers, vehicles and deliveries.", "Organiser chauffeurs, véhicules et livraisons.", "تنظيم السائقين والمركبات والتسليمات."),
  },
  {
    id: "jeu", icon: Forklift,
    label: triText("Truck loading game", "Jeu de chargement", "لعبة تحميل الشاحنة"),
    description: triText("Drag pallets into the 13.6 m trailer, fill % and LDM score.", "Glissez les palettes dans la remorque de 13,6 m, % de remplissage et ML.", "اسحب المنصات إلى مقطورة 13.6 م، نسبة الامتلاء والمتر الطولي."),
  },
  {
    id: "geography", icon: Globe,
    label: triText("Geo challenge", "Géo Challenge", "تحدي الجغرافيا"),
    description: triText("Test your knowledge of places and routes.", "Tester vos connaissances des lieux et des routes.", "اختبر معرفتك بالأماكن والطرق."),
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

      <div className="mx-auto max-w-6xl px-4 py-10">
        {active === null ? (
          <SectionHub<LogistiqueSection>
            sections={SECTIONS}
            onChoose={choose}
            heading={triText("Logistics subsections", "Sous-sections Logistique", "أقسام اللوجستيك الفرعية")}
            intro={triText("Tap a card to open only that tool or lesson.", "Touchez une carte pour ouvrir uniquement cet outil ou ce cours.", "اضغط بطاقة لفتح تلك الأداة أو الدرس فقط.")}
          />
        ) : (
          <>
            <SectionBar<LogistiqueSection>
              sections={SECTIONS}
              active={active}
              onChoose={choose}
              onBack={() => choose(null)}
              backLabel={triText("All Logistics subsections", "Toutes les sous-sections Logistique", "كل أقسام اللوجستيك الفرعية")}
              ariaLabel={triText("Logistics subsections", "Sous-sections Logistique", "أقسام اللوجستيك الفرعية")}
            />
            {active === "outils" && <LogisticsTools />}
            {active === "documents" && <Documents />}
            {active === "adr" && <LogisticsTools tool="adr" />}
            {active === "definitions" && <Glossary />}
            {active === "quiz" && <BacProQuiz />}
            {active === "co2" && <LogisticsTools tool="co2" />}
            {active === "dispatch" && <LogisticsTools tool="dispatch" />}
            {active === "geography" && <LogisticsTools tool="geography" />}
            {active === "jeu" && <LoadingGame />}
          </>
        )}
      </div>
    </div>
  );
}
