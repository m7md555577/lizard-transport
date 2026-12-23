// Blog Lazard Transport — articles courts et variés sur le monde du
// transport et de la logistique : cours Bac Pro, ports, camions,
// métiers et vie de la route (Che veut de la diversité, pas que l'école).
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
  category: "Révision" | "Monde" | "Métier";
  title: string;
  description: string;
  image: { src: string; alt: string };
  sections: BlogSection[];
  links: { href: string; label: string }[];
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "canal-de-suez-commerce-mondial",
    date: "2026-12-22",
    category: "Monde",
    title: "Le canal de Suez : pourquoi 193 km de canal font bouger le commerce mondial",
    description:
      "Le canal de Suez relie la Méditerranée à la mer Rouge et voit passer 12 à 15 % du commerce mondial : histoire, convois, Ever Given et détours par l'Afrique expliqués simplement.",
    image: { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Ever_Given_in_Suez_Canal_viewed_from_ISS.jpg/1280px-Ever_Given_in_Suez_Canal_viewed_from_ISS.jpg", alt: "Vue depuis la Station spatiale internationale du porte-conteneurs Ever Given bloqué en travers du canal de Suez en 2021" },
    sections: [
      {
        heading: "Un raccourci entre l'Europe et l'Asie",
        paragraphs: [
          "Le canal de Suez, en Égypte, relie Port-Saïd sur la mer Méditerranée à la ville de Suez sur la mer Rouge. Long d'environ 193 kilomètres, c'est le plus long canal artificiel sans écluse au monde : les navires le traversent au niveau de la mer, sans monter ni descendre. Inauguré en 1869, il a transformé les routes maritimes entre l'Europe et l'Asie.",
          "Sans ce canal, un navire parti de Shanghai vers Rotterdam devrait contourner toute l'Afrique par le cap de Bonne-Espérance, soit des milliers de kilomètres et environ une à deux semaines de navigation en plus. Ce détour coûte du carburant, du temps et des salaires d'équipage : c'est pour cela que les compagnies maritimes paient des redevances de passage à l'Autorité du canal de Suez, l'organisme égyptien qui gère la voie d'eau.",
        ],
      },
      {
        heading: "12 à 15 % du commerce mondial dans un seul canal",
        paragraphs: [
          "On estime que 12 à 15 % du commerce mondial et environ 30 % du trafic mondial de conteneurs passent par le canal de Suez. Pétrole, gaz naturel liquéfié, voitures, électronique, vêtements : une grande partie de ce que l'Europe importe d'Asie transite par ce couloir étroit creusé dans le désert.",
          "Les navires ne traversent pas librement : ils avancent en convois organisés, dans un sens puis dans l'autre, avec des pilotes égyptiens à bord qui connaissent le canal par cœur. La traversée prend environ une demi-journée. Un « point de passage obligé » comme Suez s'appelle un goulet d'étranglement : si le passage se bloque, c'est toute la chaîne logistique mondiale qui ralentit.",
        ],
      },
      {
        heading: "2021 : l'Ever Given bloque tout pendant six jours",
        paragraphs: [
          "En mars 2021, le porte-conteneurs Ever Given, long de 400 mètres, s'est échoué en travers du canal sous l'effet du vent et d'une tempête de sable. Pendant six jours, aucun navire n'a pu passer : des centaines de bateaux attendaient des deux côtés, et le monde entier a découvert à quel point le commerce dépend de ce passage.",
          "Plus récemment, depuis fin 2023, les attaques contre les navires en mer Rouge ont poussé beaucoup de compagnies à éviter la zone et à contourner l'Afrique. Résultat : des trajets plus longs, des coûts de fret en forte hausse entre l'Asie et l'Europe, et des retards pour les marchandises. Un événement à des milliers de kilomètres peut donc renchérir le prix d'un produit vendu en France.",
        ],
      },
      {
        heading: "Quel rapport avec le transport routier ?",
        paragraphs: [
          "Le lien est direct : les conteneurs qui passent par Suez arrivent dans les ports européens comme Rotterdam, Anvers ou Le Havre, puis partent par camion, train ou péniche vers les entrepôts et les magasins. Quand le canal ralentit, les ports reçoivent les navires en retard et par vagues, ce qui bouscule les plannings des transporteurs routiers. Comprendre les grandes routes maritimes, c'est comprendre d'où viennent les marchandises que les camions livrent chaque jour.",
        ],
      },
    ],
    links: [
      { href: "/transport?section=monde#transport-monde", label: "Carte mondiale des ports et routes maritimes" },
      { href: "/blog/plus-grands-ports-conteneurs-monde", label: "Les plus grands ports de conteneurs du monde" },
    ],
  },
  {
    slug: "plus-grands-ports-conteneurs-monde",
    date: "2026-12-21",
    category: "Monde",
    title: "Les plus grands ports de conteneurs du monde : Shanghai, Singapour et les géants d'Asie",
    description:
      "Classement des plus grands ports à conteneurs du monde en EVP : Shanghai, Singapour, Ningbo-Zhoushan, Shenzhen, Qingdao, et la place de Rotterdam en Europe.",
    image: { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Yangshan_Intermodal_Container_Port.JPG/1280px-Yangshan_Intermodal_Container_Port.JPG", alt: "Portiques rouges et conteneurs au terminal de Yangshan, port de Shanghai, plus grand port de conteneurs du monde" },
    sections: [
      {
        heading: "Comment mesure-t-on la taille d'un port de conteneurs ?",
        paragraphs: [
          "On mesure l'activité d'un port à conteneurs en EVP, l'équivalent vingt pieds : un conteneur standard de 20 pieds vaut 1 EVP, un conteneur de 40 pieds vaut 2 EVP. Ce chiffre compte tous les conteneurs qui passent sur les quais, pleins ou vides, y compris ceux en transbordement, c'est-à-dire déchargés d'un navire pour être rechargés sur un autre sans quitter le terminal.",
          "C'est pour cela qu'un port de transbordement comme Singapour affiche des volumes énormes : la plupart de ses conteneurs ne font que changer de navire. Un port « gateway », au contraire, dessert surtout l'économie de son arrière-pays, la région qui produit et consomme les marchandises.",
        ],
      },
      {
        heading: "Le podium mondial : Shanghai loin devant",
        paragraphs: [
          "En 2024, le port de Shanghai a dépassé 51 millions d'EVP, devenant le premier port de l'histoire à franchir les 50 millions d'EVP en une seule année. Ses terminaux en eau profonde de Yangshan, construits sur des îles reliées au continent par un pont de plus de 30 kilomètres, accueillent les plus grands porte-conteneurs du monde.",
          "Singapour arrive deuxième avec environ 41 millions d'EVP : situé sur le détroit de Malacca, entre l'océan Indien et la mer de Chine, c'est le grand carrefour du commerce entre l'Asie et l'Europe. Ningbo-Zhoushan, autre géant chinois du delta du Yangtsé, complète le podium avec environ 39 millions d'EVP, devant Shenzhen et Qingdao. Six des dix plus grands ports du monde se trouvent en Chine.",
        ],
      },
      {
        heading: "Et en Europe ? Rotterdam, Anvers, Hambourg",
        paragraphs: [
          "Le plus grand port européen est Rotterdam, aux Pays-Bas, avec environ 14 millions d'EVP : loin des chiffres asiatiques, mais c'est la principale porte d'entrée des marchandises pour l'Europe du Nord, reliée au Rhin qui dessert l'Allemagne industrielle. Anvers-Bruges en Belgique et Hambourg en Allemagne suivent.",
          "En France, les deux grands ports à conteneurs sont Le Havre, sur la Manche, et Marseille-Fos, sur la Méditerranée. Leurs volumes, autour de 3 millions d'EVP pour Le Havre, montrent l'écart d'échelle avec les géants asiatiques, mais aussi l'importance des liaisons ferroviaires et fluviales qui prolongent le port vers l'intérieur du pays.",
        ],
      },
      {
        heading: "Pourquoi ces ports comptent pour le transport routier ?",
        paragraphs: [
          "Chaque conteneur déchargé d'un navire finit presque toujours sur un camion, un train ou une péniche. Les grands ports génèrent donc un énorme trafic routier : les conteneurs sont transportés vers les entrepôts et les usines de l'arrière-pays, parfois à plusieurs centaines de kilomètres. Comprendre les routes maritimes et les grands ports, c'est comprendre d'où viennent les marchandises que les camions transportent ensuite en Europe.",
        ],
      },
    ],
    links: [
      { href: "/transport?section=monde#transport-monde", label: "Carte mondiale des ports et routes maritimes" },
      { href: "/blog/incoterms-2020-expliques-simplement", label: "Incoterms 2020 expliqués simplement" },
    ],
  },
  {
    slug: "camions-electriques-avenir-transport-routier",
    date: "2026-12-21",
    category: "Métier",
    title: "Camions électriques : l'avenir du transport routier ?",
    description:
      "Autonomie, recharge, coût et limites des camions électriques : où en est vraiment le poids lourd électrique en Europe, du transport régional à la longue distance.",
    image: { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Mercedes-Benz_eActros_600_L_IAA_Transportation_2026_%28DSC7236%29.jpg/1280px-Mercedes-Benz_eActros_600_L_IAA_Transportation_2026_%28DSC7236%29.jpg", alt: "Camion électrique Mercedes-Benz eActros 600 branché à une borne de recharge rapide pour poids lourds" },
    sections: [
      {
        heading: "Des camions électriques déjà sur les routes",
        paragraphs: [
          "Le camion électrique n'est plus un prototype de salon : les constructeurs européens vendent des poids lourds 100 % électriques en série, pour la distribution urbaine et régionale comme pour la longue distance. Les modèles les plus récents annoncent autour de 500 kilomètres d'autonomie avec une charge complète, ce qui couvre déjà une grande partie des tournées quotidiennes en Europe.",
          "Le principe est simple : un moteur électrique alimenté par une grosse batterie, rechargée au dépôt pendant la nuit ou sur des bornes rapides le long des autoroutes. Pas d'émission de CO₂ à l'échappement, beaucoup moins de bruit, et un couple moteur disponible immédiatement, ce qui rend la conduite plus douce, surtout en ville.",
        ],
      },
      {
        heading: "La recharge : le vrai chantier",
        paragraphs: [
          "Le point faible reste l'infrastructure. Recharger un poids lourd demande des bornes très puissantes : les chargeurs rapides pour camions dépassent aujourd'hui 350 kW, et la norme de recharge mégawatt (MCS), en cours de déploiement, vise plus d'un mégawatt pour recharger pendant la pause réglementaire de 45 minutes du chauffeur.",
          "Pour les transporteurs, la recharge au dépôt est souvent la solution la plus simple et la moins chère : le camion rentre le soir, se branche, et repart chargé le matin. C'est pour cela que l'électrique progresse d'abord sur les trajets régionaux prévisibles, avec retour au dépôt chaque jour.",
        ],
      },
      {
        heading: "Combien ça coûte, et quelles limites ?",
        paragraphs: [
          "Un camion électrique coûte encore nettement plus cher à l'achat qu'un diesel équivalent, à cause de la batterie. En revanche, l'électricité au dépôt coûte moins cher que le gazole au kilomètre, et l'entretien est réduit : pas de vidange, moins de pièces d'usure, freinage régénératif qui épargne les freins. Sur la durée de vie du véhicule, le coût total peut devenir compétitif, surtout avec les aides publiques et les péages réduits pour les véhicules zéro émission.",
          "Les limites sont réelles : la batterie est lourde, ce qui réduit un peu la charge utile, l'autonomie chute par grand froid ou avec de lourdes charges, et les très longs trajets internationaux dépendent encore du réseau de recharge rapide, inégal selon les pays. L'hydrogène, souvent cité comme alternative, reste pour l'instant beaucoup plus cher et sans réseau de stations.",
        ],
      },
      {
        heading: "Ce que ça change pour les métiers du transport",
        paragraphs: [
          "Pour les chauffeurs, le camion électrique change le quotidien : conduite silencieuse, moins de vibrations, mais de nouvelles habitudes à prendre pour gérer la recharge et l'autonomie. Pour les exploitants, il faut repenser les tournées autour des points de recharge. La transition sera progressive : le diesel dominera encore des années sur la longue distance, mais sur le régional, l'électrique est déjà en train de s'imposer.",
        ],
      },
    ],
    links: [
      { href: "/logistique?section=outils#logistique-outils", label: "Calculer les émissions CO₂ d'un trajet" },
      { href: "/transport?section=prix#transport-prix", label: "Estimer le coût d'un transport routier" },
    ],
  },
  {
    slug: "vie-chauffeur-routier-longue-distance",
    date: "2026-12-21",
    category: "Métier",
    title: "La vie d'un chauffeur routier longue distance : cabine, routes et nuits loin de la maison",
    description:
      "À quoi ressemble vraiment la vie d'un chauffeur routier longue distance : la cabine comme deuxième maison, les pauses, les aires d'autoroute et la solitude de la route.",
    image: { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Truck_cab.JPG/1280px-Truck_cab.JPG", alt: "Intérieur de la cabine d'un camion longue distance, poste de conduite du chauffeur routier" },
    sections: [
      {
        heading: "La cabine, une deuxième maison",
        paragraphs: [
          "Pour un chauffeur longue distance, la cabine n'est pas seulement un poste de conduite : c'est aussi une chambre, une cuisine et un bureau. Les cabines modernes disposent d'une ou deux couchettes, d'un petit réfrigérateur, parfois d'un chauffage autonome pour les nuits d'hiver moteur arrêté, et de rangements pour vivre plusieurs jours, voire plusieurs semaines, loin de la maison.",
          "Le métier a beaucoup changé : le tachygraphe numérique enregistre les temps de conduite et de repos, le GPS et les applications de transport guident le chauffeur, et l'exploitant suit le camion en temps réel. Mais le cœur du métier reste le même : conduire, charger, décharger, et gérer les imprévus de la route.",
        ],
      },
      {
        heading: "Une journée sur la route",
        paragraphs: [
          "Une journée type commence tôt, souvent avant l'aube, par le contrôle du véhicule : pneus, feux, arrimage de la marchandise. Puis la conduite, avec une pause obligatoire de 45 minutes après 4 h 30 au volant, le plein de carburant, et l'arrivée chez le client pour le chargement ou le déchargement, parfois après une longue attente au quai.",
          "Le soir, le chauffeur cherche une place sur une aire d'autoroute ou un parking poids lourds, souvent bondés en Europe. Il prépare son repas, appelle sa famille, et dort dans la cabine. Le repos journalier est d'au moins 11 heures, ou 9 heures en repos réduit, et le repos hebdomadaire normal de 45 heures ne peut pas être pris dans le camion : l'entreprise doit proposer un hébergement adapté.",
        ],
      },
      {
        heading: "Les côtés difficiles du métier",
        paragraphs: [
          "La solitude est le premier défi : des jours entiers sans voir sa famille, des repas pris seul, et un rythme de sommeil décalé. S'ajoutent la pression des délais, les embouteillages, la recherche d'une place de parking le soir, et parfois l'attente interminable chez les clients. La sécurité des parkings et le vol de carburant ou de marchandises font aussi partie des préoccupations.",
          "En France et en Europe, le métier manque de chauffeurs : les entreprises recrutent, et les salaires, avec les indemnités de déplacement et les heures supplémentaires, peuvent être corrects. Mais la pénurie s'explique aussi par ces conditions de vie, que les jeunes générations acceptent moins facilement.",
        ],
      },
      {
        heading: "Pourquoi ils restent sur la route",
        paragraphs: [
          "Malgré tout, beaucoup de chauffeurs aiment ce métier pour la liberté : pas de bureau, pas de chef sur le dos, des paysages qui changent chaque jour, et la fierté de livrer ce dont les gens ont besoin. Sans les chauffeurs routiers, les magasins, les hôpitaux et les usines s'arrêteraient en quelques jours : presque tout ce que nous consommons a voyagé dans un camion.",
        ],
      },
    ],
    links: [
      { href: "/blog/temps-de-conduite-et-repos-chauffeur", label: "Temps de conduite et repos du chauffeur" },
      { href: "/transport?section=chauffeur#transport-chauffeur", label: "Planning chauffeur : pauses et repos" },
    ],
  },
  {
    slug: "incoterms-2020-expliques-simplement",
    date: "2026-12-21",
    category: "Révision",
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
      { href: "/logistique?section=definitions#logistique-definitions", label: "Définitions Incoterms du glossaire" },
    ],
  },
  {
    slug: "temps-de-conduite-et-repos-chauffeur",
    date: "2026-12-21",
    category: "Révision",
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
      { href: "/transport?section=chauffeur#transport-chauffeur", label: "Planifier un trajet avec pauses et repos" },
      { href: "/logistique?section=definitions#logistique-definitions", label: "Définitions : tachygraphe, repos réduit" },
    ],
  },
  {
    slug: "classes-adr-marchandises-dangereuses",
    date: "2026-12-21",
    category: "Révision",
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
      { href: "/logistique?section=documents#logistique-documents", label: "Documents de transport et ADR" },
      { href: "/logistique?section=definitions#logistique-definitions", label: "Définition ADR dans le glossaire" },
    ],
  },
  {
    slug: "document-cmr-transport-routier",
    date: "2026-12-21",
    category: "Révision",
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
      { href: "/logistique?section=documents#logistique-documents", label: "CMR et documents de transport" },
      { href: "/logistique?section=definitions#logistique-definitions", label: "Définitions : CMR, réserves, assurance" },
    ],
  },
  {
    slug: "calculer-cout-transport-routier",
    date: "2026-12-21",
    category: "Révision",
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
      { href: "/transport?section=prix#transport-prix", label: "Calculer le prix d'un transport" },
      { href: "/logistique?section=outils#logistique-outils", label: "LDM, volume, poids taxable et CO₂" },
    ],
  },
];

export function readingTimeMinutes(article: BlogArticle): number {
  const words = [article.description, ...article.sections.flatMap(s => [s.heading, ...s.paragraphs])]
    .join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

/** Previous (newer) / next (older) article in list order. */
export function prevNextArticle(slug: string): { prev?: BlogArticle; next?: BlogArticle } {
  const i = BLOG_ARTICLES.findIndex(a => a.slug === slug);
  if (i < 0) return {};
  return { prev: BLOG_ARTICLES[i - 1], next: BLOG_ARTICLES[i + 1] };
}

/** Two related articles: same category first, then the most recent others. */
export function relatedArticles(slug: string, count = 2): BlogArticle[] {
  const current = findArticle(slug);
  if (!current) return [];
  const others = BLOG_ARTICLES.filter(a => a.slug !== slug);
  return [...others.filter(a => a.category === current.category),
          ...others.filter(a => a.category !== current.category)].slice(0, count);
}

export function findArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}
