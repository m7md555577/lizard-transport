import { useState } from "react";
import { AlertTriangle, Anchor, Globe2, Lightbulb, Scale, Ship, Truck } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import IncotermsChain from "@/components/IncotermsChain";
import { contextWarning, lieuConvennu, type SimMode, type SimPlace } from "@/lib/incotermsSim";

/*
 * Incoterms® 2020 (ICC) — educational summary.
 *  - 7 rules for any mode of transport: EXW, FCA, CPT, CIP, DAP, DPU, DDP
 *  - 4 rules for sea / inland waterway only: FAS, FOB, CFR, CIF
 * Key idea: who ORGANISES/PAYS transport is not always who bears the RISK.
 * In the C-rules (CPT, CIP, CFR, CIF) the seller pays carriage to destination
 * but risk already transfers at departure.
 */

type Tri = { en: string; fr: string; ar: string };
const tri = (en: string, fr: string, ar: string): Tri => ({ en, fr, ar });
const pick = (lang: Lang, t: Tri) => (lang === "ar" ? t.ar : lang === "en" ? t.en : t.fr);

/** S = seller, B = buyer, - = no obligation under the rule (agree it in the contract) */
type Who = "S" | "B" | "-";

interface Incoterm {
  code: string; name: Tri; family: "any" | "sea";
  transport: Who; insurance: Who; exportCustoms: Who; importCustoms: Who; unloading: Who;
  risk: Tri; summary: Tri; example: Tri; watch: Tri;
}

const SELLER = tri("Seller", "Vendeur", "البائع");
const BUYER = tri("Buyer", "Acheteur", "المشتري");
const NONE = tri("Not imposed", "Non imposée", "غير مفروضة");

const INCOTERMS: Incoterm[] = [
  {
    code: "EXW", family: "any", name: tri("Ex Works", "À l'usine", "تسليم المصنع"),
    transport: "B", insurance: "-", exportCustoms: "B", importCustoms: "B", unloading: "B",
    risk: tri("At the named place (often the seller's premises), goods at the buyer's disposal, not loaded, not cleared for export.",
              "Au lieu désigné (souvent les locaux du vendeur), marchandises à disposition de l'acheteur, non chargées, non dédouanées à l'export.",
              "في المكان المحدد (غالبًا مقر البائع)، البضاعة تحت تصرف المشتري غير محمّلة وغير مخلّصة للتصدير."),
    summary: tri("Minimum obligation for the seller. The buyer organises and pays everything from the named place: loading, transport, insurance, export and import formalities.",
                 "Obligation minimale pour le vendeur. L'acheteur organise et paie tout à partir du lieu désigné : chargement, transport, assurance, formalités export et import.",
                 "الحد الأدنى لالتزام البائع. المشتري ينظّم ويدفع كل شيء من المكان المحدد: التحميل والنقل والتأمين وإجراءات التصدير والاستيراد."),
    example: tri("“EXW Sarreguemines warehouse, Incoterms® 2020”: the buyer sends its truck, loads the pallets and handles customs.",
                 "« EXW entrepôt de Sarreguemines, Incoterms® 2020 » : l'acheteur envoie son camion, charge les palettes et gère la douane.",
                 "«EXW مستودع سارغومين، Incoterms® 2020»: المشتري يرسل شاحنته ويحمّل المنصات ويتولى الجمارك."),
    watch: tri("The buyer must be able to clear export customs in the seller's country — often impossible for a foreign buyer. FCA is usually safer.",
               "L'acheteur doit pouvoir dédouaner à l'export dans le pays du vendeur — souvent impossible pour un acheteur étranger. FCA est en général plus sûr.",
               "يجب أن يستطيع المشتري التخليص للتصدير في بلد البائع — غالبًا مستحيل للمشتري الأجنبي. FCA أكثر أمانًا عادة."),
  },
  {
    code: "FCA", family: "any", name: tri("Free Carrier", "Franco transporteur", "تسليم الناقل"),
    transport: "B", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods, cleared for export, are delivered to the buyer's carrier at the named place. At the seller's premises: loaded on the buyer's vehicle. Elsewhere: on the seller's vehicle, ready for unloading.",
              "Quand les marchandises, dédouanées à l'export, sont remises au transporteur de l'acheteur au lieu convenu. Chez le vendeur : chargées sur le véhicule de l'acheteur. Ailleurs : sur le véhicule du vendeur, prêtes à décharger.",
              "عند تسليم البضاعة المخلّصة للتصدير إلى ناقل المشتري في المكان المحدد. في مقر البائع: محمّلة على مركبة المشتري. في مكان آخر: على مركبة البائع جاهزة للتفريغ."),
    summary: tri("The seller delivers to the buyer's carrier and clears export. The buyer organises and pays main transport, insurance and import formalities.",
                 "Le vendeur livre au transporteur de l'acheteur et dédouane à l'export. L'acheteur organise et paie le transport principal, l'assurance et les formalités d'import.",
                 "البائع يسلّم إلى ناقل المشتري ويخلّص للتصدير. المشتري ينظّم ويدفع النقل الرئيسي والتأمين وإجراءات الاستيراد."),
    example: tri("“FCA Lyon terminal, Incoterms® 2020”: the seller brings the pallets to the terminal, export-cleared; the buyer's carrier takes over.",
                 "« FCA terminal de Lyon, Incoterms® 2020 » : le vendeur apporte les palettes au terminal, dédouanées à l'export ; le transporteur de l'acheteur prend le relais.",
                 "«FCA محطة ليون، Incoterms® 2020»: البائع يجلب المنصات إلى المحطة مخلّصة للتصدير، ويتولى ناقل المشتري الباقي."),
    watch: tri("Always name the exact place: loading duties change between the seller's premises and another place. For containers, FCA fits better than FOB.",
               "Nommez toujours le lieu exact : les obligations de chargement changent selon que c'est chez le vendeur ou ailleurs. Pour les conteneurs, FCA convient mieux que FOB.",
               "حدّد المكان بدقة دائمًا: التزامات التحميل تختلف بين مقر البائع ومكان آخر. للحاويات، FCA أنسب من FOB."),
  },
  {
    code: "CPT", family: "any", name: tri("Carriage Paid To", "Port payé jusqu'à", "أجرة النقل مدفوعة إلى"),
    transport: "S", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods are handed to the first carrier — at departure, even though the seller pays carriage to the named destination.",
              "Quand les marchandises sont remises au premier transporteur — au départ, même si le vendeur paie le transport jusqu'à la destination désignée.",
              "عند تسليم البضاعة إلى الناقل الأول — عند الانطلاق، رغم أن البائع يدفع النقل إلى الوجهة المحددة."),
    summary: tri("The seller contracts and pays transport to the named destination and clears export. The buyer bears risk during carriage, insures if wanted, and clears import.",
                 "Le vendeur conclut et paie le transport jusqu'à la destination désignée et dédouane à l'export. L'acheteur supporte le risque pendant le transport, s'assure s'il le souhaite et dédouane à l'import.",
                 "البائع يتعاقد على النقل ويدفعه إلى الوجهة المحددة ويخلّص للتصدير. المشتري يتحمل المخاطرة أثناء النقل ويؤمّن إن أراد ويخلّص للاستيراد."),
    example: tri("“CPT Madrid, Incoterms® 2020”: the seller pays the truck to Madrid, but if goods are damaged on the road, the loss is the buyer's.",
                 "« CPT Madrid, Incoterms® 2020 » : le vendeur paie le camion jusqu'à Madrid, mais si la marchandise est abîmée en route, la perte est pour l'acheteur.",
                 "«CPT مدريد، Incoterms® 2020»: البائع يدفع الشاحنة إلى مدريد، لكن إن تضررت البضاعة في الطريق فالخسارة على المشتري."),
    watch: tri("Classic C-rule trap: “seller pays to destination” does NOT mean “seller bears risk to destination”.",
               "Piège classique des règles C : « le vendeur paie jusqu'à destination » ne veut PAS dire « le vendeur supporte le risque jusqu'à destination ».",
               "فخّ قواعد C الكلاسيكي: «البائع يدفع حتى الوجهة» لا يعني «البائع يتحمل المخاطرة حتى الوجهة»."),
  },
  {
    code: "CIP", family: "any", name: tri("Carriage and Insurance Paid To", "Port payé, assurance comprise jusqu'à", "أجرة النقل والتأمين مدفوعة إلى"),
    transport: "S", insurance: "S", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods are handed to the first carrier — at departure, as in CPT.",
              "Quand les marchandises sont remises au premier transporteur — au départ, comme en CPT.",
              "عند تسليم البضاعة إلى الناقل الأول — عند الانطلاق، كما في CPT."),
    summary: tri("Like CPT, plus the seller must insure the goods for the buyer's benefit: Institute Cargo Clauses (A) or similar “all risks” cover, at least 110% of the contract price.",
                 "Comme CPT, plus le vendeur doit assurer la marchandise au profit de l'acheteur : clauses (A) ou couverture « tous risques » similaire, au moins 110 % du prix du contrat.",
                 "مثل CPT، إضافة إلى وجوب تأمين البائع على البضاعة لمصلحة المشتري: بنود (A) أو تغطية «جميع المخاطر» مماثلة، 110٪ على الأقل من سعر العقد."),
    example: tri("“CIP Warsaw, Incoterms® 2020”: the seller pays transport and broad insurance to Warsaw; risk is the buyer's during the trip, but insured.",
                 "« CIP Varsovie, Incoterms® 2020 » : le vendeur paie le transport et une assurance étendue jusqu'à Varsovie ; le risque reste à l'acheteur pendant le trajet, mais il est assuré.",
                 "«CIP وارسو، Incoterms® 2020»: البائع يدفع النقل وتأمينًا واسعًا إلى وارسو؛ المخاطرة على المشتري أثناء الرحلة لكنها مؤمّنة."),
    watch: tri("CIP insurance (clauses A, broad) is stronger than CIF insurance (clauses C, minimum). Check insured value and currency.",
               "L'assurance CIP (clauses A, étendue) est plus forte que l'assurance CIF (clauses C, minimale). Vérifiez la valeur assurée et la devise.",
               "تأمين CIP (بنود A، واسع) أقوى من تأمين CIF (بنود C، حد أدنى). تحقق من القيمة المؤمّنة والعملة."),
  },
  {
    code: "DAP", family: "any", name: tri("Delivered at Place", "Rendu au lieu de destination", "التسليم في المكان"),
    transport: "S", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("At the named destination, goods at the buyer's disposal ready for unloading.",
              "À la destination désignée, marchandises à disposition de l'acheteur prêtes à décharger.",
              "في الوجهة المحددة، البضاعة تحت تصرف المشتري جاهزة للتفريغ."),
    summary: tri("The seller organises, pays and bears the risk of transport to the named destination (export/transit formalities included). The buyer unloads and clears import (duties/taxes).",
                 "Le vendeur organise, paie et supporte le risque du transport jusqu'à la destination désignée (formalités export/transit comprises). L'acheteur décharge et dédouane à l'import (droits et taxes).",
                 "البائع ينظّم النقل ويدفعه ويتحمل مخاطره حتى الوجهة المحددة (بما فيه إجراءات التصدير والعبور). المشتري يفرّغ ويخلّص للاستيراد (الرسوم والضرائب)."),
    example: tri("“DAP buyer's warehouse, Milan, Incoterms® 2020”: the seller's truck arrives in Milan; the buyer unloads and pays import duties if any.",
                 "« DAP entrepôt de l'acheteur, Milan, Incoterms® 2020 » : le camion du vendeur arrive à Milan ; l'acheteur décharge et paie les droits d'import éventuels.",
                 "«DAP مستودع المشتري، ميلانو، Incoterms® 2020»: تصل شاحنة البائع إلى ميلانو؛ المشتري يفرّغ ويدفع رسوم الاستيراد إن وجدت."),
    watch: tri("DAP ≠ DPU: in DAP unloading is the buyer's cost and risk. If the buyer clears import slowly, the truck waits at the seller's risk.",
               "DAP ≠ DPU : en DAP, le déchargement est pour l'acheteur (coût et risque). Si l'acheteur dédouane lentement, le camion attend au risque du vendeur.",
               "DAP ≠ DPU: في DAP التفريغ على المشتري كلفةً ومخاطرة. إن تأخر المشتري في التخليص انتظرَت الشاحنة على مخاطرة البائع."),
  },
  {
    code: "DPU", family: "any", name: tri("Delivered at Place Unloaded", "Rendu au lieu de destination déchargé", "التسليم في المكان مفرّغًا"),
    transport: "S", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "S",
    risk: tri("At the named destination, after the goods have been unloaded by the seller.",
              "À la destination désignée, après déchargement des marchandises par le vendeur.",
              "في الوجهة المحددة، بعد تفريغ البضاعة من طرف البائع."),
    summary: tri("Like DAP, but the seller also unloads at destination — the only Incoterm where unloading is the seller's obligation. The buyer clears import.",
                 "Comme DAP, mais le vendeur décharge aussi à destination — le seul Incoterm où le déchargement incombe au vendeur. L'acheteur dédouane à l'import.",
                 "مثل DAP، لكن البائع يفرّغ أيضًا في الوجهة — وهو الإنكوترم الوحيد الذي يكون فيه التفريغ التزام البائع. المشتري يخلّص للاستيراد."),
    example: tri("“DPU construction site, Lyon, Incoterms® 2020”: the seller delivers and unloads the pallets on site (tail lift or forklift).",
                 "« DPU chantier, Lyon, Incoterms® 2020 » : le vendeur livre et décharge les palettes sur place (hayon ou chariot élévateur).",
                 "«DPU موقع البناء، ليون، Incoterms® 2020»: البائع يسلّم المنصات ويفرّغها في الموقع."),
    watch: tri("Make sure the seller can actually unload there (equipment, access, safety). DPU replaced DAT in the 2020 version.",
               "Vérifiez que le vendeur peut réellement décharger à cet endroit (matériel, accès, sécurité). DPU a remplacé DAT dans la version 2020.",
               "تأكد أن البائع يستطيع التفريغ فعلًا في ذلك المكان (المعدات والوصول والسلامة). حلّ DPU محل DAT في نسخة 2020."),
  },
  {
    code: "DDP", family: "any", name: tri("Delivered Duty Paid", "Rendu droits acquittés", "التسليم مع دفع الرسوم"),
    transport: "S", insurance: "-", exportCustoms: "S", importCustoms: "S", unloading: "B",
    risk: tri("At the named destination, goods cleared for import and ready for unloading.",
              "À la destination désignée, marchandises dédouanées à l'import et prêtes à décharger.",
              "في الوجهة المحددة، البضاعة مخلّصة للاستيراد وجاهزة للتفريغ."),
    summary: tri("Maximum obligation for the seller: transport, risk, export AND import clearance, duties and taxes paid. The buyer only unloads.",
                 "Obligation maximale pour le vendeur : transport, risque, dédouanement export ET import, droits et taxes payés. L'acheteur décharge seulement.",
                 "الحد الأقصى لالتزام البائع: النقل والمخاطرة وتخليص التصدير والاستيراد ودفع الرسوم والضرائب. المشتري يفرّغ فقط."),
    example: tri("“DDP buyer's shop, Zurich, Incoterms® 2020”: the buyer receives the goods with Swiss import duties already paid by the seller.",
                 "« DDP magasin de l'acheteur, Zurich, Incoterms® 2020 » : l'acheteur reçoit la marchandise, droits d'import suisses déjà payés par le vendeur.",
                 "«DDP متجر المشتري، زيورخ، Incoterms® 2020»: يستلم المشتري البضاعة ورسوم الاستيراد السويسرية مدفوعة من البائع."),
    watch: tri("The seller must be able to act as importer (VAT, registrations). If not, DDP is dangerous — prefer DAP. Insurance is still not imposed by the rule.",
               "Le vendeur doit pouvoir agir comme importateur (TVA, enregistrements). Sinon DDP est dangereux — préférez DAP. L'assurance n'est toujours pas imposée par la règle.",
               "يجب أن يستطيع البائع العمل كمستورد (ضريبة القيمة المضافة والتسجيلات). وإلا فـDDP خطير — فضّل DAP. التأمين غير مفروض بالقاعدة."),
  },
  {
    code: "FAS", family: "sea", name: tri("Free Alongside Ship", "Franco le long du navire", "التسليم بجانب السفينة"),
    transport: "B", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods are placed alongside the vessel (quay or barge) at the named port of shipment.",
              "Quand les marchandises sont placées le long du navire (quai ou barge) au port d'embarquement désigné.",
              "عند وضع البضاعة بجانب السفينة (الرصيف أو صندل) في ميناء الشحن المحدد."),
    summary: tri("Sea/inland waterway only. The seller brings goods alongside the ship and clears export; the buyer loads on board and pays sea freight, insurance and import.",
                 "Maritime/fluvial uniquement. Le vendeur amène la marchandise le long du navire et dédouane à l'export ; l'acheteur charge à bord et paie le fret maritime, l'assurance et l'import.",
                 "بحري/نهري فقط. البائع يجلب البضاعة بجانب السفينة ويخلّص للتصدير؛ المشتري يحمّل على متنها ويدفع الشحن البحري والتأمين والاستيراد."),
    example: tri("“FAS Port of Le Havre, Incoterms® 2020” for bulk grain loaded by the ship's equipment.",
                 "« FAS port du Havre, Incoterms® 2020 » pour du grain en vrac chargé par les équipements du navire.",
                 "«FAS ميناء لوهافر، Incoterms® 2020» لحبوب سائبة تُحمّل بمعدات السفينة."),
    watch: tri("Rarely suitable for containers (handed to a terminal long before the ship): use FCA instead.",
               "Rarement adapté aux conteneurs (remise au terminal bien avant le navire) : utilisez FCA.",
               "نادرًا ما يناسب الحاويات (تُسلّم للمحطة قبل السفينة بكثير): استخدم FCA."),
  },
  {
    code: "FOB", family: "sea", name: tri("Free On Board", "Franco à bord", "التسليم على متن السفينة"),
    transport: "B", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods are on board the vessel nominated by the buyer at the named port of shipment.",
              "Quand les marchandises sont à bord du navire désigné par l'acheteur au port d'embarquement convenu.",
              "عندما تكون البضاعة على متن السفينة التي يعيّنها المشتري في ميناء الشحن المحدد."),
    summary: tri("Sea/inland waterway only. The seller delivers on board and clears export; the buyer contracts and pays sea freight, insurance and import formalities.",
                 "Maritime/fluvial uniquement. Le vendeur livre à bord et dédouane à l'export ; l'acheteur conclut et paie le fret maritime, l'assurance et les formalités d'import.",
                 "بحري/نهري فقط. البائع يسلّم على متن السفينة ويخلّص للتصدير؛ المشتري يتعاقد على الشحن البحري ويدفعه مع التأمين وإجراءات الاستيراد."),
    example: tri("“FOB Marseille, Incoterms® 2020”: once the pallets are on board in Marseille, risk and costs pass to the buyer.",
                 "« FOB Marseille, Incoterms® 2020 » : une fois les palettes à bord à Marseille, risque et coûts passent à l'acheteur.",
                 "«FOB مرسيليا، Incoterms® 2020»: بمجرد صعود المنصات على متن السفينة في مرسيليا تنتقل المخاطرة والكلف إلى المشتري."),
    watch: tri("Very common mistake: FOB for containerised goods handed over at a terminal. Risk then transfers after the real handover — FCA is the correct rule.",
               "Erreur très fréquente : FOB pour des conteneurs remis à un terminal. Le risque passe alors après la remise réelle — la bonne règle est FCA.",
               "خطأ شائع جدًا: FOB لحاويات تُسلّم في محطة. تنتقل المخاطرة بعد التسليم الفعلي — القاعدة الصحيحة هي FCA."),
  },
  {
    code: "CFR", family: "sea", name: tri("Cost and Freight", "Coût et fret", "الكلفة والشحن"),
    transport: "S", insurance: "-", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods are on board the vessel at the port of shipment — although the seller pays freight to the named destination port.",
              "Quand les marchandises sont à bord du navire au port d'embarquement — même si le vendeur paie le fret jusqu'au port de destination désigné.",
              "عندما تكون البضاعة على متن السفينة في ميناء الشحن — رغم أن البائع يدفع الشحن إلى ميناء الوجهة المحدد."),
    summary: tri("Sea/inland waterway only. The seller pays sea freight to the destination port and clears export; the buyer bears risk during the voyage, insures if wanted, and clears import.",
                 "Maritime/fluvial uniquement. Le vendeur paie le fret maritime jusqu'au port de destination et dédouane à l'export ; l'acheteur supporte le risque pendant le voyage, s'assure s'il le souhaite et dédouane à l'import.",
                 "بحري/نهري فقط. البائع يدفع الشحن البحري إلى ميناء الوجهة ويخلّص للتصدير؛ المشتري يتحمل مخاطرة الرحلة ويؤمّن إن أراد ويخلّص للاستيراد."),
    example: tri("“CFR Port of Montreal, Incoterms® 2020”: freight to Montreal is in the price, but a loss at sea is the buyer's problem.",
                 "« CFR port de Montréal, Incoterms® 2020 » : le fret jusqu'à Montréal est dans le prix, mais une perte en mer est le problème de l'acheteur.",
                 "«CFR ميناء مونتريال، Incoterms® 2020»: الشحن إلى مونتريال داخل السعر، لكن الخسارة في البحر مشكلة المشتري."),
    watch: tri("Same C-rule trap as CPT, at sea. Unloading costs depend on the freight contract — check what the carrier includes.",
               "Même piège des règles C, en mer. Les frais de déchargement dépendent du contrat de fret — vérifiez ce que le transporteur inclut.",
               "فخ قواعد C نفسه في البحر. كلف التفريغ تعتمد على عقد الشحن — تحقق مما يشمله الناقل."),
  },
  {
    code: "CIF", family: "sea", name: tri("Cost, Insurance and Freight", "Coût, assurance et fret", "الكلفة والتأمين والشحن"),
    transport: "S", insurance: "S", exportCustoms: "S", importCustoms: "B", unloading: "B",
    risk: tri("When goods are on board the vessel at the port of shipment, as in CFR.",
              "Quand les marchandises sont à bord du navire au port d'embarquement, comme en CFR.",
              "عندما تكون البضاعة على متن السفينة في ميناء الشحن، كما في CFR."),
    summary: tri("Sea/inland waterway only. Like CFR, plus the seller takes out minimum insurance for the buyer: Institute Cargo Clauses (C), at least 110% of the contract price.",
                 "Maritime/fluvial uniquement. Comme CFR, plus le vendeur souscrit une assurance minimale au profit de l'acheteur : clauses (C), au moins 110 % du prix du contrat.",
                 "بحري/نهري فقط. مثل CFR، إضافة إلى تأمين أدنى من البائع لمصلحة المشتري: بنود (C)، 110٪ على الأقل من سعر العقد."),
    example: tri("“CIF Port of Dakar, Incoterms® 2020”: price includes freight and basic insurance to Dakar; import duties in Senegal are the buyer's.",
                 "« CIF port de Dakar, Incoterms® 2020 » : le prix comprend fret et assurance de base jusqu'à Dakar ; les droits d'import au Sénégal sont pour l'acheteur.",
                 "«CIF ميناء داكار، Incoterms® 2020»: يشمل السعر الشحن والتأمين الأساسي إلى داكار؛ رسوم الاستيراد في السنغال على المشتري."),
    watch: tri("CIF insurance is minimum cover (clauses C: major casualties only). For fragile/high-value goods, agree clauses (A) or use CIP.",
               "L'assurance CIF est une couverture minimale (clauses C : gros sinistres seulement). Pour du fragile/cher, convenez des clauses (A) ou utilisez CIP.",
               "تأمين CIF تغطية دنيا (بنود C: الحوادث الكبرى فقط). للبضائع الهشة/الغالية اتفق على بنود (A) أو استخدم CIP."),
  },
];

const MISTAKES: { title: Tri; text: Tri }[] = [
  { title: tri("Forgetting the named place and version", "Oublier le lieu désigné et la version", "نسيان المكان المحدد والنسخة"),
    text: tri("Write e.g. “FCA Lyon terminal, Incoterms® 2020”. “FCA France” or just “FOB” leaves the delivery point — and risk transfer — unclear.",
              "Écrivez par ex. « FCA terminal de Lyon, Incoterms® 2020 ». « FCA France » ou simplement « FOB » laisse le point de livraison — et le transfert de risque — flou.",
              "اكتب مثلًا «FCA محطة ليون، Incoterms® 2020». «FCA فرنسا» أو «FOB» فقط يترك نقطة التسليم ونقل المخاطرة غامضين.") },
  { title: tri("Confusing cost and risk (C-rules)", "Confondre coût et risque (règles C)", "الخلط بين الكلفة والمخاطرة (قواعد C)"),
    text: tri("In CPT, CIP, CFR and CIF the seller pays transport to destination but risk transfers at departure. The buyer needs insurance even though “transport is paid”.",
              "En CPT, CIP, CFR et CIF, le vendeur paie le transport jusqu'à destination mais le risque passe au départ. L'acheteur a besoin d'une assurance même si « le transport est payé ».",
              "في CPT وCIP وCFR وCIF يدفع البائع النقل حتى الوجهة لكن المخاطرة تنتقل عند الانطلاق. يحتاج المشتري تأمينًا رغم أن «النقل مدفوع».") },
  { title: tri("FOB/FAS/CFR/CIF for containers, road or air", "FOB/FAS/CFR/CIF pour conteneurs, route ou aérien", "FOB/FAS/CFR/CIF للحاويات أو الطريق أو الجوي"),
    text: tri("These 4 rules are sea/inland-waterway only. For containers handed to a terminal, road or air freight, use FCA, CPT or CIP.",
              "Ces 4 règles sont réservées au maritime/fluvial. Pour des conteneurs remis à un terminal, la route ou l'aérien, utilisez FCA, CPT ou CIP.",
              "هذه القواعد الأربع للبحري/النهري فقط. للحاويات المسلّمة لمحطة أو النقل البري أو الجوي استخدم FCA أو CPT أو CIP.") },
  { title: tri("EXW/DDP without checking customs ability", "EXW/DDP sans vérifier la capacité douanière", "EXW/DDP دون التحقق من القدرة الجمركية"),
    text: tri("EXW makes the buyer export-clear in the seller's country; DDP makes the seller import-clear (VAT/duties) in the buyer's country. If that party cannot do it, choose FCA or DAP.",
              "EXW fait dédouaner l'acheteur à l'export dans le pays du vendeur ; DDP fait dédouaner le vendeur à l'import (TVA/droits) dans le pays de l'acheteur. Si cette partie ne peut pas le faire, choisissez FCA ou DAP.",
              "EXW يجعل المشتري يخلّص للتصدير في بلد البائع؛ وDDP يجعل البائع يخلّص للاستيراد ويدفع الضرائب في بلد المشتري. إن تعذّر ذلك اختر FCA أو DAP.") },
  { title: tri("Assuming insurance is included everywhere", "Croire que l'assurance est incluse partout", "افتراض أن التأمين مشمول دائمًا"),
    text: tri("Only CIP and CIF oblige the seller to insure (CIP: clauses A, broad; CIF: clauses C, minimum). Elsewhere, whoever bears the risk should insure.",
              "Seuls CIP et CIF obligent le vendeur à assurer (CIP : clauses A, étendue ; CIF : clauses C, minimale). Ailleurs, celui qui supporte le risque devrait s'assurer.",
              "فقط CIP وCIF يلزمان البائع بالتأمين (CIP: بنود A واسعة؛ CIF: بنود C دنيا). في غيرهما ينبغي لمن يتحمل المخاطرة أن يؤمّن.") },
  { title: tri("Expecting Incoterms to settle everything", "Attendre des Incoterms qu'ils règlent tout", "توقّع أن تحسم الإنكوترمز كل شيء"),
    text: tri("Incoterms cover delivery, risk, transport/customs tasks and costs — not price, payment terms, ownership transfer or product conformity. Put those in the sales contract.",
              "Les Incoterms couvrent la livraison, le risque, les tâches transport/douane et les coûts — pas le prix, le paiement, le transfert de propriété ni la conformité du produit. Mettez cela dans le contrat de vente.",
              "تغطي الإنكوترمز التسليم والمخاطرة ومهام النقل/الجمارك والكلف — لا السعر ولا الدفع ولا نقل الملكية ولا مطابقة المنتج. ضع ذلك في عقد البيع.") },
];

export default function Incoterms() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, tri(en, fr, ar));
  const [filter, setFilter] = useState<"all" | "any" | "sea">("all");
  const [selected, setSelected] = useState<string>("FCA");
  const [simMode, setSimMode] = useState<SimMode>("road");
  const [simPlace, setSimPlace] = useState<SimPlace>(() => lieuConvennu("FCA"));
  // Choosing a rule moves the "lieu convenu" to that rule's natural
  // place (DDP = destination, EXW = seller's premises, FOB = port…).
  // It stays editable afterwards.
  const selectRule = (code: string) => { setSelected(code); setSimPlace(lieuConvennu(code)); };

  const visible = INCOTERMS.filter(i => filter === "all" || i.family === filter);
  const current = INCOTERMS.find(i => i.code === selected) ?? INCOTERMS[0];

  const whoLabel = (w: Who) => (w === "S" ? pick(lang, SELLER) : w === "B" ? pick(lang, BUYER) : pick(lang, NONE));
  const whoChip = (w: Who) =>
    w === "S" ? "bg-[#1e3a8a] text-white"
    : w === "B" ? "bg-[#f39c12] text-[#0f172a]"
    : "bg-[#e2e8f0] text-[#4b5563] dark:bg-[#334155] dark:text-[#cbd5e1]";

  const rows: { label: Tri; short: Tri; get: (i: Incoterm) => Who }[] = [
    { label: tri("Organises & pays main transport", "Organise et paie le transport principal", "ينظّم النقل الرئيسي ويدفعه"), short: tri("Transport", "Transport", "النقل"), get: i => i.transport },
    { label: tri("Must insure the goods", "Doit assurer la marchandise", "يجب أن يؤمّن على البضاعة"), short: tri("Insurance", "Assurance", "التأمين"), get: i => i.insurance },
    { label: tri("Export customs", "Douane export", "جمارك التصدير"), short: tri("Export", "Export", "التصدير"), get: i => i.exportCustoms },
    { label: tri("Import customs + duties/taxes", "Douane import + droits/taxes", "جمارك الاستيراد + الرسوم/الضرائب"), short: tri("Import", "Import", "الاستيراد"), get: i => i.importCustoms },
    { label: tri("Unloading at destination", "Déchargement à destination", "التفريغ في الوجهة"), short: tri("Unloading", "Déchargement", "التفريغ"), get: i => i.unloading },
  ];

  const cardCls = "rounded-3xl bg-[#ffffff] ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1e3a8a] text-white">
          <Scale className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-3xl font-bold text-[#0f172a] dark:text-[#f8fafc]">Incoterms® 2020</h1>
          <p className="mt-1 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">
            {L("The 11 ICC rules that say, in a sale contract, who organises and pays transport, insurance and customs — and where risk passes from seller to buyer. Always write rule + named place + version, e.g. “DAP Lyon, Incoterms® 2020”.",
               "Les 11 règles de la CCI qui disent, dans un contrat de vente, qui organise et paie le transport, l'assurance et la douane — et où le risque passe du vendeur à l'acheteur. Écrivez toujours règle + lieu désigné + version, ex. « DAP Lyon, Incoterms® 2020 ».",
               "قواعد غرفة التجارة الدولية الـ11 التي تحدد في عقد البيع من ينظّم النقل والتأمين والجمارك ويدفعها — وأين تنتقل المخاطرة من البائع إلى المشتري. اكتب دائمًا القاعدة + المكان المحدد + النسخة، مثل «DAP ليون، Incoterms® 2020».")}
          </p>
        </div>
      </div>

      {/* Comparison table */}
      <div className={`${cardCls} mt-8 overflow-hidden`}>
        <div className="border-b border-[#e2e8f0] px-6 py-4 dark:border-[#334155]">
          <h2 className="font-bold">{L("Incoterms table — all 11 rules (2020)", "Table des Incoterms — les 11 règles (2020)", "جدول الإنكوترمز — القواعد الـ11 (2020)")}</h2>
          <p className="mt-1 text-xs text-[#64748b] dark:text-[#cbd5e1]">
            {L("Scroll sideways on mobile. Tap a code for the full explanation, example and risk point.",
               "Faites défiler horizontalement sur mobile. Touchez un code pour l'explication complète, l'exemple et le point de risque.",
               "مرّر أفقيًا على الهاتف. اضغط رمزًا للشرح الكامل والمثال ونقطة المخاطرة.")}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: 980 }}>
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#ffffff] dark:border-[#334155] dark:bg-[#0f1117]">
                <th className="sticky left-0 bg-[#ffffff] px-4 py-3 text-left font-bold dark:bg-[#0f1117]">{L("Responsibility", "Responsabilité", "المسؤولية")}</th>
                {INCOTERMS.map(i => (
                  <th key={i.code} className="px-2 py-3 text-center">
                    <button onClick={() => selectRule(i.code)}
                      className={`rounded-lg px-3 py-1.5 font-black text-white ${i.family === "sea" ? "bg-[#162c66]" : "bg-[#1e3a8a]"} ${selected === i.code ? "ring-2 ring-[#0f172a] dark:ring-[#f8fafc]" : ""}`}>
                      {i.code}
                    </button>
                    <span className="mt-1 block text-[10px] font-semibold text-[#64748b] dark:text-[#cbd5e1]">
                      {i.family === "sea" ? L("sea", "mer", "بحري") : L("any mode", "tous modes", "كل الوسائل")}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.label.en} className="border-b border-[#e2e8f0]/70 dark:border-[#334155]/70">
                  <td className="sticky left-0 bg-[#ffffff] px-4 py-3 font-medium dark:bg-[#1e293b]">{pick(lang, r.label)}</td>
                  {INCOTERMS.map(i => (
                    <td key={i.code} className="px-2 py-3 text-center">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${whoChip(r.get(i))}`}>
                        {r.get(i) === "-" ? "—" : whoLabel(r.get(i))}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="sticky left-0 bg-[#ffffff] px-4 py-3 font-medium dark:bg-[#1e293b]">{L("Risk transfers", "Transfert de risque", "انتقال المخاطرة")}</td>
                {INCOTERMS.map(i => (
                  <td key={i.code} className="max-w-[140px] px-2 py-3 text-center align-top text-[11px] leading-snug text-[#4b5563] dark:text-[#cbd5e1]">
                    {pick(lang, i.risk).split(".")[0]}.
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>


      <IncotermsChain selected={selected} onSelect={selectRule} />

      {/* Two families */}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {([
          { family: "any" as const, icon: <Globe2 className="h-5 w-5 text-[#162c66]" />,
            title: L("Any mode of transport (7)", "Tous modes de transport (7)", "كل وسائل النقل (7)"),
            text: L("Road, rail, air, sea and multimodal — including containerised sea freight.",
                    "Route, rail, aérien, mer et multimodal — y compris le maritime conteneurisé.",
                    "الطريق والسكك والجوي والبحري ومتعدد الوسائط — بما فيه الشحن البحري بالحاويات.") },
          { family: "sea" as const, icon: <Ship className="h-5 w-5 text-[#162c66]" />,
            title: L("Sea & inland waterway only (4)", "Maritime et fluvial uniquement (4)", "البحري والنهري فقط (4)"),
            text: L("Delivery/risk point is on the quay or on board the vessel. Not for road, air or terminal handovers.",
                    "Le point de livraison/risque est sur le quai ou à bord du navire. Pas pour la route, l'aérien ou les remises en terminal.",
                    "نقطة التسليم/المخاطرة على الرصيف أو على متن السفينة. ليست للطريق أو الجوي أو التسليم في المحطات.") },
        ]).map(f => (
          <div key={f.family} className={`${cardCls} p-5`}>
            <h2 className="flex items-center gap-2 font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">{f.icon}{f.title}</h2>
            <p className="mt-1 text-sm text-[#4b5563] dark:text-[#cbd5e1]">{f.text}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {INCOTERMS.filter(i => i.family === f.family).map(i => (
                <button key={i.code} onClick={() => selectRule(i.code)}
                  className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${selected === i.code
                    ? (f.family === "sea" ? "bg-[#162c66] text-white" : "bg-[#1e3a8a] text-white")
                    : "bg-[#e6f0ff] text-[#0f172a] hover:ring-1 hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:text-[#f8fafc]"}`}>
                  {i.code}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Filter + legend */}
      <div className="mt-8 flex flex-wrap items-center gap-2" role="tablist" aria-label="Incoterms">
        {([
          ["all", L("All 11", "Les 11", "الـ11 كلها")],
          ["any", L("Any mode (7)", "Tous modes (7)", "كل الوسائل (7)")],
          ["sea", L("Sea only (4)", "Maritime uniquement (4)", "البحري فقط (4)")],
        ] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${filter === key
              ? "bg-[#1e3a8a] text-white dark:bg-[#2f54b8]"
              : "bg-[#ffffff] text-[#0f172a] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:text-[#f8fafc] dark:ring-[#334155]"}`}>
            {label}
          </button>
        ))}
        <span className="ml-auto flex flex-wrap items-center gap-3 text-xs font-semibold text-[#4b5563] dark:text-[#cbd5e1]">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#1e3a8a]" />{pick(lang, SELLER)}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#f39c12]" />{pick(lang, BUYER)}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#e2e8f0]" />{pick(lang, NONE)}</span>
        </span>
      </div>

      {/* Cards */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map(i => (
          <button key={i.code} onClick={() => selectRule(i.code)} aria-pressed={selected === i.code}
            className={`${cardCls} p-5 text-left transition hover:-translate-y-0.5 ${selected === i.code ? "ring-2 ring-[#1e3a8a] dark:ring-[#f4c06a]" : ""}`}>
            <span className="flex items-center gap-3">
              <span className={`flex h-11 w-14 items-center justify-center rounded-xl font-black text-white ${i.family === "sea" ? "bg-[#162c66]" : "bg-[#1e3a8a]"}`}>{i.code}</span>
              <span>
                <strong className="block">{pick(lang, i.name)}</strong>
                <span className="flex items-center gap-1 text-xs font-semibold text-[#64748b] dark:text-[#cbd5e1]">
                  {i.family === "sea" ? <Anchor className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}
                  {i.family === "sea" ? L("Sea / waterway only", "Maritime/fluvial uniquement", "بحري/نهري فقط") : L("Any mode", "Tous modes", "كل الوسائل")}
                </span>
              </span>
            </span>
            <span className="mt-3 block text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{pick(lang, i.summary)}</span>
            <span className="mt-3 flex flex-wrap gap-1.5">
              {rows.map(r => (
                <span key={r.label.en} title={pick(lang, r.label)} className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${whoChip(r.get(i))}`}>
                  {pick(lang, r.short)}: {r.get(i) === "-" ? "—" : whoLabel(r.get(i))}
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>

      {/* Selected detail */}
      <article className={`${cardCls} mt-6 overflow-hidden`}>
        <div className={`flex flex-wrap items-center gap-4 px-6 py-5 text-white ${current.family === "sea" ? "bg-[#162c66]" : "bg-[#1e3a8a]"}`}>
          <span className="flex h-16 w-20 items-center justify-center rounded-2xl bg-white/20 text-2xl font-black">{current.code}</span>
          <div>
            <h2 className="text-2xl font-black">{current.code} — {pick(lang, current.name)}</h2>
            <p className="text-sm text-white/85">
              {current.family === "sea" ? L("Sea & inland waterway only", "Maritime et fluvial uniquement", "البحري والنهري فقط") : L("Any mode of transport", "Tous modes de transport", "كل وسائل النقل")}
              {" · "}Incoterms® 2020
            </p>
          </div>
        </div>
        <div className="grid gap-6 p-6 lg:grid-cols-2">
          <div>
            <p className="leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{pick(lang, current.summary)}</p>
            <p className="mt-4 rounded-2xl bg-[#e6f0ff]/70 p-4 text-sm leading-relaxed ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
              <strong className="text-[#9a6206] dark:text-[#f4c06a]">{L("Risk transfers:", "Transfert de risque :", "انتقال المخاطرة:")}</strong>{" "}
              {pick(lang, current.risk)}
            </p>
            <p className="mt-4 flex gap-2 text-sm leading-relaxed">
              <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-[#1e3a8a] dark:text-[#f4c06a]" />
              <span><strong>{L("Example:", "Exemple :", "مثال:")}</strong> {pick(lang, current.example)}</span>
            </p>
            <p className="mt-3 flex gap-2 text-sm leading-relaxed">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#162c66]" />
              <span><strong>{L("Watch out:", "Attention :", "انتبه:")}</strong> {pick(lang, current.watch)}</span>
            </p>
          </div>
          <div>
            <h3 className="font-bold">{L("Who does what?", "Qui fait quoi ?", "من يفعل ماذا؟")}</h3>
            <ul className="mt-3 space-y-2">
              {rows.map(r => (
                <li key={r.label.en} className="flex items-center justify-between gap-3 rounded-xl bg-[#ffffff] px-4 py-3 text-sm ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
                  <span className="font-medium">{pick(lang, r.label)}</span>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${whoChip(r.get(current))}`}>{whoLabel(r.get(current))}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">
              {L("“Not imposed” means the rule obliges neither party — agree it explicitly in the contract (especially insurance and unloading).",
                 "« Non imposée » signifie que la règle n'oblige aucune partie — convenez-en explicitement dans le contrat (surtout l'assurance et le déchargement).",
                 "«غير مفروضة» تعني أن القاعدة لا تلزم أي طرف — اتفقا عليها صراحة في العقد (خاصة التأمين والتفريغ).")}
            </p>
          </div>
        </div>
      </article>


      {/* Simulator */}
      <section className={`${cardCls} mt-6 p-6`} aria-label={L("Incoterms simulator", "Simulateur Incoterms", "محاكي الإنكوترمز")}>
        <h2 className="text-2xl font-bold">{L("Simulator: who does what?", "Simulateur : qui fait quoi ?", "المحاكي: من يفعل ماذا؟")}</h2>
        <p className="mt-2 text-sm text-[#4b5563] dark:text-[#cbd5e1]">{L("Choose a rule above, then a transport context. The chain shows seller (blue), buyer (gold) and not imposed (beige).", "Choisissez une règle ci-dessus, puis un contexte de transport. La chaîne montre vendeur (bleu), acheteur (doré) et non imposé (beige).", "اختر قاعدة أعلاه ثم سياق نقل. تُظهر السلسلة البائع (أزرق) والمشتري (ذهبي) وغير المفروض (بيج).")}</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-bold">{L("Rule", "Règle", "القاعدة")}
            <select value={selected} onChange={e=>selectRule(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-[#ffffff] px-4 py-3 dark:border-[#334155] dark:bg-[#0f1117]">
              {INCOTERMS.map(i=><option key={i.code} value={i.code}>{i.code} — {pick(lang,i.name)}</option>)}
            </select></label>
          <label className="text-sm font-bold">{L("Transport context", "Contexte de transport", "سياق النقل")}
            <select value={simMode} onChange={e=>setSimMode(e.target.value as SimMode)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-[#ffffff] px-4 py-3 dark:border-[#334155] dark:bg-[#0f1117]">
              <option value="road">{L("Road / rail / air", "Route / rail / aérien", "طريق / سكك / جوي")}</option>
              <option value="container">{L("Containerised sea freight", "Maritime conteneurisé", "شحن بحري بالحاويات")}</option>
              <option value="bulk">{L("Bulk / conventional sea freight", "Vrac / maritime conventionnel", "سائب / بحري تقليدي")}</option>
              <option value="multimodal">{L("Multimodal", "Multimodal", "متعدد الوسائط")}</option>
            </select></label>
          <label className="text-sm font-bold">{L("Agreed place (lieu convenu) — follows the rule, editable", "Lieu convenu — suit la règle, modifiable", "المكان المتفق عليه — يتبع القاعدة وقابل للتعديل")}
            <select value={simPlace} onChange={e=>setSimPlace(e.target.value as SimPlace)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-[#ffffff] px-4 py-3 dark:border-[#334155] dark:bg-[#0f1117]">
              <option value="seller">{L("Seller's premises", "Locaux du vendeur", "مقر البائع")}</option>
              <option value="terminal">{L("Terminal / carrier depot", "Terminal / dépôt transporteur", "محطة / مستودع الناقل")}</option>
              <option value="port">{L("Port of shipment", "Port d'embarquement", "ميناء الشحن")}</option>
              <option value="destination">{L("Named destination", "Destination désignée", "الوجهة المحددة")}</option>
            </select></label>
        </div>
        {(() => {
          const warn = contextWarning(current.code, simMode, simPlace);
          if (!warn) return null;
          const msg = warn === "sea-rule-non-maritime"
            ? L(`Warning: ${current.code} is a maritime-only rule (FAS/FOB/CFR/CIF) and this context is not maritime. For road/rail/air/multimodal, prefer FCA, CPT or CIP.`,
                `Attention : ${current.code} est une règle maritime uniquement (FAS/FOB/CFR/CIF) et ce contexte n'est pas maritime. Pour route/rail/aérien/multimodal, préférez FCA, CPT ou CIP.`,
                `تحذير: ${current.code} قاعدة بحرية فقط وهذا السياق ليس بحريًا. فضّل FCA أو CPT أو CIP.`)
            : warn === "sea-rule-container"
            ? L(`Warning: ${current.code} with containerised sea freight — the goods are handed over at a terminal, not on board. FCA, CPT or CIP transfer risk at the real handover.`,
                `Attention : ${current.code} en maritime conteneurisé — la remise se fait au terminal, pas à bord. FCA, CPT ou CIP font passer le risque à la remise réelle.`,
                `تحذير: ${current.code} مع حاويات بحرية — التسليم في المحطة لا على متن السفينة. فضّل FCA أو CPT أو CIP.`)
            : L(`Check the agreed place: for ${current.code} it does not match the rule's natural place (${lieuConvennu(current.code)}). Name the exact place in the contract.`,
                `Vérifiez le lieu convenu : pour ${current.code}, il ne correspond pas au lieu naturel de la règle. Nommez le lieu exact dans le contrat.`,
                `تحقق من المكان المتفق عليه: لا يطابق المكان الطبيعي لقاعدة ${current.code}.`);
          return (
            <p role="alert" className="mt-4 flex gap-2 rounded-2xl bg-[#162c66]/10 p-4 text-sm font-semibold text-[#9a6206] ring-1 ring-[#162c66]/40 dark:text-[#f9d9a0]">
              <AlertTriangle className="h-5 w-5 shrink-0" />{msg}
            </p>
          );
        })()}
        <p className="mt-3 text-sm text-[#4b5563] dark:text-[#cbd5e1]">
          {L("Agreed place for this rule:", "Lieu convenu pour cette règle :", "المكان المتفق عليه لهذه القاعدة:")}{" "}
          <strong>« {current.code} — {simPlace === "seller" ? L("seller's premises", "locaux du vendeur", "مقر البائع") : simPlace === "terminal" ? L("terminal / carrier depot", "terminal / dépôt transporteur", "محطة / مستودع الناقل") : simPlace === "port" ? L("port of shipment", "port d'embarquement", "ميناء الشحن") : L("named destination", "destination désignée", "الوجهة المحددة")}, Incoterms® 2020 »</strong>
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-6">
          {[
            {label:L("Loading / handover","Chargement / remise","التحميل / التسليم"),who:(current.code==="EXW"||current.code==="FAS"||(current.code==="FCA"&&simPlace!=="seller")?"B":"S") as Who},
            {label:L("Export customs","Douane export","جمارك التصدير"),who:current.exportCustoms},
            {label:L("Main transport","Transport principal","النقل الرئيسي"),who:current.transport},
            {label:L("Insurance obligation","Obligation d'assurance","التزام التأمين"),who:current.insurance},
            {label:L("Import customs + duties","Douane import + droits","جمارك الاستيراد + الرسوم"),who:current.importCustoms},
            {label:L("Unloading","Déchargement","التفريغ"),who:current.unloading},
          ].map((step,i)=>(
            <div key={step.label} className="relative rounded-2xl bg-[#ffffff] p-4 text-center ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
              <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#0f172a] text-sm font-black text-[#e6f0ff]">{i+1}</span>
              <p className="mt-3 min-h-10 text-sm font-bold leading-tight">{step.label}</p>
              <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${whoChip(step.who)}`}>{whoLabel(step.who)}</span>
              {i<5&&<span className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 text-xl font-black text-[#162c66] md:block" aria-hidden>›</span>}
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <p className="rounded-2xl bg-[#1e3a8a]/10 p-4 text-sm ring-1 ring-[#1e3a8a]/25"><strong>{L("Risk point","Point de risque","نقطة المخاطرة")} :</strong> {pick(lang,current.risk)}</p>
          <p className="rounded-2xl bg-[#e6f0ff]/70 p-4 text-sm ring-1 ring-[#e2e8f0] dark:bg-[#0f1117]"><strong>{L("Example","Exemple","مثال")} :</strong> {pick(lang,current.example)}</p>
          <p className="rounded-2xl bg-[#162c66]/10 p-4 text-sm ring-1 ring-[#162c66]/30"><strong>{L("Warning","Attention","تحذير")} :</strong> {pick(lang,current.watch)}</p>
        </div>
      </section>

      {/* Common mistakes */}
      <h2 className="mt-10 flex items-center gap-2 text-2xl font-bold">
        <AlertTriangle className="h-6 w-6 text-[#162c66]" />
        {L("Common mistakes", "Erreurs fréquentes", "أخطاء شائعة")}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MISTAKES.map(m => (
          <article key={m.title.en} className={`${cardCls} p-5`}>
            <h3 className="font-bold text-[#1e3a8a] dark:text-[#e6f0ff]">{pick(lang, m.title)}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{pick(lang, m.text)}</p>
          </article>
        ))}
      </div>

      <p className="mt-8 text-xs text-[#64748b] dark:text-[#cbd5e1]">
        {L("Simplified summary — not legal advice. Incoterms® is a trademark of the International Chamber of Commerce (ICC); the official text is “Incoterms® 2020”.",
           "Résumé simplifié — pas un avis juridique. Incoterms® est une marque de la Chambre de commerce internationale (CCI) ; le texte officiel est « Incoterms® 2020 ».",
           "ملخص مبسط — ليس استشارة قانونية. Incoterms® علامة لغرفة التجارة الدولية؛ النص الرسمي هو «Incoterms® 2020».")}
      </p>
    </div>
  );
}
