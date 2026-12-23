import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, FileText, Search, Wrench, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { searchSite, type SearchGroup } from "@/lib/siteSearch";

// Unified site search (Ctrl+K / header button / 404 page). Lazy-loaded
// from the Navbar so the glossary + blog index stays out of the
// homepage bundle until the visitor actually searches.
export default function SiteSearch({ onClose }: { onClose: () => void }) {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => (lang === "ar" ? ar : lang === "en" ? en : fr);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchSite(query), [query]);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setActive(0); }, [query]);

  const go = (href: string) => {
    onClose();
    // Full navigation: section deep-links (?section=…#…) must switch
    // subsections even when already on that page.
    window.location.assign(href);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => Math.min(a + 1, Math.max(0, results.flat.length - 1))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && results.flat[active]) { e.preventDefault(); go(results.flat[active].href); }
  };

  const groups: { id: SearchGroup; label: string; icon: React.ReactNode }[] = [
    { id: "outils", label: L("Tools & sections", "Outils et sections", "الأدوات والأقسام"), icon: <Wrench className="h-4 w-4" /> },
    { id: "glossaire", label: L("Glossary", "Glossaire", "المعجم"), icon: <BookOpen className="h-4 w-4" /> },
    { id: "blog", label: L("Blog articles", "Articles du blog", "مقالات المدونة"), icon: <FileText className="h-4 w-4" /> },
  ];
  let flatIndex = -1;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-[#0f172a]/50 p-4 pt-[10vh]" role="dialog" aria-modal="true"
      aria-label={L("Site search", "Recherche sur le site", "البحث في الموقع")} onClick={onClose}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-[#ffffff] shadow-2xl ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-[#e2e8f0] px-4 dark:border-[#334155]">
          <Search className="h-5 w-5 shrink-0 text-[#1e3a8a] dark:text-[#f4c06a]" />
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={onKey}
            type="search" aria-label={L("Search", "Rechercher", "بحث")}
            placeholder={L("Search a tool, a term, an article… (PTAC, CNR, Suez)", "Rechercher un outil, un terme, un article… (PTAC, CNR, Suez)", "ابحث عن أداة أو مصطلح أو مقال…")}
            className="w-full bg-transparent py-4 text-base text-[#0f172a] outline-none placeholder:text-[#64748b] dark:text-[#f8fafc]" />
          <button type="button" onClick={onClose} aria-label={L("Close", "Fermer", "إغلاق")}
            className="shrink-0 rounded-full p-1.5 text-[#64748b] hover:bg-[#e6f0ff] dark:hover:bg-[#334155]">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <p className="px-3 py-4 text-sm text-[#64748b] dark:text-[#cbd5e1]">
              {L("Type at least 2 letters — tools, glossary terms and blog articles in one search.",
                 "Tapez au moins 2 lettres — outils, termes du glossaire et articles du blog en une seule recherche.",
                 "اكتب حرفين على الأقل — الأدوات ومصطلحات المعجم ومقالات المدونة في بحث واحد.")}
            </p>
          ) : results.flat.length === 0 ? (
            <p className="px-3 py-4 text-sm text-[#64748b] dark:text-[#cbd5e1]">
              {L("Nothing found. Try “palette”, “CMR” or “repos”.", "Rien trouvé. Essayez « palette », « CMR » ou « repos ».", "لا نتائج. جرّب «منصة» أو «CMR».")}
            </p>
          ) : groups.map(group => results[group.id].length > 0 && (
            <div key={group.id} className="mb-1">
              <p className="flex items-center gap-1.5 px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[#162c66] dark:text-[#f4c06a]">
                {group.icon}{group.label}
              </p>
              {results[group.id].map(entry => {
                flatIndex += 1;
                const idx = flatIndex;
                return (
                  <button key={entry.id} type="button" onClick={() => go(entry.href)}
                    onMouseEnter={() => setActive(idx)}
                    className={`block w-full rounded-xl px-3 py-2.5 text-start ${idx === active ? "bg-[#e6f0ff] dark:bg-[#334155]" : ""}`}>
                    <span className="block text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">{entry.title[lang]}</span>
                    <span className="mt-0.5 line-clamp-1 block text-xs text-[#64748b] dark:text-[#cbd5e1]">{entry.subtitle[lang]}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="border-t border-[#e2e8f0] px-4 py-2 text-[11px] text-[#64748b] dark:border-[#334155] dark:text-[#94a3b8]">
          ↑ ↓ · Enter · Esc · Ctrl+K
        </p>
      </div>
    </div>
  );
}
