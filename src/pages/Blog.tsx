import { Link, useParams } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BLOG_ARTICLES, findArticle, prevNextArticle, readingTimeMinutes, relatedArticles } from "@/lib/blog";

type Lang = "en" | "fr" | "ar";
const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

function formatDate(iso: string, lang: Lang) {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function BlogList() {
  const { lang } = useApp();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#162c66] dark:text-[#f4c06a]">
        Lazard Transport
      </p>
      <h1 className="mt-2 text-3xl font-bold md:text-4xl">
        {pick(lang, "Blog — transport & logistics notes", "Blog — notes transport et logistique", "المدونة — ملاحظات النقل واللوجستيك")}
      </h1>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
        {pick(
          lang,
          "Short articles to revise the Bac Pro Organisation du transport de marchandises: Incoterms, driver rules, ADR, CMR and transport costs. Articles are written in French, the language of the exam.",
          "Des articles courts pour réviser le Bac Pro Organisation du transport de marchandises : Incoterms, temps du chauffeur, ADR, CMR et coût du transport.",
          "مقالات قصيرة لمراجعة البكالوريا المهنية في تنظيم نقل البضائع: الإنكوترمز وأوقات السائق وADR وCMR وتكلفة النقل. المقالات مكتوبة بالفرنسية، لغة الامتحان."
        )}
      </p>
      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BLOG_ARTICLES.map((article) => (
          <article
            key={article.slug}
            className="alive-card overflow-hidden rounded-2xl bg-[#ffffff] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]"
          >
            <Link href={`/blog/${article.slug}`}>
              <img src={article.image.src} alt={article.image.alt} loading="lazy"
                className="alive-zoom aspect-[16/9] w-full object-cover object-center" />
            </Link>
            <div className="p-4">
            <p className="text-xs font-semibold text-[#9a6206] dark:text-[#f4c06a]">
              {article.category} · {formatDate(article.date, lang)} · {readingTimeMinutes(article)} min
            </p>
            <h2 className="mt-1 line-clamp-3 text-lg font-bold leading-snug">
              <Link href={`/blog/${article.slug}`} className="hover:underline">
                {article.title}
              </Link>
            </h2>
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{article.description}</p>
            <Link
              href={`/blog/${article.slug}`}
              aria-label={`${pick(lang, "Read the article", "Lire l'article", "اقرأ المقال")} : ${article.title}`}
              className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#1e3a8a] dark:text-[#f4c06a]"
            >
              {pick(lang, "Read the article", "Lire l'article", "اقرأ المقال")}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function BlogArticlePage() {
  const { lang } = useApp();
  const params = useParams<{ slug: string }>();
  const article = findArticle(params.slug ?? "");

  if (!article) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">
          {pick(lang, "Article not found", "Article introuvable", "المقال غير موجود")}
        </h1>
        <Link href="/blog" className="mt-6 inline-flex items-center gap-2 font-bold text-[#1e3a8a] dark:text-[#f4c06a]">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {pick(lang, "Back to the blog", "Retour au blog", "عودة إلى المدونة")}
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-bold text-[#1e3a8a] dark:text-[#f4c06a]">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {pick(lang, "Blog", "Blog", "المدونة")}
      </Link>
      <p className="mt-6 text-sm font-semibold text-[#9a6206] dark:text-[#f4c06a]">
        {article.category} · {formatDate(article.date, lang)} · {readingTimeMinutes(article)} min · Lazard Transport
      </p>
      <h1 className="mt-2 text-3xl font-bold leading-tight md:text-4xl">{article.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{article.description}</p>
      <figure className="mt-7 overflow-hidden rounded-2xl shadow-md ring-1 ring-[#0f172a]/15">
        <img src={article.image.src} alt={article.image.alt}
          className="aspect-[16/8] w-full object-cover object-center" />
      </figure>

      {article.sections.map((section) => (
        <section key={section.heading} className="mt-9">
          <h2 className="text-2xl font-bold">{section.heading}</h2>
          {section.paragraphs.map((paragraph, i) => (
            <p key={i} className="mt-3 text-lg leading-relaxed text-[#334155] dark:text-[#e2e8f0]">
              {paragraph}
            </p>
          ))}
        </section>
      ))}


      {article.slug === "incoterms-2020-expliques-simplement" && (
        <section className="mt-9" aria-label="Tableau des 11 Incoterms 2020">
          <h2 className="text-2xl font-bold">Les 11 Incoterms 2020 en un tableau</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-[#e2e8f0] dark:ring-[#334155]">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="bg-[#162c66] text-white">
                  <th className="px-3 py-2">Règle</th><th className="px-3 py-2">Famille</th>
                  <th className="px-3 py-2">Risque transféré</th><th className="px-3 py-2">Transport principal</th>
                  <th className="px-3 py-2">Douane import</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["EXW", "Tous modes", "Aux locaux du vendeur", "Acheteur", "Acheteur"],
                  ["FCA", "Tous modes", "Remise au transporteur / lieu convenu", "Acheteur", "Acheteur"],
                  ["CPT", "Tous modes", "Remise au 1er transporteur", "Vendeur", "Acheteur"],
                  ["CIP", "Tous modes", "Remise au 1er transporteur (+ assurance vendeur)", "Vendeur", "Acheteur"],
                  ["DAP", "Tous modes", "À destination, prêt à décharger", "Vendeur", "Acheteur"],
                  ["DPU", "Tous modes", "À destination, déchargé", "Vendeur", "Acheteur"],
                  ["DDP", "Tous modes", "À destination, droits acquittés", "Vendeur", "Vendeur"],
                  ["FAS", "Maritime", "Le long du navire (port de départ)", "Acheteur", "Acheteur"],
                  ["FOB", "Maritime", "À bord (port de départ)", "Acheteur", "Acheteur"],
                  ["CFR", "Maritime", "À bord (port de départ), fret payé", "Vendeur", "Acheteur"],
                  ["CIF", "Maritime", "À bord (port de départ), fret + assurance payés", "Vendeur", "Acheteur"],
                ].map(([code, fam, risk, transport, customs]) => (
                  <tr key={code} className="border-t border-[#e2e8f0] odd:bg-[#f8fafc] dark:border-[#334155] dark:odd:bg-[#1e293b]">
                    <td className="px-3 py-2 font-black text-[#1e3a8a] dark:text-[#f4c06a]">{code}</td>
                    <td className="px-3 py-2">{fam}</td><td className="px-3 py-2">{risk}</td>
                    <td className="px-3 py-2">{transport}</td><td className="px-3 py-2">{customs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-[#4b5563] dark:text-[#cbd5e1]">Toujours écrire règle + lieu convenu + « Incoterms® 2020 », ex. « DAP Lyon, Incoterms® 2020 ».</p>
        </section>
      )}
      <nav
        aria-label={pick(lang, "Related tools", "Outils liés", "أدوات مرتبطة")}
        className="mt-12 rounded-2xl bg-[#f1f5f9] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]"
      >
        <h2 className="text-lg font-bold">
          {pick(lang, "Practise on this site", "S'entraîner sur ce site", "تدرّب على هذا الموقع")}
        </h2>
        <ul className="mt-3 space-y-2">
          {article.links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="inline-flex items-center gap-1 font-bold text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">
                {link.label}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {(() => {
        const { prev, next } = prevNextArticle(article.slug);
        const related = relatedArticles(article.slug, 2);
        const card = "block rounded-2xl bg-[#ffffff] p-4 ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]";
        return (
          <nav aria-label={pick(lang, "More articles", "Autres articles", "مقالات أخرى")} className="mt-10">
            <div className="grid gap-3 sm:grid-cols-2">
              {prev && (
                <Link href={`/blog/${prev.slug}`} className={card} aria-label={`${pick(lang, "Previous article", "Article précédent", "المقال السابق")} : ${prev.title}`}>
                  <span className="text-xs font-bold uppercase tracking-wide text-[#9a6206] dark:text-[#f4c06a]">← {pick(lang, "Previous", "Précédent", "السابق")}</span>
                  <span className="mt-1 block font-bold leading-snug">{prev.title}</span>
                  <span className="mt-1 block text-xs text-[#64748b] dark:text-[#cbd5e1]">{prev.category} · {readingTimeMinutes(prev)} min</span>
                </Link>
              )}
              {next && (
                <Link href={`/blog/${next.slug}`} className={card} aria-label={`${pick(lang, "Next article", "Article suivant", "المقال التالي")} : ${next.title}`}>
                  <span className="text-xs font-bold uppercase tracking-wide text-[#9a6206] dark:text-[#f4c06a]">{pick(lang, "Next", "Suivant", "التالي")} →</span>
                  <span className="mt-1 block font-bold leading-snug">{next.title}</span>
                  <span className="mt-1 block text-xs text-[#64748b] dark:text-[#cbd5e1]">{next.category} · {readingTimeMinutes(next)} min</span>
                </Link>
              )}
            </div>
            {related.length > 0 && (
              <>
                <h2 className="mt-8 text-lg font-bold">{pick(lang, "Related articles", "Articles liés", "مقالات ذات صلة")}</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {related.map(r => (
                    <Link key={r.slug} href={`/blog/${r.slug}`} className={card} aria-label={`${pick(lang, "Read the article", "Lire l'article", "اقرأ المقال")} : ${r.title}`}>
                      <span className="text-xs font-semibold text-[#9a6206] dark:text-[#f4c06a]">{r.category} · {readingTimeMinutes(r)} min</span>
                      <span className="mt-1 block font-bold leading-snug">{r.title}</span>
                    </Link>
                  ))}
                </div>
              </>
            )}
            <Link href="/blog" className="mt-8 inline-flex items-center gap-2 font-bold text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {pick(lang, "Back to the blog", "Retour au blog", "عودة إلى المدونة")}
            </Link>
          </nav>
        );
      })()}
    </article>
  );
}
