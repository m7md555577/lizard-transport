import { Link } from "wouter";
import { useApp } from "@/context/AppContext";
import { t } from "@/lib/translations";

export default function Footer() {
  const { lang } = useApp();
  const tx = t[lang];
  const nav = tx.nav;
  const ft = tx.footer;

  return (
    <footer className="bg-[#0f172a] dark:bg-[#0f1117] text-white mt-16 transition-colors duration-200">
      <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Logo Lazard Transport" className="h-10 w-10 object-contain rounded-full" />
          <div>
            <p className="font-bold text-white">{lang === "ar" ? "لازار للنقل" : "Lazard Transport"}</p>
            <p className="text-sm text-[#dbeafe]">{ft.desc}</p>
          </div>
        </div>
        <nav aria-label={ft.navTitle}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#dbeafe]">
            <li><Link href="/" className="hover:text-white transition">{nav.home}</Link></li>
            <li><Link href="/transport" className="hover:text-white transition">{lang === "ar" ? "النقل" : "Transport"}</Link></li>
            <li><Link href="/logistique" className="hover:text-white transition">{lang === "ar" ? "اللوجستيك" : lang === "en" ? "Logistics" : "Logistique"}</Link></li>
            <li><Link href="/contact" className="hover:text-white transition">{nav.contact}</Link></li>
            <li><Link href="/blog" className="hover:text-white transition">{lang === "ar" ? "المدونة" : "Blog"}</Link></li>
            <li><Link href="/outils/cout-de-revient-cnr" className="hover:text-white transition">{lang === "ar" ? "تكلفة CNR" : lang === "en" ? "CNR cost" : "Coût de revient CNR"}</Link></li>
            <li><Link href="/outils/poids-taxable" className="hover:text-white transition">{lang === "ar" ? "الوزن الخاضع" : lang === "en" ? "Chargeable weight" : "Poids taxable"}</Link></li>
            <li><Link href="/outils/incoterms" className="hover:text-white transition">Incoterms 2020</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10 px-4 pb-24 pt-4 text-center text-xs text-[#94a3b8] sm:pb-4">
        <p><bdi>© {new Date().getFullYear()}</bdi>{" "}{ft.copyright}</p>
        <p className="mt-1">
          {lang === "ar" ? "صور حقيقية من Wikimedia Commons وPicjumbo — " : lang === "en" ? "Real photographs from Wikimedia Commons and Picjumbo — " : "Photographies réelles de Wikimedia Commons et Picjumbo — "}
          <a className="underline underline-offset-2 hover:text-white" href="/photos/CREDITS.md">
            {lang === "ar" ? "المصادر والتراخيص" : lang === "en" ? "sources and licences" : "sources et licences"}
          </a>
        </p>
      </div>
    </footer>
  );
}
