import { useMemo, useState } from "react";
import { AlertTriangle, Warehouse } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { fmtEur, fmtNum, type FmtLang } from "@/lib/format";
import { stockKpi, STOCK_KPI_EXAMPLE } from "@/lib/stockKpi";
import CopyReportButton from "@/components/CopyReportButton";

// KPI stock enchaînés (item 21) : un seul exemple chiffré alimente
// stock moyen -> rotation -> couverture -> taux de service -> capital.
export default function StockKpiCalc() {
  const { lang } = useApp();
  const L = (fr: string, en: string, ar: string) => (lang === "ar" ? ar : lang === "en" ? en : fr);
  const fl: FmtLang = lang === "ar" ? "ar" : lang === "en" ? "en" : "fr";
  const [v, setV] = useState({
    stockDebut: String(STOCK_KPI_EXAMPLE.stockDebut),
    entrees: String(STOCK_KPI_EXAMPLE.entrees),
    sorties: String(STOCK_KPI_EXAMPLE.sorties),
    jours: String(STOCK_KPI_EXAMPLE.jours),
    satisfaites: String(STOCK_KPI_EXAMPLE.demandesSatisfaites),
    totales: String(STOCK_KPI_EXAMPLE.demandesTotales),
    prix: String(STOCK_KPI_EXAMPLE.prixAchatEur),
  });
  const num = (s: string) => parseFloat(s.replace(",", ".")) || 0;
  const input = {
    stockDebut: num(v.stockDebut), entrees: num(v.entrees), sorties: num(v.sorties),
    jours: num(v.jours), demandesSatisfaites: num(v.satisfaites),
    demandesTotales: num(v.totales), prixAchatEur: num(v.prix),
  };
  const r = useMemo(() => stockKpi(input), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = (x: number | null, d = 0) => (x === null ? "—" : fmtNum(x, fl, d));

  const fields: { key: keyof typeof v; label: string; hint?: string }[] = [
    { key: "stockDebut", label: L("Stock de début (unités)", "Opening stock (units)", "المخزون في البداية (وحدة)") },
    { key: "entrees", label: L("Entrées sur la période", "Receipts in period", "الدخول خلال الفترة") },
    { key: "sorties", label: L("Sorties = ventes / consommation", "Issues = sales / consumption", "الخروج = المبيعات / الاستهلاك") },
    { key: "jours", label: L("Durée de la période (jours)", "Period length (days)", "مدة الفترة (يوم)") },
    { key: "satisfaites", label: L("Demandes satisfaites", "Demands fulfilled", "الطلبات الملباة") },
    { key: "totales", label: L("Demandes totales", "Total demands", "مجموع الطلبات") },
    { key: "prix", label: L("Prix d'achat unitaire (€)", "Unit purchase price (€)", "سعر شراء الوحدة (€)"), hint: L("Prix d'achat, pas prix de vente", "Purchase price, not selling price", "سعر الشراء لا سعر البيع") },
  ];

  const steps = [
    {
      title: L("Stock final", "Closing stock", "المخزون النهائي"),
      formula: `${n(input.stockDebut)} + ${n(input.entrees)} − ${n(input.sorties)}`,
      rule: L("début + entrées − sorties", "opening + receipts − issues", "البداية + الدخول − الخروج"),
      value: `${n(r.stockFinal)} ${L("unités", "units", "وحدة")}`,
    },
    {
      title: L("Stock moyen", "Average stock", "المخزون المتوسط"),
      formula: `(${n(input.stockDebut)} + ${n(r.stockFinal)}) ÷ 2`,
      rule: L("(stock début + stock fin) ÷ 2", "(opening + closing) ÷ 2", "(مخزون البداية + مخزون النهاية) ÷ 2"),
      value: `${n(r.stockMoyen)} ${L("unités", "units", "وحدة")}`,
    },
    {
      title: L("Taux de rotation", "Stock turnover", "معدل دوران المخزون"),
      formula: `${n(input.sorties)} ÷ ${n(r.stockMoyen)}`,
      rule: L("sorties ÷ stock moyen (sur la période)", "issues ÷ average stock (per period)", "الخروج ÷ المخزون المتوسط (خلال الفترة)"),
      value: r.rotation === null ? "—" : `${n(r.rotation, 2)} ×`,
    },
    {
      title: L("Couverture de stock", "Stock cover", "تغطية المخزون"),
      formula: `${n(input.jours)} ÷ ${n(r.rotation, 2)}`,
      rule: L("jours de la période ÷ rotation", "period days ÷ turnover", "أيام الفترة ÷ الدوران"),
      value: r.couvertureJours === null ? "—" : `${n(r.couvertureJours, 1)} ${L("jours", "days", "يوم")}`,
    },
    {
      title: L("Taux de service", "Service level", "مستوى الخدمة"),
      formula: `${n(input.demandesSatisfaites)} ÷ ${n(input.demandesTotales)} × 100`,
      rule: L("demandes satisfaites ÷ demandes totales", "fulfilled ÷ total demands", "الطلبات الملباة ÷ مجموع الطلبات"),
      value: r.tauxServicePct === null ? "—" : `${n(r.tauxServicePct, 1)} %`,
    },
    {
      title: L("Capital immobilisé", "Capital tied up", "رأس المال المجمّد"),
      formula: `${n(r.stockMoyen)} × ${fmtEur(input.prixAchatEur, fl)}`,
      rule: L("stock moyen × prix d'achat", "average stock × purchase price", "المخزون المتوسط × سعر الشراء"),
      value: fmtEur(r.capitalImmobiliseEur, fl, 0),
    },
  ];

  const report = [
    `KPI stock — Lazard Transport`,
    `${L("Période", "Period", "الفترة")} : ${n(input.jours)} ${L("jours", "days", "يوم")} · ${L("début", "opening", "البداية")} ${n(input.stockDebut)} · ${L("entrées", "receipts", "الدخول")} ${n(input.entrees)} · ${L("sorties", "issues", "الخروج")} ${n(input.sorties)}`,
    ...steps.map(s => `${s.title} : ${s.value}  (${s.rule} = ${s.formula})`),
    L("Rotation et taux de service se lisent ensemble : tourner vite en servant mal les clients n'est pas une performance.",
      "Turnover and service level must be read together: turning fast while serving customers badly is not performance.",
      "يُقرأ الدوران ومستوى الخدمة معًا: الدوران السريع مع خدمة سيئة للزبائن ليس أداءً."),
  ].join("\n");

  const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/40 dark:border-slate-600 dark:bg-slate-700 dark:text-white";

  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 text-sm text-slate-600 dark:text-[#cbd5e1]">
        <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-[#f39c12]" />
        {L("Un seul exemple chiffré, enchaîné : chaque résultat sert au calcul suivant. Modifie un nombre, tout se recalcule.",
           "One worked example, chained: each result feeds the next calculation. Change a number and everything recalculates.",
           "مثال رقمي واحد متسلسل: كل نتيجة تخدم الحساب التالي. غيّر رقمًا فيُعاد حساب الكل.")}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {fields.map(f => (
          <div key={f.key}>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400" htmlFor={`stock-${f.key}`}>{f.label}</label>
            <input id={`stock-${f.key}`} type="number" min={0} step="any" value={v[f.key]}
              onChange={e => setV(s => ({ ...s, [f.key]: e.target.value }))} className={inputCls} />
            {f.hint && <p className="mt-1 text-[11px] text-slate-400">{f.hint}</p>}
          </div>
        ))}
      </div>

      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-xl border border-[#e2e8f0] bg-[#e6f0ff]/60 p-4 dark:border-[#334155] dark:bg-[#162c66]/40">
            <p className="text-xs font-bold uppercase tracking-wide text-[#162c66] dark:text-[#f4c06a]">{i + 1}. {s.title}</p>
            <p className="mt-1 text-2xl font-black text-[#1e3a8a] dark:text-[#e6f0ff]">{s.value}</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#cbd5e1]">{s.rule}</p>
            <p className="text-xs font-semibold text-slate-500 dark:text-[#94a3b8]">= {s.formula}</p>
          </li>
        ))}
      </ol>

      <div className="rounded-xl bg-[#f39c12]/10 p-4 ring-1 ring-[#f39c12]/40 dark:bg-[#431407]/50">
        <p className="flex items-start gap-2 text-sm font-semibold text-[#9a6206] dark:text-[#fdba74]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {L("Rotation et taux de service se lisent ensemble : une rotation élevée avec un taux de service faible veut souvent dire des ruptures, pas une bonne gestion. À l'inverse, un service parfait avec une couverture de 6 mois immobilise trop de capital.",
             "Turnover and service level must be read together: high turnover with a low service level often means stock-outs, not good management. Conversely, perfect service with 6 months of cover ties up too much capital.",
             "يُقرأ الدوران ومستوى الخدمة معًا: دوران مرتفع مع خدمة منخفضة يعني غالبًا نفاد المخزون لا حسن التسيير. وبالمقابل خدمة كاملة مع تغطية 6 أشهر تجمّد رأس مال أكثر من اللازم.")}
        </p>
        {r.warnings.includes("stock-final-negatif") && (
          <p className="mt-2 text-sm font-bold text-[#9a3412] dark:text-[#fdba74]">✕ {L("Stock final négatif : les sorties dépassent début + entrées, vérifie tes chiffres.", "Negative closing stock: issues exceed opening + receipts, check your figures.", "المخزون النهائي سالب: الخروج يتجاوز البداية + الدخول، تحقق من أرقامك.")}</p>
        )}
        {r.warnings.includes("demandes-incoherentes") && (
          <p className="mt-2 text-sm font-bold text-[#9a3412] dark:text-[#fdba74]">✕ {L("Demandes satisfaites supérieures aux demandes totales : impossible, vérifie.", "Fulfilled demands exceed total demands: impossible, please check.", "الطلبات الملباة أكبر من مجموع الطلبات: مستحيل، تحقق.")}</p>
        )}
        {r.warnings.includes("rotation-haute-service-bas") && (
          <p className="mt-2 text-sm font-bold text-[#9a3412] dark:text-[#fdba74]">✕ {L("Ici : rotation rapide mais service faible — risque de ruptures.", "Here: fast turnover but low service — stock-out risk.", "هنا: دوران سريع لكن خدمة منخفضة — خطر نفاد المخزون.")}</p>
        )}
        {r.warnings.includes("couverture-longue") && (
          <p className="mt-2 text-sm font-bold text-[#9a3412] dark:text-[#fdba74]">✕ {L("Couverture supérieure à 90 jours : beaucoup de capital dort dans l'entrepôt.", "Cover over 90 days: a lot of capital is sleeping in the warehouse.", "التغطية أكثر من 90 يومًا: رأس مال كثير نائم في المستودع.")}</p>
        )}
      </div>

      <CopyReportButton report={report}
        label={L("Copier le rapport", "Copy report", "نسخ التقرير")}
        copiedLabel={L("Rapport copié ✓", "Report copied ✓", "تم نسخ التقرير ✓")} />
    </div>
  );
}
