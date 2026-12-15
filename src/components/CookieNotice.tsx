import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";

/*
 * Small first-visit privacy notice. Honest wording, checked against the
 * code: the site sets no tracking/advertising cookies. It only uses the
 * browser's local storage for language/theme preferences, saved trips and
 * game scores. Map tiles and route calculation call OpenStreetMap/OSRM
 * when those tools are used. The choice itself is remembered locally.
 */

const STORAGE_KEY = "lazard-transport-privacy-notice-choice";
const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

export default function CookieNotice() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, en, fr, ar);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const choose = (choice: "ok" | "closed") => {
    try { window.localStorage.setItem(STORAGE_KEY, choice); } catch { /* storage unavailable */ }
    setVisible(false);
  };

  if (!visible) return null;
  const year = new Date().getFullYear();

  return (
    <aside
      role="region"
      aria-label={L("Privacy notice", "Avis de confidentialité", "إشعار الخصوصية")}
      className="fixed bottom-3 start-3 z-[60] w-[calc(100vw-1.5rem)] max-w-sm rounded-3xl bg-[#ffffff] p-4 shadow-xl ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] sm:bottom-5 sm:start-5 sm:p-5"
    >
      <h2 className="flex items-center gap-2 font-bold text-[#0f172a] dark:text-[#f8fafc]">
        <Cookie className="h-5 w-5 text-[#9a6206] dark:text-[#f4c06a]" />
        {L("Cookies & privacy", "Cookies et confidentialité", "ملفات تعريف الارتباط والخصوصية")}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
        {L("This school site uses no tracking or advertising cookies. It only keeps, in your browser's local storage, your language and theme preferences, saved trips and game scores. Map and route tools call OpenStreetMap/OSRM when you use them.",
           "Ce site scolaire n'utilise aucun cookie de suivi ou de publicité. Il conserve seulement, dans le stockage local de votre navigateur, vos préférences de langue et de thème, vos trajets sauvegardés et vos scores de jeu. Les outils carte et itinéraire appellent OpenStreetMap/OSRM quand vous les utilisez.",
           "هذا الموقع المدرسي لا يستخدم ملفات تتبع أو إعلانات. يحتفظ فقط، في التخزين المحلي لمتصفحك، بتفضيلات اللغة والمظهر ورحلاتك المحفوظة ونتائج الألعاب. أدوات الخريطة والمسار تتصل بـ OpenStreetMap/OSRM عند استخدامها.")}
      </p>
      <p className="mt-2 text-xs text-[#64748b] dark:text-[#cbd5e1]">
        © {year} Lazard Transport — Lycée Simon Lazard ·{" "}
        {L("school project, all rights reserved.", "projet scolaire, tous droits réservés.", "مشروع مدرسي، جميع الحقوق محفوظة.")}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose("ok")}
          className="flex-1 rounded-full bg-[#162c66] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#101f4d]">
          {L("Got it", "J'ai compris", "فهمت")}
        </button>
        <button type="button" onClick={() => choose("closed")}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#e6f0ff] px-4 py-2.5 text-sm font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] transition hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc]">
          <X className="h-4 w-4" />{L("Close", "Fermer", "إغلاق")}
        </button>
      </div>
    </aside>
  );
}
