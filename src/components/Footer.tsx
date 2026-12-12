import { Link } from "wouter";
import { useApp } from "@/context/AppContext";
import { t } from "@/lib/translations";

export default function Footer() {
  const { lang } = useApp();
  const tx = t[lang];
  const nav = tx.nav;
  const ft = tx.footer;

  return (
    <footer className="bg-[#201a17] dark:bg-[#171310] text-white mt-16 transition-colors duration-200">
      <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Logo" className="h-10 w-10 object-contain rounded-full" />
            <div>
              <p className="font-bold text-white">Lazard Transport</p>
              <p className="text-xs text-[#ff5964]">{lang === "ar" ? "مشروع مدرسي · ثانوية سيمون لازار · 2025-2026" : lang === "en" ? "School project · Lycée Simon Lazard · 2025-2026" : "Projet scolaire · Lycée Simon Lazard · 2025-2026"}</p>
            </div>
          </div>
          <p className="text-sm text-[#e8dcc3] leading-relaxed">{ft.desc}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#ff5964] mb-4">{ft.navTitle}</p>
          <ul className="space-y-2 text-sm text-[#e8dcc3]">
            <li><Link href="/" className="hover:text-white transition">{nav.home}</Link></li>
            <li><Link href="/transport" className="hover:text-white transition">{lang === "ar" ? "النقل" : "Transport"}</Link></li>
            <li><Link href="/logistique" className="hover:text-white transition">{lang === "ar" ? "اللوجستيك" : lang === "en" ? "Logistics" : "Logistique"}</Link></li>
            <li><Link href="/contact" className="hover:text-white transition">{nav.contact}</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#ff5964] mb-4">{ft.infoTitle}</p>
          <ul className="space-y-2 text-sm text-[#e8dcc3]">
            {ft.info.map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-[#b9a98f]">
        <p>{ft.copyright}</p>
        <p className="mt-1">
          {lang === "ar" ? "صور حقيقية من Wikimedia Commons — " : lang === "en" ? "Real photographs from Wikimedia Commons — " : "Photographies réelles de Wikimedia Commons — "}
          <a className="underline underline-offset-2 hover:text-white" href="/photos/CREDITS.md">
            {lang === "ar" ? "المصادر والتراخيص" : lang === "en" ? "sources and licences" : "sources et licences"}
          </a>
        </p>
      </div>
    </footer>
  );
}
