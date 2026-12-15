import { Factory, Flag, Home, ShieldCheck, Ship, Stamp, Truck, PackageOpen, FileCheck2 } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import { INCO_CHAIN, INCO_ORDER, type Who } from "@/lib/visuals";

/*
 * Visual Incoterms chain: factory → buyer. Each stage is coloured by who
 * pays/organises it (seller = teal, buyer = sand, not imposed = beige),
 * and a flag marks where risk transfers from seller to buyer.
 */

const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

export default function IncotermsChain({ selected, onSelect }: {
  selected: string;
  onSelect: (code: string) => void;
}) {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, en, fr, ar);
  const chain = INCO_CHAIN[selected] ?? INCO_CHAIN.FCA;

  const stages = [
    { icon: PackageOpen, label: L("Loading / handover", "Chargement / remise", "التحميل / التسليم") },
    { icon: Stamp, label: L("Export customs", "Douane export", "جمارك التصدير") },
    { icon: Ship, label: L("Main transport", "Transport principal", "النقل الرئيسي") },
    { icon: ShieldCheck, label: L("Insurance", "Assurance", "التأمين") },
    { icon: FileCheck2, label: L("Import customs + duties", "Douane import + droits", "جمارك الاستيراد + الرسوم") },
    { icon: Truck, label: L("Unloading", "Déchargement", "التفريغ") },
  ];
  const whoStyle = (w: Who) =>
    w === "S" ? "bg-[#1e3a8a] text-white"
    : w === "B" ? "bg-[#f4c06a] text-[#0f172a]"
    : "bg-[#e2e8f0] text-[#4b5563] dark:bg-[#334155] dark:text-[#cbd5e1]";
  const whoLabel = (w: Who) =>
    w === "S" ? L("Seller pays", "Vendeur paie", "البائع يدفع")
    : w === "B" ? L("Buyer pays", "Acheteur paie", "المشتري يدفع")
    : L("Not imposed", "Non imposée", "غير مفروضة");

  return (
    <section className="mt-8 rounded-3xl bg-[#ffffff] p-5 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] sm:p-6"
      aria-label={L("Incoterms visual chain", "Chaîne visuelle des Incoterms", "السلسلة البصرية للإنكوترمز")}>
      <h2 className="text-2xl font-bold">{L("The chain, from factory to buyer", "La chaîne, de l'usine à l'acheteur", "السلسلة، من المصنع إلى المشتري")}</h2>
      <p className="mt-2 text-sm text-[#4b5563] dark:text-[#cbd5e1]">
        {L("Pick a rule: each stage shows who pays, and the flag shows where risk passes from seller to buyer. Notice the C-rules (CPT, CIP, CFR, CIF): the seller pays transport far, but risk already passes at departure.",
           "Choisissez une règle : chaque étape montre qui paie, et le drapeau montre où le risque passe du vendeur à l'acheteur. Remarquez les règles C (CPT, CIP, CFR, CIF) : le vendeur paie le transport loin, mais le risque passe dès le départ.",
           "اختر قاعدة: تُظهر كل مرحلة من يدفع، ويُظهر العلم أين تنتقل المخاطرة من البائع إلى المشتري. لاحظ قواعد C (CPT وCIP وCFR وCIF): البائع يدفع النقل بعيدًا، لكن المخاطرة تنتقل منذ الانطلاق.")}
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Incoterms">
        {INCO_ORDER.map(code => (
          <button key={code} role="tab" aria-selected={selected === code} onClick={() => onSelect(code)}
            className={`rounded-full px-3.5 py-2 text-sm font-black transition ${selected === code
              ? "bg-[#162c66] text-white"
              : "bg-[#e6f0ff] text-[#0f172a] hover:ring-1 hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc]"}`}>
            {code}
          </button>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto pb-2">
        <div className="flex min-w-[760px] items-stretch" dir="ltr">
          <div className="flex w-20 shrink-0 flex-col items-center justify-center gap-1 text-center">
            <Factory className="h-9 w-9 text-[#162c66] dark:text-[#f4c06a]" />
            <span className="text-xs font-black">{L("Factory / seller", "Usine / vendeur", "المصنع / البائع")}</span>
          </div>
          {stages.map((stage, i) => {
            const Icon = stage.icon;
            const riskHere = chain.riskAfter === i;
            return (
              <div key={stage.label} className="relative flex flex-1 items-stretch">
                {/* risk-transfer boundary before this stage */}
                <div className={`relative w-0 shrink-0 ${riskHere ? "" : "opacity-0"}`} aria-hidden={!riskHere}>
                  <div className="absolute -left-px top-0 h-full border-l-4 border-dashed border-[#f39c12]" />
                  <div className="absolute -left-9 -top-1 z-10 flex w-[72px] flex-col items-center text-center">
                    <Flag className="h-5 w-5 text-[#9a6206]" />
                    <span className="rounded bg-[#9a6206] px-1.5 py-0.5 text-[10px] font-black leading-tight text-white">
                      {L("Risk passes here", "Le risque passe ici", "المخاطرة تنتقل هنا")}
                    </span>
                  </div>
                </div>
                <div className={`mx-1 mt-10 flex flex-1 flex-col items-center rounded-2xl p-3 text-center ring-1 ring-[#e2e8f0] dark:ring-[#334155] ${whoStyle(chain.stages[i])}`}>
                  <Icon className="h-6 w-6" />
                  <p className="mt-2 min-h-10 text-[13px] font-bold leading-tight">{stage.label}</p>
                  <span className="mt-1 rounded-full bg-black/15 px-2.5 py-1 text-[11px] font-black">{whoLabel(chain.stages[i])}</span>
                </div>
                {i < stages.length - 1 && (
                  <span className="mt-10 flex items-center text-xl font-black text-[#64748b]" aria-hidden>›</span>
                )}
              </div>
            );
          })}
          {/* risk boundary after the last stage (DPU) */}
          <div className="relative flex items-stretch">
            {chain.riskAfter === 6 && (
              <div className="relative w-0 shrink-0" aria-hidden>
                <div className="absolute -left-px top-0 h-full border-l-4 border-dashed border-[#f39c12]" />
                <div className="absolute -left-9 -top-1 z-10 flex w-[72px] flex-col items-center text-center">
                  <Flag className="h-5 w-5 text-[#9a6206]" />
                  <span className="rounded bg-[#9a6206] px-1.5 py-0.5 text-[10px] font-black leading-tight text-white">
                    {L("Risk passes here", "Le risque passe ici", "المخاطرة تنتقل هنا")}
                  </span>
                </div>
              </div>
            )}
            <div className="mt-10 flex w-20 shrink-0 flex-col items-center justify-center gap-1 text-center">
              <Home className="h-9 w-9 text-[#9a6206] dark:text-[#f4c06a]" />
              <span className="text-xs font-black">{L("Buyer", "Acheteur", "المشتري")}</span>
            </div>
          </div>
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-[#4b5563] dark:text-[#cbd5e1]">
        <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#1e3a8a]" />{L("Seller pays / organises", "Le vendeur paie / organise", "البائع يدفع / ينظّم")}</li>
        <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#f4c06a]" />{L("Buyer pays / organises", "L'acheteur paie / organise", "المشتري يدفع / ينظّم")}</li>
        <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#e2e8f0]" />{L("Not imposed by the rule", "Non imposée par la règle", "غير مفروضة بالقاعدة")}</li>
        <li className="flex items-center gap-1.5"><Flag className="h-3.5 w-3.5 text-[#9a6206]" />{L("Risk transfer point", "Point de transfert de risque", "نقطة انتقال المخاطرة")}</li>
      </ul>
    </section>
  );
}
