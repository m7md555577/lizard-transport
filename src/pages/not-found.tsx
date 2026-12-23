import { useApp } from "@/context/AppContext";
import { AlertCircle, Home, Search } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  const { lang } = useApp();

  const txt = {
    en: {
      title: "404 — Page Not Found",
      desc: "The page you are looking for does not exist or has been moved.",
      btn: "Return to Home", search: "Search the site",
    },
    fr: {
      title: "404 — Page introuvable",
      desc: "La page que vous recherchez n'existe pas ou a été déplacée.",
      btn: "Retour à l'accueil", search: "Rechercher sur le site",
    },
    ar: {
      title: "404 — الصفحة غير موجودة",
      desc: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.",
      btn: "العودة إلى الرئيسية", search: "البحث في الموقع",
    },
  };

  const tx = txt[lang] ?? txt.en;

  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="flex items-center justify-center w-16 h-16 bg-amber-50 dark:bg-amber-900/20 rounded-2xl mx-auto mb-6">
          <AlertCircle className="w-8 h-8 text-amber-500" />
        </div>
        <h1 className="text-2xl font-bold text-[#1e3a8a] dark:text-blue-300 mb-3">{tx.title}</h1>
        <p className="text-slate-500 dark:text-slate-400 mb-8">{tx.desc}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("lazard:open-search"))}
          className="inline-flex items-center gap-2 rounded-xl bg-[#f39c12] px-6 py-3 font-semibold text-[#0f172a] transition hover:bg-[#e08e0b]">
          <Search className="w-4 h-4" /> {tx.search}
        </button>
        <Link href="/"
          className="inline-flex items-center gap-2 bg-[#1e3a8a] dark:bg-blue-700 text-white font-semibold px-6 py-3 rounded-xl hover:bg-[#243d5e] dark:hover:bg-blue-600 transition">
          <Home className="w-4 h-4" /> {tx.btn}
        </Link>
        </div>
      </div>
    </div>
  );
}
