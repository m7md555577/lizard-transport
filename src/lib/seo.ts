import { useEffect } from "react";
import { useLocation } from "wouter";
import { findArticle } from "./blog.ts";

// Per-route <title> / meta description / canonical for the SPA.
// Search engines that render JavaScript see a distinct, descriptive head
// for each page instead of the same homepage title everywhere.
const SITE = "https://lizard-transport.vercel.app";

interface RouteSeo {
  title: string;
  description: string;
}

const ROUTES: Record<string, RouteSeo> = {
  "/": {
    title: "Lazard Transport — Outils de transport et de logistique | Bac Pro",
    description:
      "Outils gratuits Bac Pro transport et logistique : calcul du prix et du coût de transport routier, Incoterms 2020, temps de conduite et repos du chauffeur, ADR, CMR, glossaire.",
  },
  "/transport": {
    title: "Transport routier : prix, itinéraire, chauffeur, Incoterms 2020 | Lazard Transport",
    description:
      "Calculer un transport routier : prix d'un envoi de palettes, distance et itinéraire, rentabilité, temps de conduite et repos du chauffeur, tableau des Incoterms 2020, suivi d'expédition, tableau de bord, tournées et flotte.",
  },
  "/logistique": {
    title: "Logistique : glossaire, ADR, documents CMR, LDM et quiz Bac Pro | Lazard Transport",
    description:
      "Glossaire logistique Bac Pro en français, anglais et arabe, classes ADR des marchandises dangereuses, documents de transport (CMR), calculateurs LDM, volume, poids taxable, CO₂ et quiz de révision.",
  },
  "/contact": {
    title: "Contact | Lazard Transport",
    description:
      "Contacter Lazard Transport : question, correction ou suggestion sur les outils de transport et de logistique.",
  },
  "/outils/cout-de-revient-cnr": {
    title: "Calculateur de coût de revient CNR (CK + CC + CJ) | Lazard Transport",
    description:
      "Calculer le coût de revient d'un transport routier avec le trinôme CNR : coût kilométrique, coût conducteur, coût journalier, coût au km et par palette, prix de vente conseillé.",
  },
  "/outils/poids-taxable": {
    title: "Calculateur de poids taxable et poids volumétrique | Lazard Transport",
    description:
      "Poids taxable = max(poids réel, poids volumétrique). Diviseur 6000 en fret aérien, 5000 en groupage routier : formule, exemple chiffré et calculateur gratuit.",
  },
  "/outils/incoterms": {
    title: "Incoterms 2020 expliqués : qui paie, qui porte le risque | Lazard Transport",
    description:
      "Les 11 Incoterms 2020 (EXW, FCA, CPT, CIP, DAP, DPU, DDP, FAS, FOB, CFR, CIF) : tableau complet, transfert de risque et simulateur qui fait quoi.",
  },
  "/blog": {
    title: "Blog transport et logistique — révisions Bac Pro | Lazard Transport",
    description:
      "Articles courts pour réviser le Bac Pro transport : Incoterms 2020 expliqués simplement, temps de conduite et repos du chauffeur, classes ADR, document CMR et calcul du coût de transport routier.",
  },
};

function setMeta(selector: string, attr: string, value: string) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

export function useRouteSeo() {
  const [location] = useLocation();

  useEffect(() => {
    const path = location.split("?")[0].replace(/\/$/, "") || "/";
    let seo = ROUTES[path];

    if (!seo && path.startsWith("/blog/")) {
      const article = findArticle(path.slice("/blog/".length));
      if (article) {
        seo = {
          title: `${article.title} | Lazard Transport`,
          description: article.description,
        };
      }
    }
    if (!seo) return;

    const url = path === "/" ? `${SITE}/` : `${SITE}${path}`;
    document.title = seo.title;
    setMeta('meta[name="description"]', "content", seo.description);
    setMeta('link[rel="canonical"]', "href", url);
    setMeta('meta[property="og:title"]', "content", seo.title);
    setMeta('meta[property="og:description"]', "content", seo.description);
    setMeta('meta[property="og:url"]', "content", url);
    setMeta('meta[property="og:type"]', "content", path.startsWith("/blog/") ? "article" : "website");
    setMeta('meta[name="twitter:title"]', "content", seo.title);
    setMeta('meta[name="twitter:description"]', "content", seo.description);
  }, [location]);
}
