import { createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Sparkles } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { LogoMark } from "@/components/logo-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBlogArticle, blogArticles, isProspectionArticle } from "@/lib/blog/catalog";
import { getAutoBlogPost } from "@/lib/blog/auto.functions";

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const article = getBlogArticle(params.slug) ?? (await getAutoBlogPost({ data: { slug: params.slug } }));
    if (!article) throw notFound();
    return article;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.metaTitle ?? "Blog AlloClient" },
      {
        name: "description",
        content:
          loaderData?.description ??
          "Guide AlloClient sur les agents vocaux IA et l'accueil téléphonique intelligent.",
      },
      {
        property: "og:title",
        content: loaderData?.metaTitle ?? "Blog AlloClient",
      },
      {
        property: "og:description",
        content: loaderData?.description ?? "",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(loaderData?.heroImage
        ? [
            { property: "og:image", content: loaderData.heroImage },
            { name: "twitter:image", content: loaderData.heroImage },
          ]
        : []),
    ],
    links: loaderData
      ? [{ rel: "canonical", href: `/blog/${loaderData.slug}` }]
      : [],
  }),
  component: BlogArticlePage,
});

function formatArticleDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function BlogArticlePage() {
  const article = Route.useLoaderData();
  const isProspection = isProspectionArticle(article.slug);
  const related = article.relatedSlugs
    .map((slug) => blogArticles.find((item) => item.slug === slug))
    .filter(Boolean);

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: {
      "@type": "Organization",
      name: "AlloClient",
    },
    publisher: {
      "@type": "Organization",
      name: "AlloClient",
    },
    mainEntityOfPage: `/blog/${article.slug}`,
    wordCount: article.wordCount,
    inLanguage: "fr-FR",
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: article.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Accueil",
        item: "/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blog",
        item: "/blog/",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: article.title,
        item: `/blog/${article.slug}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <SiteHeader />

      <main>
        <header className="border-b border-border bg-[#F5F1E8]">
          <div className="mx-auto max-w-[1160px] px-6 py-12 sm:px-10 lg:px-16 lg:py-16">
            <a
              href="/blog/"
              className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Tous les articles
            </a>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Badge variant="secondary">{article.category}</Badge>
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock3 className="h-4 w-4" />
                {article.readingMinutes} min
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CalendarDays className="h-4 w-4" />
                {formatArticleDate(article.publishedAt)}
              </span>
            </div>

            <h1 className="mt-6 max-w-5xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              {article.title}
            </h1>

            <p className="mt-6 max-w-4xl text-lg leading-8 text-muted-foreground">
              {article.description}
            </p>

            {article.heroImage ? (
              <figure className="mt-8 overflow-hidden rounded-3xl border border-border bg-background shadow-sm">
                <img
                  src={article.heroImage}
                  alt={article.heroAlt ?? article.title}
                  className="aspect-[16/7] w-full object-cover"
                  loading="eager"
                />
              </figure>
            ) : null}

            <div className="mt-8 rounded-3xl border border-border bg-background/80 p-6 shadow-sm">
              <div className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                Réponse courte
              </div>
              <p className="mt-3 leading-7 text-[#3E4B44]">{article.summary}</p>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1160px] gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-16 lg:py-16">
          <aside className="lg:sticky lg:top-28 lg:h-fit">
            <nav
              aria-label="Sommaire de l'article"
              className="rounded-2xl border border-border bg-card p-5"
            >
              <p className="font-display text-lg font-bold">Sommaire</p>
              <ol className="mt-4 space-y-2">
                {article.sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block text-sm leading-5 text-muted-foreground transition hover:text-primary"
                    >
                      {index + 1}. {section.title}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="#faq"
                    className="block text-sm leading-5 text-muted-foreground transition hover:text-primary"
                  >
                    {article.sections.length + 1}. FAQ
                  </a>
                </li>
              </ol>
            </nav>
          </aside>

          <article className="min-w-0">
            <div className="mb-10 rounded-2xl border border-border bg-secondary/30 p-5 text-sm leading-6 text-muted-foreground">
              Mot-clé principal : <strong className="text-foreground">{article.primaryKeyword}</strong>
              {" · "}
              {article.wordCount.toLocaleString("fr-FR")} mots
            </div>

            <div className="space-y-14">
              {article.sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-28">
                  <h2 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                    {section.title}
                  </h2>
                  <div className="mt-6 space-y-5 text-[17px] leading-8 text-[#3E4B44]">
                    {section.paragraphs.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                  {section.bullets?.length ? (
                    <ul className="mt-6 grid gap-3">
                      {section.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>

            <section id="faq" className="mt-16 scroll-mt-28 border-t border-border pt-14">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">FAQ</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Questions fréquentes sur {article.primaryKeyword}
              </h2>
              <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-card">
                {article.faq.map((item) => (
                  <div key={item.question} className="p-6">
                    <h3 className="font-display text-xl font-bold">{item.question}</h3>
                    <p className="mt-3 text-[16px] leading-7 text-muted-foreground">{item.answer}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-16 overflow-hidden rounded-3xl bg-foreground p-7 text-background sm:p-10">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-background/70">
                Passer de la lecture au test
              </p>
              <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Créez votre agent téléphonique IA AlloClient
              </h2>
              <p className="mt-4 max-w-2xl leading-7 text-background/80">
                Configurez votre accueil, votre voix, vos règles de transfert et, si nécessaire,
                connectez votre boutique pour que l'agent puisse répondre à partir de vos données
                autorisées. Testez le résultat avant de l'utiliser avec vos clients.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild className="bg-background text-foreground hover:bg-background/90">
                  <a href="/auth?mode=signup&next=/onboarding">
                    Créer mon agent
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="border-background/30 bg-transparent text-background hover:bg-background/10 hover:text-background"
                >
                  <a href="/demo">Voir la démo</a>
                </Button>
              </div>
            </section>

            {isProspection ? (
              <section className="mt-16 rounded-3xl border border-primary/25 bg-primary/5 p-7 sm:p-9">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                  Prospection IA · activation sur demande
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">
                  Vous voulez un agent IA dédié à votre prospection ?
                </h2>
                <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">
                  AlloClient peut mettre en place un agent de prospection IA adapté à votre activité,
                  vos scénarios d'appel, votre qualification et vos règles de suivi. Cette fonction
                  est activée sur demande afin de préparer le périmètre avec votre équipe.
                </p>
                <Button asChild className="mt-6">
                  <a href="/auth?mode=signup&next=/onboarding">
                    Contactez-nous pour votre agent de prospection IA
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              </section>
            ) : null}

            <section className="mt-16 border-t border-border pt-12">
              <h2 className="font-display text-2xl font-bold tracking-tight">
                À lire ensuite
              </h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {related.map((item) =>
                  item ? (
                    <a
                      key={item.slug}
                      href={`/blog/${item.slug}`}
                      className="group rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:shadow-sm"
                    >
                      <Badge variant="secondary">{item.category}</Badge>
                      <h3 className="mt-4 font-display text-lg font-bold leading-snug group-hover:text-primary">
                        {item.title}
                      </h3>
                      <span className="mt-4 inline-flex items-center text-sm font-semibold text-primary">
                        Lire
                        <ArrowRight className="ml-1 h-4 w-4" />
                      </span>
                    </a>
                  ) : null,
                )}
              </div>
            </section>

            <section className="mt-10 rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center">
              <p className="font-display text-2xl font-bold">Prêt à tester sur vos propres appels ?</p>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Créez votre agent AlloClient, personnalisez son accueil et testez-le avant activation.
              </p>
              <Button asChild className="mt-5">
                <a href="/auth?mode=signup&next=/onboarding">
                  Créer mon agent gratuitement
                  <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </section>
          </article>
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-6 px-6 py-10 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-16">
          <a href="/" className="flex items-center gap-3 font-display text-xl font-bold">
            <LogoMark />
            AlloClient
          </a>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <a href="/#capacites" className="hover:text-foreground">Produit</a>
            <a href="/#tarifs" className="hover:text-foreground">Tarifs</a>
            <a href="/blog/" className="hover:text-foreground">Blog</a>
            <a href="/mentions-legales" className="hover:text-foreground">Mentions légales</a>
            <a href="/confidentialite" className="hover:text-foreground">Confidentialité</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
