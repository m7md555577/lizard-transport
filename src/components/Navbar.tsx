import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Menu, Search, X, Sun, Moon } from "lucide-react";
const SiteSearch = lazy(() => import("@/components/SiteSearch"));
import { useApp, type Lang } from "@/context/AppContext";

const LANG_LABELS: Record<Lang, string> = { en: "EN", fr: "FR", ar: "ع" };
const LANG_NAMES: Record<Lang, string> = { en: "English", fr: "Français", ar: "العربية" };

export default function Navbar() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // Ctrl+K anywhere, plus the 404 page button (custom event).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); }
    };
    const onOpen = () => setSearchOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("lazard:open-search", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("lazard:open-search", onOpen); };
  }, []);
  const { lang, setLang, theme, toggleTheme } = useApp();
  const L = (en: string, fr: string, ar: string) => lang === "ar" ? ar : lang === "en" ? en : fr;

  // Exactly four entries: Accueil | Transport | Logistique | Contact
  const links = [
    { href: "/", label: L("Home", "Accueil", "الرئيسية"), active: location === "/" },
    { href: "/transport", label: L("Transport", "Transport", "النقل"), active: ["/transport", "/calculator", "/distance", "/driver", "/tracking", "/calculer", "/incoterms"].includes(location) },
    { href: "/logistique", label: L("Logistics", "Logistique", "اللوجستيك"), active: ["/logistique", "/tools", "/documents", "/apprendre"].includes(location) },
    { href: "/contact", label: L("Contact", "Contact", "اتصل بنا"), active: location === "/contact" },
  ];

  const linkClass = (active: boolean) =>
    `px-4 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap ${
      active
        ? "bg-[#1e3a8a] text-white dark:bg-[#2f54b8]"
        : "text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#e6f0ff] dark:hover:bg-[#334155]"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-[#e2e8f0] bg-[#ffffff]/95 backdrop-blur dark:border-[#334155] dark:bg-[#0f1117]/95">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Lazard Transport">
          <img src="/logo.png" alt="Logo Lazard Transport" className="h-12 w-12 rounded-full object-contain" />
          <span className="leading-tight">
            <span className={`${lang === "ar" ? "font-sans" : "font-display"} block text-base font-bold text-[#1e3a8a] dark:text-[#f8fafc] sm:text-xl`}>
              {lang === "ar" ? "لازار للنقل" : "Lazard Transport"}
            </span>
            <span className={`block text-[9px] font-semibold text-[#4b5563] dark:text-[#a7b3c6] sm:text-[10px] ${lang === "ar" ? "font-sans normal-case tracking-normal" : "uppercase tracking-[0.14em]"}`}>
              {lang === "ar" ? "مشروع مدرسي · ثانوية سيمون لازار" : lang === "en" ? "School project · Lycée Simon Lazard" : "Projet scolaire · Lycée Simon Lazard"}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label={L("Main navigation", "Navigation principale", "التنقل الرئيسي")}>
          {links.map(link => (
            <Link key={link.href} href={link.href} className={linkClass(link.active)}>{link.label}</Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <button onClick={() => setSearchOpen(true)} aria-label={L("Search the site (Ctrl+K)", "Rechercher sur le site (Ctrl+K)", "البحث في الموقع")}
            className="flex items-center gap-2 rounded-full border border-[#e2e8f0] px-3.5 py-2 text-sm font-semibold text-[#64748b] transition hover:border-[#1e3a8a] hover:text-[#1e3a8a] dark:border-[#334155] dark:text-[#cbd5e1] dark:hover:text-[#f4c06a]">
            <Search className="h-4 w-4" />{L("Search", "Rechercher", "بحث")}
            <kbd className="rounded bg-[#e6f0ff] px-1.5 py-0.5 text-[10px] font-bold text-[#162c66] dark:bg-[#334155] dark:text-[#e6f0ff]">Ctrl K</kbd>
          </button>
          <div className="flex overflow-hidden rounded-full border border-[#e2e8f0] dark:border-[#334155]">
            {(["fr", "en", "ar"] as Lang[]).map(l => (
              <button key={l} onClick={() => setLang(l)} title={LANG_NAMES[l]}
                className={`px-3 py-2 text-xs font-bold ${lang === l ? "bg-[#0f172a] text-[#ffffff] dark:bg-[#e6f0ff] dark:text-[#0f172a]" : "text-[#64748b] dark:text-[#cbd5e1]"}`}>
                {LANG_LABELS[l]}
              </button>
            ))}
          </div>
          <button onClick={toggleTheme} aria-label={L("Toggle theme", "Changer le thème", "تغيير المظهر")}
            className="rounded-full border border-[#e2e8f0] p-2.5 text-[#1e3a8a] dark:border-[#334155] dark:text-[#e6f0ff]">
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex items-center lg:hidden">
          <button className="p-2 text-[#1e3a8a] dark:text-[#e6f0ff]" onClick={() => setSearchOpen(true)} aria-label={L("Search the site", "Rechercher sur le site", "البحث في الموقع")}>
            <Search className="h-6 w-6" />
          </button>
        <button className="p-2 text-[#0f172a] dark:text-[#f8fafc]" onClick={() => setOpen(!open)} aria-label={L("Menu", "Menu", "القائمة")}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[#e2e8f0] px-4 pb-5 pt-3 dark:border-[#334155] lg:hidden">
          <nav className="grid gap-1" aria-label={L("Mobile navigation", "Navigation mobile", "تنقل الهاتف")}>
            {links.map(link => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}
                className={`${linkClass(link.active)} block px-4 py-3 text-base`}>
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex gap-2">
            {(["fr", "en", "ar"] as Lang[]).map(l => (
              <button key={l} onClick={() => { setLang(l); setOpen(false); }}
                className={`flex-1 rounded-full py-2.5 text-sm font-bold ${lang === l ? "bg-[#1e3a8a] text-white" : "bg-[#e6f0ff] text-[#0f172a] dark:bg-[#334155] dark:text-[#f8fafc]"}`}>
                {LANG_NAMES[l]}
              </button>
            ))}
            <button onClick={toggleTheme} aria-label={L("Toggle theme", "Changer le thème", "تغيير المظهر")}
              className="rounded-full border border-[#e2e8f0] px-4 dark:border-[#334155]">
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}
      {searchOpen && (
        <Suspense fallback={null}>
          <SiteSearch onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
    </header>
  );
}
