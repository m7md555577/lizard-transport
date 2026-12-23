// Prerender light + service worker generation (Phase 5, items 26+28).
// Runs after `vite build` (see package.json "build"):
//  1. Static HTML shell per route (/, /transport, /logistique, /contact,
//     /blog, every article, /outils/*) with the correct title, meta
//     description, canonical, OG/Twitter and a visible summary inside
//     #root that React replaces when the SPA boots. Crawlers that do
//     not run JS still see real content; google-site-verification and
//     the rest of the head are copied untouched from index.html.
//  2. dist/public/sw.js with a versioned precache of the app shell and
//     every hashed asset, so the installed PWA works offline.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist", "public");
const SITE = "https://lizard-transport.vercel.app";
const shell = readFileSync(join(dist, "index.html"), "utf8");
if (!shell.includes("google-site-verification")) throw new Error("google-site-verification missing from shell");

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Blog articles parsed from the source of truth (src/lib/blog.ts).
const blogSrc = readFileSync(join(root, "src", "lib", "blog.ts"), "utf8");
const articles = [...blogSrc.matchAll(/slug: "([^"]+)",\s*\n\s*date: "[^"]+",\s*\n\s*category: "[^"]+",\s*\n\s*title: "([^"]+)",\s*\n\s*description:\s*\n?\s*"([^"]+)"/g)]
  .map(m => ({ slug: m[1], title: m[2], description: m[3] }));
if (articles.length < 5) throw new Error(`blog parse found only ${articles.length} articles`);

const ROUTES = [
  { path: "/", file: "index.html",
    title: "Lazard Transport — Outils de transport et de logistique | Bac Pro",
    description: "Outils gratuits Bac Pro transport et logistique : calcul du prix et du coût de transport routier, Incoterms 2020, temps de conduite et repos du chauffeur, ADR, CMR, glossaire.",
    summary: "Outils gratuits de transport et de logistique : calculer un trajet et son prix, le coût de revient CNR, les Incoterms 2020, le planning chauffeur, les documents CMR, les classes ADR, le glossaire et le quiz de révision." },
  { path: "/transport", file: "transport.html",
    title: "Transport routier : prix, itinéraire, chauffeur, Incoterms 2020 | Lazard Transport",
    description: "Calculer un transport routier : prix d'un envoi de palettes, distance et itinéraire, rentabilité, temps de conduite et repos du chauffeur, tableau des Incoterms 2020, suivi d'expédition, tableau de bord, tournées et flotte.",
    summary: "Transport routier : trajet, distance et prix, comparaison de scénarios aller simple / aller-retour avec ou sans péages, coût de revient CNR, planning chauffeur, carte et suivi, Incoterms 2020." },
  { path: "/logistique", file: "logistique.html",
    title: "Logistique : glossaire, ADR, documents CMR, LDM et quiz Bac Pro | Lazard Transport",
    description: "Glossaire logistique Bac Pro en français, anglais et arabe, classes ADR des marchandises dangereuses, documents de transport (CMR), calculateurs LDM, volume, poids taxable, CO₂ et quiz de révision.",
    summary: "Logistique : calculateurs palettes, volume, LDM et CO₂, documents CMR et classes ADR, glossaire en français, anglais et arabe, quiz et entraînement." },
  { path: "/contact", file: "contact.html",
    title: "Contact | Lazard Transport",
    description: "Contacter Lazard Transport : question, correction ou suggestion sur les outils de transport et de logistique.",
    summary: "Contacter Lazard Transport : une question, une correction ou une suggestion sur les outils de transport et de logistique." },
  { path: "/blog", file: "blog.html",
    title: "Blog transport et logistique — révisions Bac Pro | Lazard Transport",
    description: "Articles courts pour réviser le Bac Pro transport : Incoterms 2020 expliqués simplement, temps de conduite et repos du chauffeur, classes ADR, document CMR et calcul du coût de transport routier.",
    summary: "Blog transport et logistique : articles courts sur les Incoterms 2020, le temps de conduite, l'ADR, le document CMR, le coût de transport, les grands ports et le canal de Suez." },
  { path: "/outils/cout-de-revient-cnr", file: "outils/cout-de-revient-cnr.html",
    title: "Calculateur de coût de revient CNR (CK + CC + CJ) | Lazard Transport",
    description: "Calculer le coût de revient d'un transport routier avec le trinôme CNR : coût kilométrique, coût conducteur, coût journalier, coût au km et par palette, prix de vente conseillé.",
    summary: "Coût de revient CNR = CK + CC + CJ : coût kilométrique (carburant, péages, pneumatiques), coût conducteur et coût journalier. Formule, exemple chiffré Paris → Lyon et calculateur de rentabilité." },
  { path: "/outils/poids-taxable", file: "outils/poids-taxable.html",
    title: "Calculateur de poids taxable et poids volumétrique | Lazard Transport",
    description: "Poids taxable = max(poids réel, poids volumétrique). Diviseur 6000 en fret aérien, 5000 en groupage routier : formule, exemple chiffré et calculateur gratuit.",
    summary: "Poids taxable = max(poids réel, poids volumétrique). Poids volumétrique = (L × l × h × quantité) ÷ diviseur, 6000 en aérien et 5000 en groupage routier. Formule, exemple et calculateur." },
  { path: "/outils/incoterms", file: "outils/incoterms.html",
    title: "Incoterms 2020 expliqués : qui paie, qui porte le risque | Lazard Transport",
    description: "Les 11 Incoterms 2020 (EXW, FCA, CPT, CIP, DAP, DPU, DDP, FAS, FOB, CFR, CIF) : tableau complet, transfert de risque et simulateur qui fait quoi.",
    summary: "Les 11 Incoterms 2020 — EXW, FCA, CPT, CIP, DAP, DPU, DDP, FAS, FOB, CFR, CIF : qui organise et paie le transport, l'assurance et la douane, et où le risque passe du vendeur à l'acheteur." },
  ...articles.map(a => ({
    path: `/blog/${a.slug}`, file: `blog/${a.slug}.html`, article: true,
    title: `${a.title} | Lazard Transport`, description: a.description, summary: a.description,
  })),
];

function render(route) {
  const url = route.path === "/" ? `${SITE}/` : `${SITE}${route.path}`;
  let html = shell;
  const set = (re, value) => { html = html.replace(re, value); };
  set(/<title>[^<]*<\/title>/, `<title>${esc(route.title)}</title>`);
  set(/(<meta name="description" content=")[^"]*(")/, `$1${esc(route.description)}$2`);
  set(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`);
  set(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(route.title)}$2`);
  set(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(route.description)}$2`);
  set(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`);
  set(/(<meta property="og:type" content=")[^"]*(")/, `$1${route.article ? "article" : "website"}$2`);
  set(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(route.title)}$2`);
  set(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(route.description)}$2`);
  // Visible summary inside #root; React replaces it on boot, crawlers
  // and no-JS visitors read real content instead of an empty shell.
  const summary = `<div style="max-width:64rem;margin:0 auto;padding:2.5rem 1rem;font-family:'Source Sans 3',system-ui,sans-serif;color:#0f172a">`
    + `<p style="font-size:.75rem;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#162c66">Lazard Transport</p>`
    + `<h1 style="font-size:1.9rem;line-height:1.2;margin:.5rem 0">${esc(route.title.replace(/ \| Lazard Transport$/, ""))}</h1>`
    + `<p style="font-size:1.05rem;line-height:1.6;color:#4b5563">${esc(route.summary)}</p>`
    + `<p><a href="/transport">Transport</a> · <a href="/logistique">Logistique</a> · <a href="/outils/cout-de-revient-cnr">Coût de revient CNR</a> · <a href="/outils/poids-taxable">Poids taxable</a> · <a href="/outils/incoterms">Incoterms 2020</a> · <a href="/blog">Blog</a> · <a href="/contact">Contact</a></p></div>`;
  html = html.replace('<div id="root"></div>', `<div id="root">${summary}</div>`);
  if (!html.includes(route.title.replace(/&/g, "&amp;"))) throw new Error(`title not rendered for ${route.path}`);
  return html;
}

for (const route of ROUTES) {
  const target = join(dist, route.file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, render(route));
}

// ── Service worker ────────────────────────────────────────────────────
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const assets = walk(join(dist, "assets"))
  .filter(f => /\.(js|css)$/.test(f))
  .map(f => "/" + f.slice(dist.length + 1).replace(/\\/g, "/"))
  .sort();
const precache = [
  "/", "/index.html", "/transport", "/logistique", "/contact", "/blog",
  "/outils/cout-de-revient-cnr", "/outils/poids-taxable", "/outils/incoterms",
  ...articles.map(a => `/blog/${a.slug}`),
  "/manifest.webmanifest", "/favicon.ico", "/logo.png",
  "/icons/icon-192.png", "/icons/icon-512.png",
  ...assets,
];
const version = createHash("sha256")
  .update(precache.join("\n"))
  .update(assets.map(a => String(statSync(join(dist, a)).size)).join(","))
  .digest("hex").slice(0, 12);

const sw = `// Lazard Transport service worker — generated at build time by
// scripts/prerender.mjs (version ${version}). Do not edit by hand.
// HTML navigations: network-first, offline fallback to the cached
// page shell. Hashed assets: cache-first. Same-origin images:
// cache-first at runtime. External maps/photos: network, degrade
// gracefully offline. Old caches are deleted on activate.
const CACHE = "lazard-${version}";
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match(req, { ignoreSearch: true }))
            || (await cache.match(url.pathname))
            || (await cache.match("/index.html"));
        })
    );
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: url.pathname.startsWith("/assets/") }).then(hit => {
        if (hit) return hit;
        return fetch(req).then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }
  // Cross-origin (fonts, map tiles, photos): stale-while-revalidate
  // for fonts, plain network for the rest so maps/photos stay fresh
  // and simply fail offline instead of serving wrong tiles.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const hit = await cache.match(req);
        const network = fetch(req).then(res => { cache.put(req, res.clone()).catch(() => {}); return res; }).catch(() => hit);
        return hit || network;
      })
    );
  }
});
`;
writeFileSync(join(dist, "sw.js"), sw);
if (!existsSync(join(dist, "manifest.webmanifest"))) throw new Error("manifest missing from dist");
console.log(`Prerender: ${ROUTES.length} route shells (${articles.length} articles), sw.js version ${version}, ${precache.length} precached URLs.`);
