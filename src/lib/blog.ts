// Blog Lazard Transport — articles courts pour les élèves de Bac Pro
// Organisation du transport de marchandises.
//
// POUR AJOUTER L'ARTICLE DU JOUR (une entrée = un article) :
// copier un bloc ci-dessous en HAUT du tableau BLOG_ARTICLES (le plus
// récent en premier), changer slug (unique, sans espaces ni accents),
// date (AAAA-MM-JJ), title, description, image {src, alt} (photo réelle
// du dossier public/photos ou photo libre licenciée, alt descriptif),
// puis sections[] avec heading + paragraphs[]. Liens internes : links[].
// Ensuite : ajouter l'URL /blog/<slug> dans public/sitemap.xml,
// lancer npm run typecheck && npm test && npm run build, puis publier.

export interface BlogSection {
  heading: string;
  paragraphs: string[];
}

export interface BlogArticle {
  slug: string;
  date: string; // AAAA-MM-JJ
  title: string;
  description: string;
  image: { src: string; alt: string };
  sections: BlogSection[];
  links: { href: string; label: string }[];
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "incoterms-2020-expliques-simplement",
    date: "2026-12-21",
    title: "Incoterms 2020 expliqués simplement : qui paie, qui porte le risque ?",
    description:
      "Tableau et explications simples des 11 Incoterms 2020 (EXW, FCA, CPT, CIP, DAP, DPU, DDP, FAS, FOB, CFR, CIF) pour le Bac Pro transport et logistique.",
    image: { src: "/photos/port.jpg", alt: "Porte-conteneurs à quai dans un port européen, transport maritime et Incoterms 2020" },
    sections: [
      {
        heading: "À quoi sert un Incoterm ?",
        paragraphs: [
          "Un Incoterm est une règle internationale, publiée par la Chambre de commerce internationale (ICC), qui précise dans un contrat de vente internationale trois choses : qui paie le transport et les frais annexes, qui s'occupe des formalités de douane, et surtout à quel moment le risque de perte ou de dommage passe du vendeur à l'acheteur.",
          "Attention à l'erreur classique en examen : le point de transfert des risques n'est pas toujours le même que le point jusqu'où le vendeur paie le transport. En CIF par exemple, le vendeur paie le fret jusqu'au port de destination, mais le risque passe à l'acheteur dès que la marchandise est à bord du navire au port de départ.",
        ],
      },
      {
        heading: "Les 7 Incoterms pour tous les modes de transport",
        paragraphs: [
          "EXW (Ex Works) : l'acheteur vient chercher la marchandise chez le vendeur et paie tout, y compris le chargement et la douane export. C'est le minimum d'obligations pour le vendeur.",
          "FCA (Free Carrier) : le vendeur livre la marchandise, dédouanée à l'export, au transporteur désigné par l'acheteur, au lieu convenu. C'est souvent un meilleur choix qu'EXW pour le transport routier et le conteneur.",
          "CPT (Carriage Paid To) : le vendeur paie le transport jusqu'au lieu de destination convenu, mais le risque passe à l'acheteur dès la remise au premier transporteur.",
          "CIP (Carriage and Insurance Paid To) : comme le CPT, plus une assurance transport large (type ICC A, 110 % de la valeur) payée par le vendeur au profit de l'acheteur.",
          "DAP (Delivered At Place) : le vendeur livre au lieu de destination, prêt à décharger. Il paie et porte le risque jusqu'à l'arrivée ; le déchargement et la douane import restent pour l'acheteur.",
          "DPU (Delivered at Place Unloaded) : comme le DAP, mais le vendeur décharge aussi la marchandise à destination. C'est le seul Incoterm où le vendeur décharge.",
          "DDP (Delivered Duty Paid) : le vendeur paie tout, y compris la douane import et les taxes du pays de destination. C'est le maximum d'obligations pour le vendeur.",
        ],
      },
      {
        heading: "Les 4 Incoterms maritimes et fluviaux",
        paragraphs: [
          "FAS (Free Alongside Ship) : le vendeur livre la marchandise le long du navire, au port de départ. Le risque passe à ce moment-là.",
          "FOB (Free On Board) : le vendeur charge la marchandise à bord du navire au port de départ. Le risque passe quand elle est à bord.",
          "CFR (Cost and Freight) : le vendeur paie le fret maritime jusqu'au port de destination, mais le risque passe à bord au port de départ, comme en FOB.",
          "CIF (Cost, Insurance and Freight) : comme le CFR, plus une assurance maritime minimale (type ICC C, 110 % de la valeur) payée par le vendeur pour l'acheteur. Pour la route ou une couverture large, on utilise CIP, pas CIF.",
        ],
      },
      {
        heading: "Comment choisir le bon Incoterm en exercice ?",
        paragraphs: [
          "Pose trois questions dans l'ordre : quel est le mode de transport (si ce n'est pas du maritime, élimine FAS, FOB, CFR et CIF) ? Qui doit payer le transport principal ? Et qui doit porter le risque pendant le trajet ? La réponse à ces trois questions désigne presque toujours un seul Incoterm dans le tableau.",
          "Sur ce site, le tableau des Incoterms, la chaîne visuelle du transfert de risque et le simulateur permettent de vérifier chaque cas concret, par exemple la différence entre FCA, DAP et DDP sur un envoi routier.",
        ],
      },
    ],
    links: [
      { href: "/transport?section=incoterms#transport-incoterms", label: "Tableau et simulateur Incoterms 2020" },
      { href: "/logistique?section=definitions", label: "Définitions Incoterms du glossaire" },
    ],
  },
  {
    slug: "temps-de-conduite-et-repos-chauffeur",
    date: "2026-12-21",
    title: "Temps de conduite et repos du chauffeur routier : les règles à connaître",
    description:
      "Conduite journalière 9 h, pause de 45 minutes après 4 h 30, repos journalier 11 h ou réduit 9 h, repos hebdomadaire : les règles européennes expliquées simplement.",
    image: { src: "/photos/road.jpg", alt: "Camion de transport routier sur une autoroute européenne, temps de conduite du chauffeur" },
    sections: [
      {
        heading: "La conduite journalière et la pause de 45 minutes",
        paragraphs: [
          "Dans l'Union européenne, un chauffeur routier peut conduire au maximum 9 heures par jour. Deux fois par semaine, cette durée peut être portée à 10 heures.",
          "Après 4 h 30 de conduite, le chauffeur doit prendre une pause d'au moins 45 minutes, sauf s'il commence un repos. Cette pause peut être fractionnée en deux parties : d'abord 15 minutes minimum, puis 30 minutes minimum, dans cet ordre, réparties sur la période de 4 h 30.",
        ],
      },
      {
        heading: "Le repos journalier : 11 heures, ou 9 heures réduit",
        paragraphs: [
          "Dans chaque période de 24 heures, le chauffeur doit prendre un repos journalier d'au moins 11 heures. Ce repos peut être réduit à 9 heures, au maximum trois fois entre deux repos hebdomadaires. Aucune compensation n'est due pour un repos journalier réduit.",
          "Le repos journalier peut aussi être fractionné en deux périodes : une première d'au moins 3 heures et une seconde d'au moins 9 heures, soit 12 heures au total. Dans ce cas, on parle de repos journalier fractionné, et il n'est pas considéré comme réduit.",
        ],
      },
      {
        heading: "La semaine : 56 heures de conduite et le repos hebdomadaire",
        paragraphs: [
          "La durée de conduite hebdomadaire ne doit pas dépasser 56 heures, et sur deux semaines consécutives, elle ne doit pas dépasser 90 heures.",
          "Chaque semaine, le chauffeur doit prendre un repos hebdomadaire normal d'au moins 45 heures. Il peut le réduire à 24 heures, mais la réduction doit alors être compensée par un repos équivalent pris en bloc avant la fin de la troisième semaine suivante. Sur deux semaines, il faut au moins deux repos hebdomadaires normaux, ou un normal et un réduit compensé.",
        ],
      },
      {
        heading: "Le tachygraphe enregistre tout",
        paragraphs: [
          "Le tachygraphe, ou chronotachygraphe, enregistre les temps de conduite, de travail, de disponibilité et de repos du chauffeur. C'est cet enregistrement qui sert de preuve lors des contrôles sur route et en entreprise.",
          "Pour préparer un trajet, il faut donc placer les pauses et les repos au bon endroit du parcours, pas seulement calculer les kilomètres. L'outil de planification de ce site construit la chronologie complète : conduite, pause de 45 minutes, déchargement, repos journalier et retour.",
        ],
      },
    ],
    links: [
      { href: "/transport?section=chauffeur", label: "Planifier un trajet avec pauses et repos" },
      { href: "/logistique?section=definitions", label: "Définitions : tachygraphe, repos réduit" },
    ],
  },
  {
    slug: "classes-adr-marchandises-dangereuses",
    date: "2026-12-21",
    title: "ADR : les classes de marchandises dangereuses transportées par la route",
    description:
      "Les 9 classes ADR expliquées simplement : explosifs, gaz, liquides inflammables, toxiques, corrosifs… et ce qu'il faut vérifier avant un transport de marchandises dangereuses.",
    image: { src: "/photos/forklift.jpg", alt: "Chariot élévateur déplaçant des palettes dans un port, manutention de marchandises" },
    sections: [
      {
        heading: "Qu'est-ce que l'ADR ?",
        paragraphs: [
          "L'ADR est l'accord européen relatif au transport international des marchandises dangereuses par route. Il classe les produits dangereux, impose des emballages et des étiquettes adaptés, des documents spécifiques et une formation du chauffeur, sanctionnée par un certificat ADR.",
          "Un produit n'est pas « dangereux » parce qu'on le décide : il est classé selon ses propriétés, avec un numéro ONU et une classe de danger. C'est cette classification qui détermine les règles à appliquer.",
        ],
      },
      {
        heading: "Les 9 classes de danger",
        paragraphs: [
          "Classe 1 : matières et objets explosibles. Classe 2 : gaz (comprimés, liquéfiés ou dissous). Classe 3 : liquides inflammables, comme l'essence ou certains solvants.",
          "Classe 4 : solides inflammables, matières sujettes à l'inflammation spontanée, et matières qui dégagent des gaz inflammables au contact de l'eau. Classe 5 : matières comburantes et peroxydes organiques. Classe 6 : matières toxiques et matières infectieuses.",
          "Classe 7 : matières radioactives. Classe 8 : matières corrosives, comme les acides. Classe 9 : matières et objets dangereux divers, par exemple les piles au lithium ou l'amiante.",
        ],
      },
      {
        heading: "Ce qu'il faut vérifier avant le départ",
        paragraphs: [
          "Avant un transport ADR, on vérifie notamment : le numéro ONU et la classe du produit, l'emballage homologué et son étiquetage, les plaques orange et étiquettes-plaques sur le véhicule, le document de transport ADR, les consignes écrites de sécurité, l'équipement du véhicule et la validité du certificat ADR du chauffeur.",
          "Il existe aussi des exemptions, par exemple pour de petites quantités transportées par unité de transport (le « 1.1.3.6 »), mais elles ont des limites précises en quantité et ne suppriment pas toutes les obligations. En exercice, il faut toujours vérifier la quantité totale avant de conclure qu'une exemption s'applique.",
        ],
      },
    ],
    links: [
      { href: "/logistique?section=documents", label: "Documents de transport et ADR" },
      { href: "/logistique?section=definitions", label: "Définition ADR dans le glossaire" },
    ],
  },
  {
    slug: "document-cmr-transport-routier",
    date: "2026-12-21",
    title: "Le document CMR : le contrat de transport routier international",
    description:
      "À quoi sert la lettre de voiture CMR, qui la remplit, quelles mentions elle contient et pourquoi les réserves à la livraison sont essentielles.",
    image: { src: "/photos/warehouse.jpg", alt: "Rayonnages de palettes dans un entrepôt logistique, préparation des expéditions CMR" },
    sections: [
      {
        heading: "La CMR, c'est quoi exactement ?",
        paragraphs: [
          "La CMR est la lettre de voiture du transport routier international de marchandises, régie par la Convention de Genève de 1956. Elle sert de preuve du contrat de transport entre l'expéditeur et le transporteur, et de preuve de la prise en charge de la marchandise.",
          "Elle est établie en plusieurs exemplaires : un pour l'expéditeur, un qui accompagne la marchandise et un pour le transporteur. Aujourd'hui, la e-CMR électronique se développe, avec la même valeur juridique dans les pays qui l'ont adoptée.",
        ],
      },
      {
        heading: "Les mentions importantes",
        paragraphs: [
          "On y trouve notamment les noms et adresses de l'expéditeur, du transporteur et du destinataire, les lieux de prise en charge et de livraison, la nature et le poids de la marchandise, le nombre de colis ou de palettes, et les instructions particulières.",
          "À la prise en charge, le transporteur doit vérifier le nombre de colis, les marques et l'état apparent de la marchandise. S'il ne peut pas vérifier, il doit inscrire des réserves motivées sur la CMR ; sinon, il est présumé avoir reçu la marchandise en bon état apparent et en quantité conforme.",
        ],
      },
      {
        heading: "À la livraison : signer, mais avec des réserves si besoin",
        paragraphs: [
          "À l'arrivée, le destinataire signe la CMR. Si la marchandise est abîmée, incomplète ou en retard, il doit écrire des réserves précises et motivées avant de signer : par exemple « 2 palettes filmées déchirées, cartons mouillés » plutôt qu'un simple « sous réserve » qui ne vaut presque rien.",
          "Ces réserves sont essentielles pour réclamer ensuite auprès du transporteur, dont la responsabilité est limitée par la convention, sauf faute lourde. Pour une marchandise de grande valeur, une assurance marchandises complémentaire peut couvrir ce que la responsabilité du transporteur ne couvre pas.",
        ],
      },
    ],
    links: [
      { href: "/logistique?section=documents", label: "CMR et documents de transport" },
      { href: "/logistique?section=definitions", label: "Définitions : CMR, réserves, assurance" },
    ],
  },
  {
    slug: "calculer-cout-transport-routier",
    date: "2026-12-21",
    title: "Calculer le coût d'un transport routier : méthode simple",
    description:
      "Kilomètres, coût kilométrique, temps du chauffeur, péages, kilomètres à vide et marge : la méthode de calcul du coût de revient et du prix de vente en transport routier.",
    image: { src: "/photos/rail.jpg", alt: "Train de fret transportant des conteneurs, coût du transport de marchandises" },
    sections: [
      {
        heading: "Le coût de revient : tout ce que le trajet coûte vraiment",
        paragraphs: [
          "Le coût de revient d'un transport additionne tous les coûts réels du trajet : le carburant, le salaire et les charges du chauffeur pendant la durée du trajet, l'usure et l'entretien du véhicule, l'assurance, les péages et une part des frais généraux de l'entreprise.",
          "Une méthode simple en exercice : calculer un coût au kilomètre (carburant, pneus, entretien, amortissement), le multiplier par la distance totale, puis ajouter le coût du temps du chauffeur et les péages. Attention à la distance totale : si le camion revient à vide, les kilomètres à vide coûtent aussi et doivent être comptés.",
        ],
      },
      {
        heading: "Le taux de remplissage change tout",
        paragraphs: [
          "Un camion rempli à moitié coûte presque aussi cher qu'un camion plein, parce que le chauffeur, le carburant et le véhicule coûtent presque pareil. C'est pour cela qu'on regroupe les envois (groupage) et qu'on cherche un fret de retour pour éviter les kilomètres à vide.",
          "Pour un envoi de palettes, on raisonne souvent en mètres linéaires de chargement (LDM) : une palette EUR de 120 × 80 cm occupe environ 0,4 mètre linéaire dans une semi-remorque standard. Le prix de l'envoi dépend alors de la place occupée, du poids et de la distance.",
        ],
      },
      {
        heading: "Du coût de revient au prix de vente",
        paragraphs: [
          "Le prix de vente proposé au client dans le devis doit couvrir le coût de revient et dégager une marge. Vendre en dessous du coût de revient, c'est perdre de l'argent à chaque trajet, même si le camion roule plein.",
          "Sur ce site, les calculateurs permettent d'estimer la distance, le prix d'un envoi de palettes, les mètres linéaires, le poids taxable et les émissions de CO₂ d'un trajet, pour s'entraîner aux calculs du Bac Pro transport.",
        ],
      },
    ],
    links: [
      { href: "/transport?section=prix", label: "Calculer le prix d'un transport" },
      { href: "/logistique?section=outils", label: "LDM, volume, poids taxable et CO₂" },
    ],
  },
];

export function findArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}
