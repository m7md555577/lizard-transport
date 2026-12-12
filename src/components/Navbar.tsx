import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X, Sun, Moon } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";

const LANG_LABELS: Record<Lang, string> = { en: "EN", fr: "FR", ar: "ع" };
const LANG_NAMES: Record<Lang, string> = { en: "English", fr: "Français", ar: "العربية" };

export default function Navbar() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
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
        ? "bg-[#2456a6] text-white dark:bg-[#2f6fb4]"
        : "text-[#201a17] dark:text-[#f7ecd2] hover:bg-[#f3e3bd] dark:hover:bg-[#3a312b]"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-[#e3d2ae] bg-[#fbf4df]/95 backdrop-blur dark:border-[#4a3f36] dark:bg-[#211d1a]/95">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Lazard Transport">
          <img src="/logo.png" alt="Logo Lazard Transport" className="h-12 w-12 rounded-full object-contain" />
          <span className="hidden leading-tight sm:block">
            <span className="font-display block text-lg font-bold text-[#2456a6] dark:text-[#f7ecd2]">
              {lang === "ar" ? "لازار للنقل" : "Lazard Transport"}
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[#163a6b]">
              {lang === "ar" ? "ثانوية سيمون لازار" : "Lycée Simon Lazard"}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigation principale">
          {links.map(link => (
            <Link key={link.href} href={link.href} className={linkClass(link.active)}>{link.label}</Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <div className="flex overflow-hidden rounded-full border border-[#e3d2ae] dark:border-[#4a3f36]">
            {(["fr", "en", "ar"] as Lang[]).map(l => (
              <button key={l} onClick={() => setLang(l)} title={LANG_NAMES[l]}
                className={`px-3 py-2 text-xs font-bold ${lang === l ? "bg-[#201a17] text-[#fbf4df] dark:bg-[#f3e3bd] dark:text-[#201a17]" : "text-[#75685d] dark:text-[#d8c9ae]"}`}>
                {LANG_LABELS[l]}
              </button>
            ))}
          </div>
          <button onClick={toggleTheme} aria-label={L("Toggle theme", "Changer le thème", "تغيير المظهر")}
            className="rounded-full border border-[#e3d2ae] p-2.5 text-[#2456a6] dark:border-[#4a3f36] dark:text-[#f3e3bd]">
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>

        <button className="p-2 text-[#201a17] dark:text-[#f7ecd2] lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#e3d2ae] px-4 pb-5 pt-3 dark:border-[#4a3f36] lg:hidden">
          <nav className="grid gap-1" aria-label="Navigation mobile">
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
                className={`flex-1 rounded-full py-2.5 text-sm font-bold ${lang === l ? "bg-[#2456a6] text-white" : "bg-[#f3e3bd] text-[#201a17] dark:bg-[#3a312b] dark:text-[#f7ecd2]"}`}>
                {LANG_NAMES[l]}
              </button>
            ))}
            <button onClick={toggleTheme} aria-label={L("Toggle theme", "Changer le thème", "تغيير المظهر")}
              className="rounded-full border border-[#e3d2ae] px-4 dark:border-[#4a3f36]">
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
