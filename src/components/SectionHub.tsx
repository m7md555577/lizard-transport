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
      <h2 className="flex items-center gap-2 text-2xl font-bold text-[#163a6b] dark:text-[#f3e3bd]">
        <LayoutGrid className="h-6 w-6" />
        {pickTri(lang, heading)}
      </h2>
      <p className="mt-2 max-w-3xl text-[#5f5348] dark:text-[#d8c9ae]">{pickTri(lang, intro)}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onChoose(section.id)}
              className={`group flex min-h-44 flex-col items-start rounded-3xl p-5 text-start ring-1 transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2456a6]/40 ${
                section.featured
                  ? "bg-[#163a6b] text-white ring-[#163a6b] dark:bg-[#12315e]"
                  : "bg-[#fffaf0] text-[#201a17] ring-[#e3d2ae] hover:ring-[#2456a6] dark:bg-[#2b2521] dark:text-[#f7ecd2] dark:ring-[#4a3f36]"
              }`}
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${section.featured ? "bg-white/15 text-[#f3e3bd]" : "bg-[#2456a6]/10 text-[#163a6b] dark:bg-[#2456a6]/25 dark:text-[#f3e3bd]"}`}>
                <Icon className="h-6 w-6" />
              </span>
              <span className="mt-4 text-lg font-black leading-snug">{pickTri(lang, section.label)}</span>
              <span className={`mt-1.5 text-sm leading-relaxed ${section.featured ? "text-[#dbe7f7]" : "text-[#5f5348] dark:text-[#d8c9ae]"}`}>
                {pickTri(lang, section.description)}
              </span>
              <span className={`mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold ${section.featured ? "text-[#f3e3bd]" : "text-[#2456a6] dark:text-[#e8c97a]"}`}>
                {open}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:rotate-180" />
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
        className="inline-flex w-fit items-center gap-2 rounded-full bg-[#163a6b] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#2456a6] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2456a6]/40"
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
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2456a6]/40 ${
                selected
                  ? "bg-[#2456a6] text-white dark:bg-[#2f6fb4]"
                  : "bg-[#fffaf0] text-[#201a17] ring-1 ring-[#e3d2ae] hover:ring-[#2456a6] dark:bg-[#211d1a] dark:text-[#f7ecd2] dark:ring-[#4a3f36]"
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
