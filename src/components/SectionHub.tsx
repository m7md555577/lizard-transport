import type { ComponentType } from "react";
import { ArrowLeft, ArrowRight, LayoutGrid } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";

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
      <h2 className="flex items-center gap-2 text-2xl font-bold text-[#1f4d4a] dark:text-[#f0e7d3]">
        <LayoutGrid className="h-6 w-6" />
        {pickTri(lang, heading)}
      </h2>
      <p className="mt-2 max-w-3xl text-[#6b5f52] dark:text-[#d6c9b4]">{pickTri(lang, intro)}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onChoose(section.id)}
              className={`group flex min-h-44 flex-col items-start rounded-3xl p-5 text-start ring-1 transition hover:-transtone-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2e6f6a]/40 ${
                section.featured
                  ? "bg-[#1f4d4a] text-white ring-[#1f4d4a] dark:bg-[#12315e]"
                  : "bg-[#fffdf7] text-[#26211c] ring-[#ddd0b8] hover:ring-[#2e6f6a] dark:bg-[#292420] dark:text-[#f5efe3] dark:ring-[#4a4038]"
              }`}
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${section.featured ? "bg-white/15 text-[#f0e7d3]" : "bg-[#2e6f6a]/10 text-[#1f4d4a] dark:bg-[#2e6f6a]/25 dark:text-[#f0e7d3]"}`}>
                <Icon className="h-6 w-6" />
              </span>
              <span className="mt-4 text-lg font-black leading-snug">{pickTri(lang, section.label)}</span>
              <span className={`mt-1.5 text-sm leading-relaxed ${section.featured ? "text-[#dde8dd]" : "text-[#6b5f52] dark:text-[#d6c9b4]"}`}>
                {pickTri(lang, section.description)}
              </span>
              <span className={`mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold ${section.featured ? "text-[#f0e7d3]" : "text-[#2e6f6a] dark:text-[#e0a37e]"}`}>
                {open}
                <ArrowRight className="h-4 w-4 transition group-hover:transtone-x-0.5 rtl:rotate-180" />
              </span>
            </button>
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
        className="inline-flex w-fit items-center gap-2 rounded-full bg-[#1f4d4a] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#2e6f6a] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2e6f6a]/40"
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
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2e6f6a]/40 ${
                selected
                  ? "bg-[#2e6f6a] text-white dark:bg-[#3a857c]"
                  : "bg-[#fffdf7] text-[#26211c] ring-1 ring-[#ddd0b8] hover:ring-[#2e6f6a] dark:bg-[#221e1a] dark:text-[#f5efe3] dark:ring-[#4a4038]"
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
