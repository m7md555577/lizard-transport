import { Link, useParams } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BLOG_ARTICLES, findArticle } from "@/lib/blog";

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
    <div className="mx-auto max-w-4xl px-4 py-12">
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
      <div className="mt-9 grid gap-4">
        {BLOG_ARTICLES.map((article) => (
          <article
            key={article.slug}
            className="alive-card overflow-hidden rounded-2xl bg-[#ffffff] ring-1 ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#1e293b] dark:ring-[#334155]"
          >
            <Link href={`/blog/${article.slug}`}>
              <img src={article.image.src} alt={article.image.alt} loading="lazy"
                className="alive-zoom aspect-[16/7] w-full object-cover object-center" />
            </Link>
            <div className="p-6">
            <p className="text-sm font-semibold text-[#9a6206] dark:text-[#f4c06a]">
              {formatDate(article.date, lang)}
            </p>
            <h2 className="mt-1 text-xl font-bold md:text-2xl">
              <Link href={`/blog/${article.slug}`} className="hover:underline">
                {article.title}
              </Link>
            </h2>
            <p className="mt-2 leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">{article.description}</p>
            <Link
              href={`/blog/${article.slug}`}
              className="mt-4 inline-flex items-center gap-1 font-bold text-[#1e3a8a] dark:text-[#f4c06a]"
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
        {formatDate(article.date, lang)} · Lazard Transport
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
    </article>
  );
}
