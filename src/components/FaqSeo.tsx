import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Reveal } from "@/components/Alive";

type Lang = "en" | "fr" | "ar";
const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

// Visible FAQ answering the real questions Bac Pro transport students type
// into search engines. Answers are short; each one links to the tool or
// section that goes further. The French text mirrors the FAQPage JSON-LD
// in index.html — keep the two in sync when editing.
const FAQ: {
  q: [string, string, string];
  a: [string, string, string];
  href: string;
  link: [string, string, string];
}[] = [
  {
    q: ["What is an Incoterm, simply?",
        "Qu'est-ce qu'un Incoterm, simplement ?",
        "ما هو الإنكوترم ببساطة؟"],
    a: ["An Incoterm is an international rule that says, in a sales contract, who pays for transport, who handles customs, and when the risk passes from seller to buyer. There are 11 Incoterms 2020, from EXW to DDP.",
        "Un Incoterm est une règle internationale qui précise, dans un contrat de vente, qui paie le transport, qui s'occupe de la douane et à quel moment le risque passe du vendeur à l'acheteur. Il existe 11 Incoterms 2020, de EXW à DDP.",
        "الإنكوترم قاعدة دولية تحدد في عقد البيع من يدفع النقل ومن يتولى الجمارك ومتى تنتقل المخاطرة من البائع إلى المشتري. توجد 11 قاعدة إنكوترمز 2020 من EXW إلى DDP."],
    href: "/transport?section=incoterms#transport-incoterms",
    link: ["Incoterms 2020 table", "Tableau des Incoterms 2020", "جدول إنكوترمز 2020"],
  },
  {
    q: ["How long can a truck driver drive before a break?",
        "Combien de temps un chauffeur routier peut-il conduire avant une pause ?",
        "كم يستطيع سائق الشاحنة القيادة قبل الاستراحة؟"],
    a: ["After 4 h 30 of driving, a break of at least 45 minutes is required. It can be split into 15 minutes then 30 minutes, in that order. Daily driving is limited to 9 hours, extendable to 10 hours twice a week.",
        "Après 4 h 30 de conduite, une pause d'au moins 45 minutes est obligatoire. Elle peut être fractionnée en 15 minutes puis 30 minutes, dans cet ordre. La conduite journalière est limitée à 9 heures, prolongeable à 10 heures deux fois par semaine.",
        "بعد 4 ساعات و30 دقيقة قيادة، الاستراحة 45 دقيقة على الأقل إلزامية، ويمكن تقسيمها 15 ثم 30 دقيقة بهذا الترتيب. القيادة اليومية حدها 9 ساعات، وتمتد إلى 10 ساعات مرتين بالأسبوع."],
    href: "/transport?section=chauffeur",
    link: ["Driver times planner", "Planifier les temps du chauffeur", "تخطيط أوقات السائق"],
  },
  {
    q: ["What is a CMR document used for?",
        "À quoi sert le document CMR ?",
        "ما فائدة وثيقة CMR؟"],
    a: ["The CMR consignment note is the contract for international road transport. It proves the carrier took charge of the goods and describes them. At delivery, any damage must be written on it as precise reservations before signing.",
        "La lettre de voiture CMR est le contrat du transport routier international. Elle prouve la prise en charge de la marchandise par le transporteur et la décrit. À la livraison, tout dommage doit y être écrit en réserves précises avant de signer.",
        "وثيقة CMR هي عقد النقل البري الدولي، تثبت استلام الناقل للبضاعة وتصفها. عند التسليم يجب كتابة أي تلف عليها كملاحظات دقيقة قبل التوقيع."],
    href: "/logistique?section=documents",
    link: ["Transport documents", "Documents de transport", "وثائق النقل"],
  },
  {
    q: ["What are the ADR dangerous-goods classes?",
        "Quelles sont les classes ADR de marchandises dangereuses ?",
        "ما فئات ADR للبضائع الخطرة؟"],
    a: ["ADR classifies dangerous goods carried by road into 9 classes: explosives, gases, flammable liquids, flammable solids, oxidising substances, toxic and infectious substances, radioactive material, corrosives, and miscellaneous dangerous goods.",
        "L'ADR classe les marchandises dangereuses transportées par la route en 9 classes : explosifs, gaz, liquides inflammables, solides inflammables, matières comburantes, matières toxiques et infectieuses, matières radioactives, matières corrosives et marchandises dangereuses diverses.",
        "يصنف ADR البضائع الخطرة المنقولة براً إلى 9 فئات: المتفجرات والغازات والسوائل القابلة للاشتعال والمواد الصلبة القابلة للاشتعال والمواد المؤكسدة والمواد السامة والمعدية والمواد المشعة والمواد الآكلة والبضائع الخطرة المتنوعة."],
    href: "/blog/classes-adr-marchandises-dangereuses",
    link: ["ADR classes explained", "Les classes ADR expliquées", "شرح فئات ADR"],
  },
  {
    q: ["How do you calculate the cost of a road transport job?",
        "Comment calculer le coût d'un transport routier ?",
        "كيف تُحسب تكلفة النقل البري؟"],
    a: ["Add up the real costs: fuel, the driver's time, vehicle wear, tolls, insurance and overheads, including empty kilometres if the truck returns without a load. The selling price in the quote must cover this cost price and leave a margin.",
        "On additionne les coûts réels : carburant, temps du chauffeur, usure du véhicule, péages, assurance et frais généraux, sans oublier les kilomètres à vide si le camion revient sans fret. Le prix de vente du devis doit couvrir ce coût de revient et dégager une marge.",
        "نجمع التكاليف الحقيقية: الوقود ووقت السائق وتآكل المركبة ورسوم الطرق والتأمين والمصاريف العامة، مع الكيلومترات الفارغة إذا عادت الشاحنة بدون حمولة. يجب أن يغطي سعر البيع هذه التكلفة ويترك هامش ربح."],
    href: "/transport?section=prix",
    link: ["Transport price calculator", "Calculer le prix d'un transport", "حساب سعر النقل"],
  },
  {
    q: ["What is a loading metre (LDM)?",
        "Qu'est-ce qu'un mètre linéaire de chargement (LDM) ?",
        "ما هو المتر الطولي للتحميل (LDM)؟"],
    a: ["A loading metre is one metre of length inside a trailer, across its full width. A EUR pallet of 120 × 80 cm takes about 0.4 loading metres. Groupage prices often depend on the loading metres occupied.",
        "Un mètre linéaire de chargement, c'est un mètre de longueur dans la remorque, sur toute sa largeur. Une palette EUR de 120 × 80 cm occupe environ 0,4 mètre linéaire. Le prix du groupage dépend souvent des mètres linéaires occupés.",
        "المتر الطولي للتحميل هو متر واحد من طول المقطورة بعرضها الكامل. منصة EUR بمقاس 120×80 سم تشغل حوالي 0.4 متر طولي، وسعر التجميع يعتمد غالباً على الأمتار الطولية المشغولة."],
    href: "/logistique?section=outils",
    link: ["LDM and volume tools", "Outils LDM et volume", "أدوات LDM والحجم"],
  },
  {
    q: ["What is the difference between FTL and LTL (groupage)?",
        "Quelle est la différence entre FTL et LTL (groupage) ?",
        "ما الفرق بين FTL وLTL (التجميع)؟"],
    a: ["FTL (full truck load) means one customer fills the whole truck. LTL, or groupage, means several customers' pallets share the same truck and are sorted in hubs. Groupage is cheaper for small shipments; FTL is faster and more direct.",
        "FTL (full truck load) signifie qu'un seul client remplit tout le camion. Le LTL, ou groupage, regroupe les palettes de plusieurs clients dans le même camion, triées dans des plateformes. Le groupage coûte moins cher pour les petits envois ; le FTL est plus rapide et direct.",
        "FTL يعني أن زبوناً واحداً يملأ الشاحنة كلها. أما LTL أو التجميع فيجمع منصات عدة زبائن في شاحنة واحدة وتُفرز في مراكز. التجميع أرخص للشحنات الصغيرة، وFTL أسرع وأكثر مباشرة."],
    href: "/logistique?section=definitions",
    link: ["Logistics glossary", "Glossaire logistique", "معجم اللوجستيك"],
  },
  {
    q: ["What is chargeable weight in transport?",
        "Qu'est-ce que le poids taxable en transport ?",
        "ما هو الوزن الخاضع للفوترة في النقل؟"],
    a: ["Chargeable weight is the weight used for pricing: the carrier compares the real weight with the volumetric weight calculated from the size of the shipment, and bills the higher of the two.",
        "Le poids taxable est le poids utilisé pour la facturation : le transporteur compare le poids réel au poids volumétrique calculé à partir des dimensions de l'envoi, et facture le plus élevé des deux.",
        "الوزن الخاضع للفوترة هو الوزن المستخدم للتسعير: يقارن الناقل الوزن الحقيقي بالوزن الحجمي المحسوب من أبعاد الشحنة ويفوتر الأعلى منهما."],
    href: "/logistique?section=outils",
    link: ["Chargeable weight tool", "Outil poids taxable", "أداة الوزن الخاضع للفوترة"],
  },
];

export default function FaqSeo() {
  const { lang } = useApp();
  return (
    <section className="border-t border-[#e2e8f0] bg-[#f8fafc] dark:border-[#334155] dark:bg-[#0f1117]">
      <div className="mx-auto max-w-6xl px-4 py-14">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
            Bac Pro Transport
          </p>
          <h2 className="mt-2 text-3xl font-bold md:text-4xl">
            {pick(lang, "Frequently asked questions", "Questions fréquentes", "الأسئلة الشائعة")}
          </h2>
          <p className="mt-3 max-w-2xl text-lg text-[#4b5563] dark:text-[#cbd5e1]">
            {pick(
              lang,
              "The definitions and rules students look up most: Incoterms 2020, driver driving and rest times, ADR classes, the CMR document and transport costs.",
              "Les définitions et règles les plus recherchées par les élèves : Incoterms 2020, temps de conduite et de repos du chauffeur, classes ADR, document CMR et coût du transport routier.",
              "التعريفات والقواعد الأكثر بحثاً عند الطلاب: إنكوترمز 2020 وأوقات قيادة وراحة السائق وفئات ADR ووثيقة CMR وتكلفة النقل البري."
            )}
          </p>
        </Reveal>
        <div className="mt-9 grid gap-4 md:grid-cols-2">
          {FAQ.map((item, i) => (
            <Reveal key={item.q[1]} delay={(i % 2) * 110} className="h-full">
              <article className="alive-card h-full rounded-2xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
                <h3 className="text-lg font-bold">{pick(lang, item.q[0], item.q[1], item.q[2])}</h3>
                <p className="mt-2 leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                  {pick(lang, item.a[0], item.a[1], item.a[2])}
                </p>
                <Link
                  href={item.href}
                  className="mt-4 inline-flex items-center gap-1 font-bold text-[#1e3a8a] hover:underline dark:text-[#f4c06a]"
                >
                  {pick(lang, item.link[0], item.link[1], item.link[2])}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
