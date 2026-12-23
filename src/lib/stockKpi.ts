// Stock KPI chained calculator (Phase 4, item 21) — pure logic, no React.
// One worked example feeds every indicator so a student sees the chain:
//   stock final -> stock moyen -> rotation -> couverture -> taux de service
//   -> capital immobilisé (valued at purchase price, never selling price).
export interface StockKpiInput {
  stockDebut: number;      // units at start of period
  entrees: number;         // units received during period
  sorties: number;         // units sold / consumed during period
  jours: number;           // period length in days
  demandesSatisfaites: number;
  demandesTotales: number;
  prixAchatEur: number;    // purchase price per unit
}

export type StockKpiWarning =
  | "stock-final-negatif"        // sorties > début + entrées: impossible, check inputs
  | "demandes-incoherentes"      // satisfaites > totales
  | "rotation-haute-service-bas" // fast rotation but poor service: read together
  | "couverture-longue";         // > 90 days of cover: capital sleeping

export interface StockKpiResult {
  stockFinal: number;
  stockMoyen: number;
  rotation: number | null;        // sorties / stock moyen (per period)
  couvertureJours: number | null; // days of stock at current consumption
  tauxServicePct: number | null;  // satisfaites / totales × 100
  capitalImmobiliseEur: number;   // stock moyen × prix d'achat
  valeurStockFinalEur: number;    // stock final × prix d'achat
  warnings: StockKpiWarning[];
}

const nonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function stockKpi(raw: StockKpiInput): StockKpiResult {
  const stockDebut = nonNeg(raw.stockDebut);
  const entrees = nonNeg(raw.entrees);
  const sorties = nonNeg(raw.sorties);
  const jours = nonNeg(raw.jours);
  const satisfaites = nonNeg(raw.demandesSatisfaites);
  const totales = nonNeg(raw.demandesTotales);
  const prix = nonNeg(raw.prixAchatEur);

  const stockFinal = stockDebut + entrees - sorties;
  const stockMoyen = (stockDebut + stockFinal) / 2;
  const rotation = stockMoyen > 0 ? sorties / stockMoyen : null;
  // couverture = stock moyen / consommation journalière = jours / rotation
  const couvertureJours =
    sorties > 0 && jours > 0 ? stockMoyen / (sorties / jours) : null;
  const tauxServicePct = totales > 0 ? (satisfaites / totales) * 100 : null;

  const warnings: StockKpiWarning[] = [];
  if (stockFinal < 0) warnings.push("stock-final-negatif");
  if (satisfaites > totales && totales > 0) warnings.push("demandes-incoherentes");
  if (rotation !== null && rotation >= 6 && tauxServicePct !== null && tauxServicePct < 95)
    warnings.push("rotation-haute-service-bas");
  if (couvertureJours !== null && couvertureJours > 90) warnings.push("couverture-longue");

  return {
    stockFinal,
    stockMoyen,
    rotation,
    couvertureJours,
    tauxServicePct,
    capitalImmobiliseEur: stockMoyen * prix,
    valeurStockFinalEur: Math.max(0, stockFinal) * prix,
    warnings,
  };
}

/** Worked example shown on first open (90 days, one article). */
export const STOCK_KPI_EXAMPLE: StockKpiInput = {
  stockDebut: 800,
  entrees: 2400,
  sorties: 2600,
  jours: 90,
  demandesSatisfaites: 940,
  demandesTotales: 1000,
  prixAchatEur: 12.5,
};
