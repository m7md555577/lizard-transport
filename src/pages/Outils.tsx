import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowRight, Calculator, Scale } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { fmtNum } from "@/lib/format";
import { cnrBreakdown, CNR_DEFAULTS } from "@/lib/cnr";
import { poidsTaxable } from "@/lib/poidsTaxable";
import NotFound from "@/pages/not-found";

// Indexable tool landing pages (Phase 5, item 28): one real route per
// searched tool, with the explanation, the formula, a worked example
// and the actual tool embedded (no duplicated heavy logic).
const RentabiliteModule = lazy(() => import("@/pages/Pro").then(m => ({ default: m.RentabiliteModule })));
const Incoterms = lazy(() => import("@/pages/Incoterms"));

export const OUTIL_SLUGS = ["cout-de-revient-cnr", "poids-taxable", "incoterms"] as const;

export default function Outils() {
  const { slug } = useParams<{ slug: string }>();
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => (lang === "ar" ? ar : lang === "en" ? en : fr);
  const nf = (v: number, d = 2) => fmtNum(v, lang === "fr" ? "fr" : "en", d);
  const money = (v: number) => v.toLocaleString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", { style: "currency", currency: "EUR" });

  const head = (title: string, intro: string) => (
    <div className="border-b border-[#e2e8f0] bg-[#e6f0ff] dark:border-[#334155] dark:bg-[#1e293b]">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-10">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">Lazard Transport</p>
        <h1 className="text-3xl font-bold text-[#0f172a] dark:text-[#f8fafc] md:text-4xl">{title}</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{intro}</p>
      </div>
    </div>
  );
  const cardCls = "rounded-2xl bg-[#ffffff] p-6 shadow-sm ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]";
  const otherTools = (current: string) => (
    <nav aria-label={L("Other tools", "Autres outils", "أدوات أخرى")} className="mt-10 flex flex-wrap gap-3">
      {[
        { slug: "cout-de-revient-cnr", label: L("CNR cost of revenue", "Coût de revient CNR", "تكلفة CNR") },
        { slug: "poids-taxable", label: L("Chargeable weight", "Poids taxable", "الوزن الخاضع") },
        { slug: "incoterms", label: "Incoterms 2020" },
      ].filter(t => t.slug !== current).map(t => (
        <Link key={t.slug} href={`/outils/${t.slug}`}
          className="inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-[#162c66] ring-1 ring-[#1e3a8a] transition hover:bg-[#e6f0ff] dark:text-[#f4c06a] dark:ring-[#f4c06a] dark:hover:bg-[#1e293b]">
          {t.label}<ArrowRight className="h-4 w-4" />
        </Link>
      ))}
      <Link href="/transport?section=trajet#transport-trajet"
        className="inline-flex items-center gap-2 rounded-full bg-[#162c66] px-5 py-3 font-bold text-white">
        {L("Calculate a trip", "Calculer un trajet", "حساب رحلة")}<ArrowRight className="h-4 w-4" />
      </Link>
    </nav>
  );

  if (slug === "cout-de-revient-cnr") {
    // Worked example with the same defaults as the calculator below.
    const ex = cnrBreakdown({
      distanceKm: 465, consumptionL100: CNR_DEFAULTS.consumptionL100, fuelPriceEur: CNR_DEFAULTS.fuelPriceEur,
      tollsEur: 56, variablePerKmEur: CNR_DEFAULTS.variablePerKmEur, driverHourEur: CNR_DEFAULTS.driverHourEur,
      driverHours: 8.5, dailyFixedEur: CNR_DEFAULTS.dailyFixedEur, days: 1, pallets: 12,
      targetMarginPct: CNR_DEFAULTS.targetMarginPct,
    });
    return (
      <div className="pb-10">
        {head(
          L("CNR cost of revenue calculator (CK + CC + CJ)", "Calculateur de coût de revient CNR (CK + CC + CJ)", "حاسبة تكلفة الإنتاج CNR ‏(CK + CC + CJ)"),
          L("The French road-freight cost method: kilometre cost (fuel, tolls, tyres), driver cost and daily fixed cost. Add the three terms to get the cost of revenue, then the advised selling price with your margin.",
            "La méthode française du coût de transport routier : coût kilométrique (carburant, péages, pneumatiques), coût conducteur et coût journalier. Additionnez les trois termes pour obtenir le coût de revient, puis le prix de vente conseillé avec votre marge.",
            "الطريقة الفرنسية لحساب كلفة النقل البري: الكلفة الكيلومترية (وقود، رسوم طرق، إطارات)، كلفة السائق والكلفة اليومية. اجمع الحدود الثلاثة للحصول على تكلفة الإنتاج ثم سعر البيع المقترح مع هامشك."),
        )}
        <div className="mx-auto max-w-6xl px-4 py-8">
          <section className={cardCls} aria-label={L("Formula and worked example", "Formule et exemple chiffré", "الصيغة ومثال محسوب")}>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Calculator className="h-5 w-5 text-[#162c66]" />{L("Formula", "La formule", "الصيغة")}</h2>
            <p className="mt-3 font-mono text-sm leading-relaxed sm:text-base">
              CK = carburant + péages + (pneumatiques/entretien × km)<br />
              CC = coût conducteur €/h × heures de service<br />
              CJ = coût journalier × jours<br />
              <strong>Coût de revient = CK + CC + CJ</strong> · Prix conseillé = coût ÷ (1 − marge)
            </p>
            <h3 className="mt-5 font-bold">{L("Worked example", "Exemple chiffré", "مثال محسوب")}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
              {L(`Paris → Lyon, 465 km, 12 pallets, tolls ${money(56)}, 8.5 driver hours, 1 day, default values (28 L/100 km at ${nf(CNR_DEFAULTS.fuelPriceEur)} €/L, driver ${nf(CNR_DEFAULTS.driverHourEur, 0)} €/h, fixed ${nf(CNR_DEFAULTS.dailyFixedEur, 0)} €/day): CK ${money(ex.ckEur)} + CC ${money(ex.ccEur)} + CJ ${money(ex.cjEur)} = cost of revenue ${money(ex.totalEur)} (${nf(ex.costPerKm)} €/km, ${money(ex.costPerPallet)} per pallet). With a 10 % margin on the selling price, advise ${money(ex.advisedPriceEur)}.`,
                 `Paris → Lyon, 465 km, 12 palettes, péages ${money(56)}, 8,5 h conducteur, 1 jour, valeurs par défaut (28 L/100 km à ${nf(CNR_DEFAULTS.fuelPriceEur)} €/L, conducteur ${nf(CNR_DEFAULTS.driverHourEur, 0)} €/h, fixes ${nf(CNR_DEFAULTS.dailyFixedEur, 0)} €/jour) : CK ${money(ex.ckEur)} + CC ${money(ex.ccEur)} + CJ ${money(ex.cjEur)} = coût de revient ${money(ex.totalEur)} (${nf(ex.costPerKm)} €/km, ${money(ex.costPerPallet)} par palette). Avec 10 % de marge sur le prix de vente, prix conseillé : ${money(ex.advisedPriceEur)}.`,
                 `باريس ← ليون، 465 كم، 12 منصة: CK ${money(ex.ckEur)} + CC ${money(ex.ccEur)} + CJ ${money(ex.cjEur)} = تكلفة الإنتاج ${money(ex.totalEur)}. مع هامش 10٪ السعر المقترح ${money(ex.advisedPriceEur)}.`)}
            </p>
          </section>
          <div className="mt-8">
            <Suspense fallback={<div className="min-h-[40vh]" aria-busy="true" />}>
              <RentabiliteModule initialDistanceKm={465} initialTollsEur={56} initialHours={8.5} initialPallets={12} initialDays={1} />
            </Suspense>
          </div>
          {otherTools(slug)}
        </div>
      </div>
    );
  }

  if (slug === "poids-taxable") return <PoidsTaxablePage head={head} cardCls={cardCls} otherTools={otherTools} />;
  if (slug === "incoterms") {
    return (
      <div className="pb-10">
        {head(
          L("Incoterms 2020 explained — who pays, who bears the risk", "Incoterms 2020 expliqués — qui paie, qui porte le risque", "إنكوترمز 2020 — من يدفع ومن يتحمل المخاطر"),
          L("The 11 ICC rules (EXW, FCA, CPT, CIP, DAP, DPU, DDP, FAS, FOB, CFR, CIF) decide who organises and pays the transport, the insurance and the customs — and where the risk transfers from seller to buyer. Table and simulator below.",
            "Les 11 règles de la CCI (EXW, FCA, CPT, CIP, DAP, DPU, DDP, FAS, FOB, CFR, CIF) décident qui organise et paie le transport, l'assurance et la douane — et où le risque passe du vendeur à l'acheteur. Tableau et simulateur ci-dessous.",
            "القواعد الـ11 لغرفة التجارة الدولية تحدد من ينظم ويدفع النقل والتأمين والجمارك — وأين تنتقل المخاطر من البائع إلى المشتري. الجدول والمحاكاة أسفل."),
        )}
        <div className="mx-auto max-w-6xl px-4 py-8">
          <Suspense fallback={<div className="min-h-[40vh]" aria-busy="true" />}>
            <Incoterms />
          </Suspense>
          {otherTools(slug)}
        </div>
      </div>
    );
  }
  return <NotFound />;
}

function PoidsTaxablePage({ head, cardCls, otherTools }: {
  head: (title: string, intro: string) => React.ReactNode;
  cardCls: string;
  otherTools: (current: string) => React.ReactNode;
}) {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => (lang === "ar" ? ar : lang === "en" ? en : fr);
  const nf = (v: number, d = 2) => fmtNum(v, lang === "fr" ? "fr" : "en", d);
  const [lengthCm, setLengthCm] = useState("120");
  const [widthCm, setWidthCm] = useState("80");
  const [heightCm, setHeightCm] = useState("100");
  const [quantity, setQuantity] = useState("4");
  const [realKg, setRealKg] = useState("180");
  const [divisor, setDivisor] = useState("6000");
  const num = (v: string) => Number(v.replace(",", "."));
  const r = useMemo(() => poidsTaxable({
    lengthCm: num(lengthCm), widthCm: num(widthCm), heightCm: num(heightCm),
    quantity: num(quantity), realWeightKg: num(realKg), divisor: num(divisor),
  }), [lengthCm, widthCm, heightCm, quantity, realKg, divisor]);

  const inputCls = "w-full rounded-xl border border-[#e2e8f0] bg-[#ffffff] px-4 py-3 text-sm text-[#0f172a] outline-none focus:border-[#1e3a8a] dark:border-[#334155] dark:bg-[#0f1117] dark:text-[#f8fafc]";
  const labelCls = "mb-1.5 block text-sm font-semibold";
  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="block"><span className={labelCls}>{label}</span>
      <input inputMode="decimal" value={value} onChange={e => set(e.target.value)} className={inputCls} /></label>
  );

  return (
    <div className="pb-10">
      {head(
        L("Chargeable weight calculator (volumetric weight)", "Calculateur de poids taxable (poids volumétrique)", "حاسبة الوزن الخاضع للفوترة (الوزن الحجمي)"),
        L("Carriers bill the greater of the actual weight and the volumetric weight: a light but bulky shipment pays for the space it takes. Compare both here — divisor 6000 in air freight, 5000 in road groupage (the rule in your exercise always wins).",
          "Le transporteur facture le plus élevé du poids réel et du poids volumétrique : un envoi léger mais encombrant paie la place qu'il occupe. Comparez les deux ici — diviseur 6000 en aérien, 5000 en groupage routier (la règle de votre exercice reste prioritaire).",
          "يفوتر الناقل الأكبر بين الوزن الفعلي والوزن الحجمي: الشحنة الخفيفة لكن كبيرة الحجم تدفع مقابل المكان الذي تشغله. قارن هنا — المقسوم 6000 جويًا و5000 في التجميع البري."),
      )}
      <div className="mx-auto max-w-6xl px-4 py-8">
        <section className={cardCls} aria-label={L("Formula and worked example", "Formule et exemple chiffré", "الصيغة ومثال محسوب")}>
          <h2 className="flex items-center gap-2 text-xl font-bold"><Scale className="h-5 w-5 text-[#162c66]" />{L("Formula", "La formule", "الصيغة")}</h2>
          <p className="mt-3 font-mono text-sm leading-relaxed sm:text-base">
            Poids volumétrique = (L × l × h en cm × quantité) ÷ diviseur<br />
            <strong>Poids taxable = max(poids réel, poids volumétrique)</strong>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {L("Worked example (the values below): 4 cartons of 120 × 80 × 100 cm, 180 kg real, air divisor 6000 → volumetric weight 640 kg, so the chargeable weight is 640 kg: the shipment is billed on its volume, not its kilos.",
               "Exemple chiffré (les valeurs ci-dessous) : 4 cartons de 120 × 80 × 100 cm, 180 kg réels, diviseur aérien 6000 → poids volumétrique 640 kg, donc poids taxable 640 kg : l'envoi est facturé sur son volume, pas sur ses kilos.",
               "مثال محسوب (القيم أسفل): 4 كراتين 120 × 80 × 100 سم، 180 كغ فعلي، مقسوم جوي 6000 ← الوزن الحجمي 640 كغ، إذن الوزن الخاضع 640 كغ.")}
          </p>
        </section>

        <section className={`${cardCls} mt-6`} aria-label={L("Calculator", "Calculateur", "الحاسبة")}>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {field(L("Length (cm)", "Longueur (cm)", "الطول (سم)"), lengthCm, setLengthCm)}
            {field(L("Width (cm)", "Largeur (cm)", "العرض (سم)"), widthCm, setWidthCm)}
            {field(L("Height (cm)", "Hauteur (cm)", "الارتفاع (سم)"), heightCm, setHeightCm)}
            {field(L("Quantity", "Quantité", "الكمية"), quantity, setQuantity)}
            {field(L("Actual weight, total (kg)", "Poids réel total (kg)", "الوزن الفعلي الكلي (كغ)"), realKg, setRealKg)}
            <label className="block"><span className={labelCls}>{L("Divisor", "Diviseur", "المقسوم")}</span>
              <select value={divisor} onChange={e => setDivisor(e.target.value)} className={inputCls}>
                <option value="6000">{L("6000 — air freight", "6000 — fret aérien", "6000 — شحن جوي")}</option>
                <option value="5000">{L("5000 — road groupage", "5000 — groupage routier", "5000 — تجميع بري")}</option>
              </select></label>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: L("Volume", "Volume", "الحجم"), value: `${nf(r.volumeM3, 3)} m³` },
              { label: L("Volumetric weight", "Poids volumétrique", "الوزن الحجمي"), value: `${nf(r.volumetricKg)} kg` },
              { label: L("Actual weight", "Poids réel", "الوزن الفعلي"), value: `${nf(r.realKg)} kg` },
              { label: L("Chargeable weight", "Poids taxable", "الوزن الخاضع"), value: `${nf(r.taxableKg)} kg` },
            ].map(c => (
              <div key={c.label} className="rounded-2xl bg-[#e6f0ff] p-4 text-center dark:bg-[#0f1117]">
                <p className="text-xs font-bold uppercase tracking-wide text-[#64748b] dark:text-[#cbd5e1]">{c.label}</p>
                <p className="mt-1 text-2xl font-black text-[#1e3a8a] dark:text-[#e6f0ff]">{c.value}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm font-semibold">
            {r.basis === "volumetrique"
              ? L("Billed on volume: the volumetric weight is the greater one.", "Facturé au volume : le poids volumétrique est le plus élevé.", "تُفوتر على الحجم: الوزن الحجمي هو الأكبر.")
              : L("Billed on actual weight: the real kilos are the greater ones.", "Facturé au poids réel : les kilos réels sont les plus élevés.", "تُفوتر على الوزن الفعلي: الكيلوغرامات الحقيقية هي الأكبر.")}
          </p>
        </section>
        {otherTools("poids-taxable")}
      </div>
    </div>
  );
}
