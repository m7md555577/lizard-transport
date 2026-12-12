import { useEffect, useState, type ComponentType } from "react";
import { BookOpen, Calculator, FileText, GraduationCap, Scale } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import LogisticsTools from "@/pages/LogisticsTools";
import Incoterms from "@/pages/Incoterms";
import Documents from "@/pages/Documents";
import AdrRef from "@/components/AdrRef";
import Glossary from "@/components/Glossary";
import BacProQuiz from "@/components/BacProQuiz";

/*
 * Logistique groups the former /tools, /incoterms and /documents pages plus a
 * definitions section: the shared Glossary component (src/components/Glossary.tsx)
 * followed by the ADR reference.
 */

type Tri = { en: string; fr: string; ar: string };
const tri = (en: string, fr: string, ar: string): Tri => ({ en, fr, ar });
const pick = (lang: Lang, t: Tri) => (lang === "ar" ? t.ar : lang === "en" ? t.en : t.fr);

function DefinitionsSection() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, tri(en, fr, ar));
  return (
    <div>
      <Glossary />
      <div className="mx-auto max-w-6xl px-4 pb-10">
        <div className="rounded-3xl bg-[#fffaf0] p-6 ring-1 ring-[#e3d2ae] dark:bg-[#2b2521] dark:ring-[#4a3f36]">
          <h2 className="mb-4 text-xl font-bold">
            {L("ADR — dangerous goods classes", "ADR — classes de marchandises dangereuses", "ADR — فئات البضائع الخطرة")}
          </h2>
          <AdrRef />
        </div>
      </div>
    </div>
  );
}

const SECTIONS: { id: string; label: Tri; icon: ComponentType<{ className?: string }>; component: ComponentType }[] = [
  { id: "outils", label: tri("Logistics tools", "Outils logistiques", "أدوات اللوجستيك"), icon: Calculator, component: LogisticsTools },
  { id: "incoterms", label: tri("Incoterms 2020", "Incoterms 2020", "إنكوترمز 2020"), icon: Scale, component: Incoterms },
  { id: "documents", label: tri("Documents", "Documents", "الوثائق"), icon: FileText, component: Documents },
  { id: "definitions", label: tri("Definitions & ADR", "Définitions et ADR", "التعريفات وADR"), icon: BookOpen, component: DefinitionsSection },
  { id: "quiz", label: tri("Bac Pro quiz", "Quiz Bac Pro", "اختبار البكالوريا"), icon: GraduationCap, component: BacProQuiz },
];

function initialSection(): string {
  const wanted = new URLSearchParams(window.location.search).get("section");
  // Accept the old ?tab= spelling too.
  const tab = new URLSearchParams(window.location.search).get("tab");
  const alias: Record<string, string> = { outils: "outils", tools: "outils", incoterms: "incoterms", documents: "documents", definitions: "definitions", adr: "definitions", apprendre: "definitions", quiz: "quiz" };
  const found = alias[wanted ?? ""] ?? alias[tab ?? ""];
  return SECTIONS.some(s => s.id === found) ? found : SECTIONS[0].id;
}

export default function Logistique() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, tri(en, fr, ar));
  const [active, setActive] = useState<string>(initialSection);

  useEffect(() => { setActive(initialSection()); }, []);

  const choose = (id: string) => {
    setActive(id);
    const url = new URL(window.location.href);
    url.searchParams.set("section", id);
    url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const Active = SECTIONS.find(s => s.id === active)?.component ?? SECTIONS[0].component;

  return (
    <div>
      <div className="border-b border-[#e3d2ae] bg-[#f3e3bd] dark:border-[#4a3f36] dark:bg-[#2b2521]">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-10">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#ff5964]">Lazard Transport</p>
          <h1 className="text-4xl font-bold text-[#201a17] dark:text-[#f7ecd2] md:text-5xl">
            {L("Logistics", "Logistique", "اللوجستيك")}
          </h1>
          <p className="mt-3 max-w-3xl text-lg text-[#5f5348] dark:text-[#d8c9ae]">
            {L("Pallet, volume, LDM and CO₂ tools, the 11 Incoterms 2020, transport documents, definitions, ADR and a Bac Pro quiz — everything around the trip itself.",
               "Outils palettes, volume, ML et CO₂, les 11 Incoterms 2020, les documents de transport, les définitions, l'ADR et un quiz Bac Pro — tout ce qui entoure le trajet lui-même.",
               "أدوات المنصات والحجم والمتر الطولي وCO₂، والإنكوترمز الـ11 (2020)، ووثائق النقل، والتعريفات وADR واختبار البكالوريا — كل ما يحيط بالرحلة نفسها.")}
          </p>
          <div className="mt-7 flex flex-wrap gap-2" role="tablist" aria-label={L("Logistics sections", "Sections Logistique", "أقسام اللوجستيك")}>
            {SECTIONS.map(s => {
              const Icon = s.icon;
              return (
                <button key={s.id} role="tab" aria-selected={active === s.id} onClick={() => choose(s.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition ${active === s.id
                    ? "bg-[#2456a6] text-white dark:bg-[#ff5964]"
                    : "bg-[#fffaf0] text-[#201a17] ring-1 ring-[#e3d2ae] hover:ring-[#2456a6] dark:bg-[#211d1a] dark:text-[#f7ecd2] dark:ring-[#4a3f36]"}`}>
                  <Icon className="h-4 w-4" />{pick(lang, s.label)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <Active />
    </div>
  );
}
