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
      "Outils gratuits Bac Pro transport et logistique : calcul du prix et du coût de transport routier, Incoterms 2020, temps de conduite et repos du chauffeur, ADR, CMR, glossaire. Projet du Lycée Simon Lazard, Sarreguemines.",
  },
  "/transport": {
    title: "Transport routier : prix, itinéraire, chauffeur, Incoterms 2020 | Lazard Transport",
    description:
      "Calculer un transport routier : prix d'un envoi de palettes, distance et itinéraire, temps de conduite et repos du chauffeur, tableau des Incoterms 2020 et suivi d'expédition.",
  },
  "/logistique": {
    title: "Logistique : glossaire, ADR, documents CMR, LDM et quiz Bac Pro | Lazard Transport",
    description:
      "Glossaire logistique Bac Pro en français, anglais et arabe, classes ADR des marchandises dangereuses, documents de transport (CMR), calculateurs LDM, volume, poids taxable, CO₂ et quiz de révision.",
  },
  "/contact": {
    title: "Contact | Lazard Transport — Lycée Simon Lazard",
    description:
      "Contacter l'équipe du projet scolaire Lazard Transport du Lycée Simon Lazard à Sarreguemines, Bac Pro Organisation du transport de marchandises.",
  },
  "/pro": {
    title: "Outils pro transport : tableau de bord, suivi, tournées, flotte, rentabilité | Lazard Transport",
    description:
      "Six outils comme dans une vraie entreprise de transport : tableau de bord avec indicateurs, suivi des expéditions sur carte, optimisation des tournées, gestion de flotte, calculateur de rentabilité et modèles CMR, bon de livraison et facture.",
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
