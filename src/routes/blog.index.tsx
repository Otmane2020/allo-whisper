import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Clock3, Sparkles } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { LogoMark } from "@/components/logo-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { blogArticles, isProspectionArticle } from "@/lib/blog/articles";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    meta: [
      { title: "Blog AlloClient — Agent vocal IA, standard téléphonique et GEO" },
      {
        name: "description",
        content:
          `${blogArticles.length} guides approfondis sur les agents vocaux IA, le standard téléphonique IA, l'e-commerce, le support client, le ROI, le RGPD et la visibilité GEO.`,
      },
      {
        property: "og:title",
        content: "Blog AlloClient — Guides pratiques sur les agents vocaux IA",
      },
      {
        property: "og:description",
        content:
          "Guides de plus de 2 000 mots, structurés pour le SEO et les moteurs de réponse : H1/H2, réponses directes, FAQ, cas concrets et bonnes pratiques.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/blog/" }],
  }),
  component: BlogIndexPage,
});

function BlogIndexPage() {
  const [activeTab, setActiveTab] = useState<"all" | "prospection">("all");
  const visibleArticles = activeTab === "prospection"
    ? blogArticles.filter((article) => isProspectionArticle(article.slug))
    : blogArticles;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <main>
        <section className="border-b border-border bg-[#F5F1E8]">
          <div className="mx-auto max-w-[1280px] px-6 py-16 sm:px-10 lg:px-20 lg:py-24">
            <Badge variant="outline" className="mb-5 bg-background/70">
              <Sparkles className="mr-1 h-3.5 w-3.5" />
              SEO · GEO · AEO
            </Badge>
            <h1 className="max-w-4xl font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Le guide pratique de l'agent vocal IA et du standard téléphonique intelligent
            </h1>
            <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
              {blogArticles.length} articles approfondis conçus pour répondre clairement aux questions que se posent
              les entreprises — et aux requêtes conversationnelles utilisées dans les moteurs de
              réponse. Chaque guide contient une réponse directe, un sommaire, des H2 explicites,
              des cas concrets, une FAQ et des recommandations opérationnelles.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild>
                <a href="/auth?mode=signup&next=/onboarding">
                  Créer mon agent
                  <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href="/#capacites">Découvrir AlloClient</a>
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1280px] px-6 py-14 sm:px-10 lg:px-20 lg:py-20">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                Ressources
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
                {blogArticles.length} guides orientés SEO et GEO
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
              Les articles sont reliés entre eux pour couvrir les intentions informationnelles et
              commerciales : fonctionnement, intégrations, sécurité, coûts, mesure et déploiement.
            </p>
          </div>

          <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label="Catégories du blog">
            <Button type="button" variant={activeTab === "all" ? "default" : "outline"} onClick={() => setActiveTab("all")} role="tab" aria-selected={activeTab === "all"}>Tous les guides</Button>
            <Button type="button" variant={activeTab === "prospection" ? "default" : "outline"} onClick={() => setActiveTab("prospection")} role="tab" aria-selected={activeTab === "prospection"}>Prospection</Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {visibleArticles.map((article) => (
              <article
                key={article.slug}
                className="group flex h-full flex-col rounded-3xl border border-border bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                {article.heroImage ? (
                  <a href={`/blog/${article.slug}`} className="-mx-6 -mt-6 mb-5 block overflow-hidden rounded-t-3xl border-b border-border">
                    <img
                      src={article.heroImage}
                      alt={article.heroAlt ?? article.title}
                      className="aspect-[16/8] w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                      loading="lazy"
                    />
                  </a>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="secondary">{article.category}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" />
                    {article.readingMinutes} min
                  </span>
                </div>
                <h2 className="mt-5 font-display text-2xl font-bold leading-tight tracking-tight">
                  <a href={`/blog/${article.slug}`} className="transition group-hover:text-primary">
                    {article.title}
                  </a>
                </h2>
                <p className="mt-4 line-clamp-4 text-sm leading-6 text-muted-foreground">
                  {article.description}
                </p>
                <div className="mt-auto pt-6">
                  <a
                    href={`/blog/${article.slug}`}
                    className="inline-flex items-center text-sm font-semibold text-primary"
                  >
                    Lire le guide
                    <ArrowRight className="ml-1.5 h-4 w-4 transition group-hover:translate-x-0.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-secondary/40">
          <div className="mx-auto grid max-w-[1280px] gap-8 px-6 py-14 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:px-20">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                Pourquoi cette structure
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
                Des contenus faciles à lire, à indexer et à résumer
              </h2>
              <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">
                Une page GEO utile ne se contente pas de répéter un mot-clé. Elle donne une réponse
                explicite, définit les entités, explique le fonctionnement, les limites et les
                critères de décision, puis relie le sujet aux questions voisines. C'est le modèle
                utilisé pour l'ensemble des guides AlloClient.
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-background p-6">
              <ul className="space-y-3 text-sm leading-6 text-muted-foreground">
                <li>• Un seul H1 clair par article.</li>
                <li>• H2 descriptifs et sommaire cliquable.</li>
                <li>• Réponse courte exploitable par les moteurs de réponse.</li>
                <li>• Plus de 2 000 mots rendus par article.</li>
                <li>• FAQ visible + données structurées FAQPage.</li>
                <li>• Maillage interne et CTA de conversion en fin d'article.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 py-10 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-20">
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
