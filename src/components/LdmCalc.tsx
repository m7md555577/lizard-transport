import { useState, useMemo } from "react";
import { useApp } from "@/context/AppContext";
import { ArrowRight, Info } from "lucide-react";
import { fmtNum } from "@/lib/format";
import { palletLayout } from "@/lib/palletLayout";
import CopyReportButton from "@/components/CopyReportButton";

const PALLET_TYPES = [
  { key: "eur",   label: "EUR / EPAL (120×80 cm)",  lM: 1.2, wM: 0.8, weightKg: 25 },
  { key: "uk",    label: "UK (120×100 cm)",          lM: 1.2, wM: 1.0, weightKg: 30 },
  { key: "half",  label: "Demi-EUR (80×60 cm)",      lM: 0.8, wM: 0.6, weightKg: 13 },
  { key: "eur2",  label: "EUR 2 (120×100 cm)",       lM: 1.2, wM: 1.0, weightKg: 30 },
  { key: "us",    label: "US (120×100 cm)",          lM: 1.2, wM: 1.0, weightKg: 28 },
  { key: "custom",label: "Mes dimensions",           lM: 1.2, wM: 0.8, weightKg: 0 },
];

const TRAILER_W = 2.4; // standard trailer width
const TRAILER_L = 13.6;
const TRAILER_H = 2.7;
const TRAILER_MAX_KG = 24000;

export default function LdmCalc() {
  const { lang } = useApp();
  const L = (en: string, fr: string) => lang === "fr" ? fr : en;

  const [palletKey, setPalletKey] = useState("eur");
  const [pallets, setPallets] = useState("16");
  const [cargoWeightPerPallet, setCargoWeightPerPallet] = useState("500");
  // Dimensions are always editable, in centimetres: presets only fill
  // them in. Any cargo works — a pallet, a crate, a 6 m tube…
  const [dimL, setDimL] = useState("120");
  const [dimW, setDimW] = useState("80");
  const [dimH, setDimH] = useState("145");

  const palletType = PALLET_TYPES.find(p => p.key === palletKey)!;
  const cm = (v: string, fallback: number) => {
    const n = parseFloat(v.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const lCm = cm(dimL, 120), wCm = cm(dimW, 80), hCm = cm(dimH, 145);
  const pL = Math.min(lCm, 1360) / 100;
  const pW = Math.min(wCm, 240) / 100;
  const pH = hCm / 100;
  const tooLong = lCm > 1360, tooWide = wCm > 240, tooHigh = hCm > 270;
  const stackLevels = tooHigh ? 0 : Math.max(1, Math.floor(270 / hCm + 1e-9));
  const choosePreset = (key: string) => {
    setPalletKey(key);
    const preset = PALLET_TYPES.find(p => p.key === key)!;
    if (key !== "custom") { setDimL(String(preset.lM * 100)); setDimW(String(preset.wM * 100)); }
  };
  const editDim = (set: (v: string) => void) => (v: string) => { set(v); setPalletKey("custom"); };

  const result = useMemo(() => {
    const n = parseInt(pallets) || 0;
    const wPerPallet = parseFloat(cargoWeightPerPallet) || 0;

    // Pallets per row (across trailer width)
    const perRow = Math.max(1, Math.floor(TRAILER_W / pW + 1e-9)); // 2.4/0.8=2.999… in float: EUR = 3/row, 0.40 LDM

    // LDM per pallet = pallet length / pallets per row
    const ldmPerPallet = pL / perRow;

    // Total LDM
    const ldmTotal = n * ldmPerPallet;

    // Volume
    const volPerPallet = pL * pW * pH;
    const volTotal = n * volPerPallet;

    // Weight
    const emptyPalletKg = palletType.weightKg * n;
    const cargoKg = wPerPallet * n;
    const totalKg = emptyPalletKg + cargoKg;

    // Max pallets in trailer
    const maxPallets = Math.floor(TRAILER_L / pL + 1e-9) * perRow * Math.max(stackLevels, 0);
    const maxLdm = TRAILER_L;
    const maxVol = TRAILER_L * TRAILER_W * TRAILER_H;

    // Percentages
    const ldmPct = Math.min(100, Math.round((ldmTotal / maxLdm) * 100));
    const weightPct = Math.min(100, Math.round((totalKg / TRAILER_MAX_KG) * 100));
    const volPct = Math.min(100, Math.round((volTotal / maxVol) * 100));

    const fits = !tooLong && !tooWide && !tooHigh && n <= maxPallets && totalKg <= TRAILER_MAX_KG;

    // Freight class (LDM-based pricing indicator)
    let freightClass = "";
    if (ldmTotal <= 3) freightClass = L("Groupage / LTL (≤3 LDM)", "Groupage / LTL (≤3 LDM)");
    else if (ldmTotal <= 7) freightClass = L("Partial load (3–7 LDM)", "Demi-charge (3–7 LDM)");
    else if (ldmTotal <= 13.6) freightClass = L("Full truck (FTL)", "Camion complet (FTL)");
    else freightClass = L("Multi-truck required", "Plusieurs camions requis");

    return { n, ldmTotal, ldmPerPallet, perRow, volTotal, totalKg, cargoKg, emptyPalletKg, maxPallets, maxLdm, maxVol, ldmPct, weightPct, volPct, fits, freightClass };
  }, [palletKey, pallets, cargoWeightPerPallet, pL, pW, pH, stackLevels, tooLong, tooWide, tooHigh, palletType]);

  // Top-down trailer plan (vue dessus): floor places, filled / empty.
  const layout = palletLayout(pL, pW, result.n);
  const fmtL = (v: number, d = 2) => fmtNum(v, lang === "fr" ? "fr" : "en", d);
  const report = [
    L("Pallet / LDM report — Lazard Transport", "Rapport palettes / ML — Lazard Transport"),
    `${L("Units", "Unités")} : ${result.n} × ${fmtL(lCm, 0)} × ${fmtL(wCm, 0)} × ${fmtL(hCm, 0)} cm (${palletType.label})`,
    `${L("Stacking", "Gerbage")} : ${stackLevels} ${L("level(s)", "niveau(x)")} (${fmtL(hCm, 0)} cm × ${stackLevels} ≤ 270 cm) · ${L("max in trailer", "max en remorque")} : ${result.maxPallets}`,
    `LDM : ${fmtL(result.ldmTotal)} ML (${fmtL(result.ldmPerPallet)} ML/${L("pallet", "palette")}, ${result.perRow} ${L("per row", "par rangée")})`,
    `${L("Trailer fill", "Remplissage remorque")} : ${layout.placed}/${layout.capacity} ${L("places", "places")} (${fmtL(layout.fillPlacesPct, 0)} %) · ${fmtL(layout.ldmUsed)} / 13,6 ML (${fmtL(layout.fillLdmPct, 0)} %)`,
    ...(layout.unplaced > 0 ? [`${L("Not placed (over capacity)", "Non placées (dépassement)")} : ${layout.unplaced}`] : []),
    `${L("Weight", "Poids")} : ${fmtNum(result.totalKg, lang === "fr" ? "fr" : "en")} kg (${L("cargo", "marchandise")} ${fmtNum(result.cargoKg, lang === "fr" ? "fr" : "en")} kg + ${L("empty pallets", "palettes vides")} ${fmtNum(result.emptyPalletKg, lang === "fr" ? "fr" : "en")} kg)`,
    `${L("Volume", "Volume")} : ${fmtL(result.volTotal, 1)} m³ · ${result.freightClass}`,
  ].join("\n");

  const bar = (pct: number, label: string, color: string) => (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-500 dark:text-slate-400">{label}</span>
        <span className={`font-semibold ${pct > 90 ? "text-amber-500" : pct > 70 ? "text-amber-500" : "text-[#162c66] dark:text-[#f4c06a]"}`}>{pct}%</span>
      </div>
      <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Info banner */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex gap-3">
        <Info size={18} className="text-blue-500 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-blue-700 dark:text-blue-300 text-sm">{L("Loadmetre (LDM) Calculator", "Calculateur de Mètres Linéaires (ML)")}</p>
          <p className="text-blue-600 dark:text-blue-400 text-xs mt-0.5">
            {L("A Loadmetre (LDM) represents 1 metre of trailer floor length × full trailer width (2.4 m). Used for groupage and partial loads across Europe.", "Un mètre linéaire (ML) représente 1 mètre de longueur de plancher × pleine largeur de remorque (2,4 m). Utilisé pour les envois groupage et les chargements partiels en Europe.")}
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Inputs */}
        <div className="space-y-4">
          <h3 className="font-bold text-[#1e3a8a] dark:text-blue-300">{L("Cargo Details", "Détails de la marchandise")}</h3>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">{L("Quick sizes, or enter your own dimensions below", "Tailles rapides, ou saisissez vos propres dimensions ci-dessous")}</p>
            <div className="flex flex-wrap gap-1.5">
              {PALLET_TYPES.map(p => (
                <button key={p.key} type="button" onClick={() => choosePreset(p.key)} aria-pressed={palletKey === p.key}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${palletKey === p.key ? "bg-[#1e3a8a] text-white dark:bg-[#f39c12] dark:text-[#0f172a]" : "bg-slate-100 text-slate-700 ring-1 ring-slate-200 hover:ring-[#1e3a8a] dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-600"}`}>
                  {p.key === "custom" ? L("My dimensions", "Mes dimensions") : p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#f39c12]/50 bg-[#f39c12]/5 p-3 dark:bg-[#f39c12]/10">
            <p className="mb-2 text-xs font-bold text-[#162c66] dark:text-[#f4c06a]">
              {L("Dimensions of one unit (cm) — pallet, crate, tube…", "Dimensions d'une unité (cm) — palette, caisse, tube…")}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: L("Length (cm)", "Longueur (cm)"), val: dimL, set: setDimL, max: "1360" },
                { label: L("Width (cm)", "Largeur (cm)"), val: dimW, set: setDimW, max: "240" },
                { label: L("Height (cm)", "Hauteur (cm)"), val: dimH, set: setDimH, max: "270" },
              ].map(({ label, val, set, max }) => (
                <div key={label}>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">{label}</label>
                  <input type="number" inputMode="decimal" min="5" max={max} step="1" value={val}
                    onChange={e => editDim(set)(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/40 dark:border-slate-600 dark:bg-slate-700 dark:text-white" />
                </div>
              ))}
            </div>
            <button type="button"
              onClick={() => { setDimL("600"); setDimW("30"); setDimH("30"); setPalletKey("custom"); }}
              className="mt-2 text-xs font-bold text-[#1e3a8a] underline decoration-[#f39c12] decoration-2 underline-offset-2 dark:text-[#f4c06a]">
              {L("Example: a 6 m tube (600 × 30 × 30 cm)", "Exemple : un tube de 6 m (600 × 30 × 30 cm)")}
            </button>
            {(tooLong || tooWide || tooHigh) && (
              <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                {tooLong && L("Longer than the trailer interior (13,60 m). ", "Plus long que l'intérieur de la remorque (13,60 m). ")}
                {tooWide && L("Wider than the trailer interior (2,40 m). ", "Plus large que l'intérieur de la remorque (2,40 m). ")}
                {tooHigh && L("Higher than the trailer interior (2,70 m).", "Plus haut que l'intérieur de la remorque (2,70 m).")}
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {L(`Stacking possible: ${stackLevels} level(s) — ${fmtL(hCm, 0)} cm × ${stackLevels} ≤ 270 cm interior height. Max in one trailer: ${result.maxPallets} unit(s).`,
                 `Gerbage possible : ${stackLevels} niveau(x) — ${fmtL(hCm, 0)} cm × ${stackLevels} ≤ 270 cm de hauteur intérieure. Max dans une remorque : ${result.maxPallets} unité(s).`)}
            </p>
          </div>

          {[
            { label: L("Number of units / pallets", "Nombre d'unités / palettes"), val: pallets, set: setPallets, min: "1", max: "999", step: "1" },
            { label: L("Weight per unit (kg)", "Poids par unité (kg)"), val: cargoWeightPerPallet, set: setCargoWeightPerPallet, min: "0", max: "24000", step: "10" },
          ].map(({ label, val, set, min, max, step }) => (
            <div key={label}>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{label}</label>
              <input type="number" inputMode="decimal" min={min} max={max} step={step} value={val} onChange={e => set(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/40" />
            </div>
          ))}
        </div>

        {/* Results */}
        <div className="space-y-4">
          <h3 className="font-bold text-[#1e3a8a] dark:text-blue-300">{L("Results", "Résultats")}</h3>

          {/* Main result */}
          <div className={`rounded-xl p-5 border-2 ${result.fits ? "border-[#1e3a8a] bg-[#e6f0ff] dark:bg-[#162c66]/40" : "border-amber-400 bg-amber-50 dark:bg-amber-900/20"}`}>
            <div className="flex items-center gap-2 mb-3">
              <div className={`text-lg font-black ${result.fits ? "text-[#162c66] dark:text-[#f4c06a]" : "text-amber-600 dark:text-amber-400"}`}>
                {fmtNum(result.ldmTotal, lang === "fr" ? "fr" : "en", 2)} LDM
              </div>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${result.fits ? "bg-[#1e3a8a] text-white dark:bg-[#f39c12] dark:text-[#0f172a]" : "bg-amber-200 text-amber-700 dark:bg-amber-800 dark:text-amber-300"}`}>
                {result.fits ? L("Fits in 1 trailer", "1 remorque suffisante") : L("Oversize", "Dépassement")}
              </span>
            </div>
            <p className={`text-sm font-semibold ${result.fits ? "text-[#162c66] dark:text-[#f4c06a]" : "text-amber-600 dark:text-amber-400"}`}>{result.freightClass}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {fmtNum(result.ldmPerPallet, lang === "fr" ? "fr" : "en", 2)} LDM {L("per pallet", "par palette")} · {result.perRow} {L("pallets/row", "pal./rangée")}
            </p>
          </div>

          {/* Detail grid */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: L("LDM needed", "ML nécessaires"), val: `${fmtNum(result.ldmTotal, lang === "fr" ? "fr" : "en", 2)} m`, sub: `/ 13.6 m` },
              { label: L("Total volume", "Volume total"), val: `${fmtNum(result.volTotal, lang === "fr" ? "fr" : "en", 1)} m³`, sub: `/ ${(TRAILER_L * TRAILER_W * TRAILER_H).toFixed(0)} m³` },
              { label: L("Total weight", "Poids total"), val: `${fmtNum(result.totalKg / 1000, lang === "fr" ? "fr" : "en", 2)} t`, sub: `/ 24 t` },
            ].map(({ label, val, sub }) => (
              <div key={label} className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-center border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] text-slate-400 mb-1">{label}</div>
                <div className="font-bold text-slate-800 dark:text-slate-100 text-sm">{val}</div>
                <div className="text-[10px] text-slate-400">{sub}</div>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {L(`Weight detail: cargo ${fmtNum(result.cargoKg, "en")} kg + empty pallets (tare) ${fmtNum(result.emptyPalletKg, "en")} kg (${result.n} × ${palletType.weightKg} kg) = ${fmtNum(result.totalKg, "en")} kg.`,
               `Détail du poids : marchandise ${fmtNum(result.cargoKg, "fr")} kg + palettes vides (tare) ${fmtNum(result.emptyPalletKg, "fr")} kg (${result.n} × ${palletType.weightKg} kg) = ${fmtNum(result.totalKg, "fr")} kg.`)}
          </p>

          {/* Progress bars */}
          <div className="space-y-3">
            {bar(result.ldmPct, `LDM — ${fmtNum(result.ldmTotal, lang === "fr" ? "fr" : "en", 2)} / ${fmtNum(TRAILER_L, lang === "fr" ? "fr" : "en", 1)} m`, result.ldmPct > 90 ? "bg-amber-500" : result.ldmPct > 70 ? "bg-amber-400" : "bg-blue-500")}
            {bar(result.weightPct, `${L("Weight", "Poids")} — ${fmtNum(result.totalKg / 1000, lang === "fr" ? "fr" : "en", 2)} / 24 t`, result.weightPct > 90 ? "bg-amber-500" : result.weightPct > 70 ? "bg-amber-400" : "bg-[#1e3a8a]")}
            {bar(result.volPct, `${L("Volume", "Volume")} — ${fmtNum(result.volTotal, lang === "fr" ? "fr" : "en", 1)} / ${fmtNum(TRAILER_L * TRAILER_W * TRAILER_H, lang === "fr" ? "fr" : "en", 0)} m³`, result.volPct > 90 ? "bg-amber-500" : "bg-amber-500")}
          </div>
        </div>
      </div>

      {/* Top-down trailer layout */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-[#1e3a8a] dark:text-blue-300">
            {L("Trailer layout (top view)", "Plan de chargement (vue dessus)")}
          </h3>
          <CopyReportButton
            report={report}
            label={L("Copy the report", "Copier le rapport")}
            copiedLabel={L("Copied!", "Copié !")}
          />
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {L(`Semi-trailer 13.6 m × 2.4 m — ${layout.capacity} floor places (${layout.rows} rows × ${layout.perRow} across). Cab at the left.`,
             `Semi-remorque 13,6 m × 2,4 m — ${layout.capacity} places au sol (${layout.rows} rangées × ${layout.perRow} de large). Cabine à gauche.`)}
        </p>
        <div className="mt-3 overflow-x-auto rounded-xl border-2 border-[#162c66] bg-[#e6f0ff]/50 p-2 dark:border-[#f4c06a]/60 dark:bg-[#162c66]/30" dir="ltr">
          <div className="flex min-w-[520px] items-stretch gap-2">
            <div className="flex w-10 shrink-0 items-center justify-center rounded-lg bg-[#162c66] text-[10px] font-black uppercase tracking-wide text-white [writing-mode:vertical-rl]">
              {L("Cab", "Cabine")}
            </div>
            <div className="grid flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${layout.rows}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${layout.perRow}, minmax(0, 1fr))`, gridAutoFlow: "column" }}
              role="img" aria-label={L(`${layout.placed} of ${layout.capacity} places filled`, `${layout.placed} places remplies sur ${layout.capacity}`)}>
              {Array.from({ length: Math.min(layout.capacity, 240) }, (_, i) => {
                const filled = i < layout.placed;
                return (
                  <div key={i}
                    className={`flex items-center justify-center rounded-[4px] text-[10px] font-bold ${filled ? "bg-[#1e3a8a] text-white dark:bg-[#f39c12] dark:text-[#0f172a]" : "border border-dashed border-slate-300 text-slate-400 dark:border-slate-600"}`}
                    style={{ aspectRatio: `${pL} / ${pW}` }}>
                    {filled ? i + 1 : ""}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span><strong className="text-[#162c66] dark:text-[#f4c06a]">{layout.placed}/{layout.capacity}</strong> {L("places filled", "places remplies")} ({fmtL(layout.fillPlacesPct, 0)} %)</span>
          <span><strong className="text-[#162c66] dark:text-[#f4c06a]">{fmtL(layout.ldmUsed)} / 13,6 ML</strong> ({fmtL(layout.fillLdmPct, 0)} %)</span>
          {layout.unplaced > 0 && (
            <span className="font-bold text-amber-600 dark:text-amber-400">
              {layout.unplaced} {L("pallet(s) not placed — over capacity, a second trailer or groupage is needed.", "palette(s) non placée(s) — dépassement, une deuxième remorque ou du groupage est nécessaire.")}
            </span>
          )}
        </div>
        {layout.rotation && (
          <p className="mt-2 rounded-xl bg-[#fef3c7] px-4 py-2.5 text-sm text-[#92400e] dark:bg-amber-900/30 dark:text-amber-200">
            {L(`Tip: turning these pallets 90° would use ${fmtL(layout.rotation.ldmPerPallet)} LDM/pallet instead of ${fmtL(layout.ldmPerPallet)} (${layout.rotation.capacity} places instead of ${layout.capacity}).`,
               `Astuce : en tournant ces palettes à 90°, on passerait à ${fmtL(layout.rotation.ldmPerPallet)} ML/palette au lieu de ${fmtL(layout.ldmPerPallet)} (${layout.rotation.capacity} places au lieu de ${layout.capacity}).`)}
          </p>
        )}
        <p className="mt-2 text-xs text-slate-400">
          {layout.capacity > 240
            ? L(`Simplified plan: only the first 240 of ${layout.capacity} floor places are drawn. Stacking: ${stackLevels} level(s). EUR pallet stays 0.40 LDM.`,
                `Plan simplifié : seules les 240 premières places au sol sur ${layout.capacity} sont dessinées. Gerbage : ${stackLevels} niveau(x). La palette EUR reste à 0,40 ML.`)
            : L(`Floor plan; stacking adds ${stackLevels} level(s) in height. Weight distribution is not shown. EUR pallet stays 0.40 LDM.`,
                `Plan au sol ; le gerbage ajoute ${stackLevels} niveau(x) en hauteur. La répartition des masses n'est pas représentée. La palette EUR reste à 0,40 ML.`)}
        </p>
      </div>

      {/* Reference table */}
      <div>
        <h3 className="font-bold text-[#1e3a8a] dark:text-blue-300 mb-3">{L("Standard LDM Reference", "Référence ML standard")}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-700/50 text-left">
                {[L("Pallet", "Palette"), "LDM/pal.", L("Pallets/row", "Pal./rangée"), L("Max in 13.6m trailer", "Max en semi 13,6m"), L("Freight type", "Type d'envoi")].map(h => (
                  <th key={h} className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { name: "EUR (120×80)", ldm: lang === "fr" ? "0,40" : "0.40", pRow: 3, max: 33, type: L("Groupage / FTL", "Groupage / FTL") },
                { name: "UK (120×100)", ldm: lang === "fr" ? "0,60" : "0.60", pRow: 2, max: 22, type: L("Groupage / FTL", "Groupage / FTL") },
                { name: "Demi-EUR (80×60)", ldm: lang === "fr" ? "0,27" : "0.27", pRow: 4, max: 68, type: "Groupage" },
                { name: "EUR 2 (120×100)", ldm: lang === "fr" ? "0,60" : "0.60", pRow: 2, max: 22, type: L("Groupage / FTL", "Groupage / FTL") },
              ].map(r => (
                <tr key={r.name} className="border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-200">{r.name}</td>
                  <td className="px-3 py-2.5 font-mono text-blue-600 dark:text-blue-400">{r.ldm} LDM</td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{r.pRow}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">{r.max}</td>
                  <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">{r.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400 mt-2">* {L("Trailer: 13.6m × 2.4m × 2.7m, max 24t. LDM = pallet length ÷ pallets per row.", "Semi-remorque : 13,6m × 2,4m × 2,7m, max 24t. ML = longueur palette ÷ palettes par rangée.")}</p>
      </div>
    </div>
  );
}
