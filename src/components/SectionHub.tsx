import type { ComponentType } from "react";
import { ArrowLeft, ArrowRight, LayoutGrid } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import { Reveal } from "@/components/Alive";

export type TriText = { en: string; fr: string; ar: string };
export const triText = (en: string, fr: string, ar: string): TriText => ({ en, fr, ar });
export const pickTri = (lang: Lang, t: TriText) => (lang === "ar" ? t.ar : lang === "en" ? t.en : t.fr);

export interface HubSection<Id extends string> {
  id: Id;
  label: TriText;
  description: TriText;
  icon: ComponentType<{ className?: string }>;
  featured?: boolean;
}

interface SectionHubProps<Id extends string> {
  sections: HubSection<Id>[];
  onChoose: (id: Id) => void;
  heading: TriText;
  intro: TriText;
}

/** Clickable subsection cards: the landing view of Transport / Logistique. */
export function SectionHub<Id extends string>({ sections, onChoose, heading, intro }: SectionHubProps<Id>) {
  const { lang } = useApp();
  const open = pickTri(lang, triText("Open", "Ouvrir", "افتح"));
  return (
    <div>
      <h2 className="flex items-center gap-2 text-2xl font-bold text-[#162c66] dark:text-[#e6f0ff]">
        <LayoutGrid className="h-6 w-6" />
        {pickTri(lang, heading)}
      </h2>
      <p className="mt-2 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">{pickTri(lang, intro)}</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section, i) => {
          const Icon = section.icon;
          return (
            <Reveal key={section.id} delay={(i % 3) * 110} className="h-full">
            <button
              type="button"
              onClick={() => onChoose(section.id)}
              className={`alive-card group relative flex h-full min-h-44 w-full flex-col items-start overflow-hidden rounded-[1.4rem] p-5 text-start shadow-sm ring-1 transition duration-300 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1e3a8a]/40 ${
                section.featured
                  ? "bg-[#162c66] text-white ring-[#162c66] dark:bg-[#12315e]"
                  : "bg-[#ffffff] text-[#0f172a] ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:text-[#f8fafc] dark:ring-[#334155]"
              }`}
            >
              <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${section.featured ? "bg-[#f4c06a]" : "bg-gradient-to-r from-[#1e3a8a] via-[#2f54b8] to-[#f39c12]"}`} />
              <span className={`alive-icon flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${section.featured ? "bg-white/15 text-[#e6f0ff] ring-white/20" : "bg-[#1e3a8a]/10 text-[#162c66] ring-[#1e3a8a]/15 dark:bg-[#1e3a8a]/25 dark:text-[#e6f0ff] dark:ring-white/10"}`}>
                <Icon className="h-6 w-6" />
              </span>
              <span className="mt-4 text-lg font-black leading-snug">{pickTri(lang, section.label)}</span>
              <span className={`mt-1.5 text-sm leading-relaxed ${section.featured ? "text-[#dbeafe]" : "text-[#4b5563] dark:text-[#cbd5e1]"}`}>
                {pickTri(lang, section.description)}
              </span>
              <span className={`mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold ${section.featured ? "text-[#e6f0ff]" : "text-[#1e3a8a] dark:text-[#f4c06a]"}`}>
                {open}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:rotate-180" />
              </span>
            </button>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}

interface SectionBarProps<Id extends string> {
  sections: HubSection<Id>[];
  active: Id;
  onChoose: (id: Id) => void;
  onBack: () => void;
  backLabel: TriText;
  ariaLabel: TriText;
}

/** Back-to-hub control plus compact subsection switcher shown inside a subsection. */
export function SectionBar<Id extends string>({ sections, active, onChoose, onBack, backLabel, ariaLabel }: SectionBarProps<Id>) {
  const { lang } = useApp();
  return (
    <div className="mb-6 flex flex-col gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-2 rounded-full bg-[#162c66] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1e3a8a] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1e3a8a]/40"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {pickTri(lang, backLabel)}
      </button>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={pickTri(lang, ariaLabel)}>
        {sections.map((section) => {
          const Icon = section.icon;
          const selected = section.id === active;
          return (
            <button
              key={section.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChoose(section.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1e3a8a]/40 ${
                selected
                  ? "bg-[#1e3a8a] text-white dark:bg-[#2f54b8]"
                  : "bg-[#ffffff] text-[#0f172a] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc] dark:ring-[#334155]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {pickTri(lang, section.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
