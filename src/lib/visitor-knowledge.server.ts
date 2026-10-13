// Server-only knowledge retrieval for AlloClient's public sales advisor.
// Uses published blog sections, paragraphs and FAQs, rather than only article titles.
// Nothing from Supabase customer tables, private accounts or admin data is fetched.
import { blogArticles } from "@/lib/blog/catalog";
import type { BlogArticle } from "@/lib/blog/types";

type Fragment = {
  articleSlug: string;
  title: string;
  category: string;
  keyword: string;
  heading: string;
  content: string;
  titleSearch: string;
  headingSearch: string;
  contentSearch: string;
};
type Index = { articles: BlogArticle[]; fragments: Fragment[] };
const STOP_WORDS = new Set(
  "a au aux avec ce ces cette dans de des du elle en est et etre il ils je la le les leur lui mais mes mon ne nos notre nous ou par pas pour que quel quelle quels quelles qui sa se ses son sur tu un une vos votre vous comment quoi pourquoi quand combien faire peut puis dois doit chez alors aussi plus bien sans afin tout tous toute toutes ainsi vers apres avant".split(" "),
);
const MAX_BLOG_CONTEXT_CHARS = 24_000;
const MAX_INDEX_CHARS = 15_000;

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function terms(value: string) {
  return [...new Set(normalize(value).split(" ").filter((word) =>
    word.length > 2 && !STOP_WORDS.has(word),
  ))].slice(0, 35);
}

function validArticle(raw: unknown): raw is BlogArticle {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const article = raw as Partial<BlogArticle>;
  return typeof article.title === "string" && article.title.length > 0 &&
    typeof article.slug === "string" && /^[a-z0-9-]{1,120}$/.test(article.slug) &&
    typeof article.description === "string" && Array.isArray(article.sections) &&
    Array.isArray(article.faq);
}

function fragment(article: BlogArticle, heading: string, content: string): Fragment {
  return {
    articleSlug: article.slug,
    title: article.title,
    category: article.category,
    keyword: article.primaryKeyword,
    heading,
    content: content.slice(0, 2_600),
    titleSearch: normalize(article.title + " " + article.primaryKeyword),
    headingSearch: normalize(heading),
    contentSearch: normalize(content),
  };
}

function chunks(article: BlogArticle) {
  const fragments: Fragment[] = [];
  fragments.push(fragment(
    article, "Résumé et description",
    [article.description, article.summary].filter(Boolean).join("\n"),
  ));
  for (const section of article.sections) {
    if (!section || typeof section.title !== "string" || !Array.isArray(section.paragraphs)) continue;
    const paragraphs = [
      ...section.paragraphs.filter((entry): entry is string => typeof entry === "string"),
      ...(Array.isArray(section.bullets) ? section.bullets.filter((entry): entry is string => typeof entry === "string") : []),
    ];
    let buffer = "";
    let piece = 1;
    for (const paragraph of paragraphs) {
      const trimmed = paragraph.trim();
      if (!trimmed) continue;
      // Split oversized article paragraphs too, so relevant text is never silently discarded.
      for (let index = 0; index < trimmed.length; index += 1_350) {
        const part = trimmed.slice(index, index + 1_350);
        if (buffer && buffer.length + part.length > 2_300) {
          fragments.push(fragment(article, section.title + " (partie " + piece++ + ")", buffer));
          buffer = "";
        }
        buffer += (buffer ? "\n" : "") + part;
      }
    }
    if (buffer) fragments.push(fragment(article, section.title + (piece > 1 ? " (suite)" : ""), buffer));
  }
  for (const answer of article.faq) {
    if (!answer || typeof answer.question !== "string" || typeof answer.answer !== "string") continue;
    fragments.push(fragment(article, "FAQ : " + answer.question, answer.answer));
  }
  return fragments;
}

function makeIndex(articles: BlogArticle[]): Index {
  return { articles, fragments: articles.flatMap(chunks) };
}

// Daily articles published to Supabase. Fetch only public blog content and cache per worker.
let autoCache: { until: number; articles: BlogArticle[] } = { until: 0, articles: [] };
let inFlight: Promise<BlogArticle[]> | undefined;

async function getAutoArticles(): Promise<BlogArticle[]> {
  if (Date.now() < autoCache.until) return autoCache.articles;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      if (!process.env["SUPABASE_URL"] ||
          !(process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"])) {
        return autoCache.articles;
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin
        .from("auto_blog_posts")
        .select("article")
        .order("publish_day", { ascending: false })
        .limit(350);
      if (error) throw new Error(error.message);
      const articles = (data ?? []).map((row) => row.article).filter(validArticle);
      autoCache = { until: Date.now() + 10 * 60_000, articles };
      return articles;
    } catch (error) {
      console.error("[visitor-knowledge] public blog catalog unavailable",
        error instanceof Error ? error.message : "unknown");
      // Failure should not prevent guidance based on static articles.
      autoCache.until = Date.now() + 60_000;
      return autoCache.articles;
    } finally {
      inFlight = undefined;
    }
  })();
  return inFlight;
}

const staticIndex = makeIndex(blogArticles);
let dynamicIndex: { key: string; index: Index } | undefined;

async function allArticlesIndex() {
  const auto = await getAutoArticles();
  if (auto.length === 0) return staticIndex;
  const key = auto.map((article) => article.slug + ":" + article.updatedAt).join("|");
  if (dynamicIndex?.key === key) return dynamicIndex.index;
  const slugs = new Set(staticIndex.articles.map((article) => article.slug));
  const unique = auto.filter((article) => !slugs.has(article.slug));
  const index: Index = {
    articles: [...unique, ...staticIndex.articles],
    fragments: [...unique.flatMap(chunks), ...staticIndex.fragments],
  };
  dynamicIndex = { key, index };
  return index;
}

function score(fragment: Fragment, query: string, tokens: string[]) {
  let total = 0;
  for (const term of tokens) {
    // Word boundaries matter: "chat" should not match "chatgpt" automatically.
    const needle = " " + term + " ";
    const title = " " + fragment.titleSearch + " ";
    const heading = " " + fragment.headingSearch + " ";
    const body = " " + fragment.contentSearch + " ";
    if (title.includes(needle)) total += 13;
    if (heading.includes(needle)) total += 10;
    if (body.includes(needle)) total += 2;
    else if (fragment.contentSearch.includes(term)) total += 0.5;
  }
  if (query.length >= 8 && fragment.titleSearch.includes(query)) total += 30;
  if (query.length >= 8 && fragment.headingSearch.includes(query)) total += 20;
  // Questions and summary chunks can be helpful for a direct answer.
  if (fragment.heading.startsWith("FAQ :")) total *= 1.1;
  return total;
}

export async function relevantPublishedKnowledge(question: string) {
  const { articles, fragments } = await allArticlesIndex();
  const query = normalize(question).slice(0, 600);
  const tokens = terms(question);
  const sorted = fragments
    .map((part) => ({ part, score: score(part, query, tokens) }))
    .filter(({ score: relevance }) => relevance > 0)
    .sort((a, b) => b.score - a.score);

  const selections: Fragment[] = [];
  const perArticle = new Map<string, number>();
  let used = 0;
  for (const hit of sorted) {
    const maxPerArticle = hit.part.titleSearch.includes(query) && query.length >= 8 ? 6 : 4;
    if ((perArticle.get(hit.part.articleSlug) ?? 0) >= maxPerArticle) continue;
    const snippet = hit.part.content.slice(0, 2_000);
    if (used + snippet.length > MAX_BLOG_CONTEXT_CHARS) continue;
    selections.push({ ...hit.part, content: snippet });
    used += snippet.length;
    perArticle.set(hit.part.articleSlug, (perArticle.get(hit.part.articleSlug) ?? 0) + 1);
    if (selections.length >= 16 || used >= MAX_BLOG_CONTEXT_CHARS - 1_500) break;
  }

  // Keep an up-to-date index of all published article titles and links:
  // the model can suggest other topics beyond the retrieved excerpts.
  const byCategory = new Map<string, BlogArticle[]>();
  for (const article of articles) {
    const category = article.category || "Guides";
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category)!.push(article);
  }
  const catalog = [...byCategory].map(([category, list]) =>
    category + " :\n" + list.map((article) =>
      "- " + article.title + " — /blog/" + article.slug,
    ).join("\n"),
  ).join("\n\n").slice(0, MAX_INDEX_CHARS);

  const passages = selections.map((part, i) =>
    "[" + (i + 1) + "] ARTICLE : " + part.title +
    "\nRUBRIQUE : " + part.heading +
    "\nCATÉGORIE : " + part.category +
    "\nSOURCE : /blog/" + part.articleSlug +
    "\nEXTRAIT : " + part.content,
  ).join("\n\n");

  return {
    articleCount: articles.length,
    catalog,
    passages: passages || "Aucun passage du blog correspondant exactement à la question.",
    selectedArticles: [...new Set(selections.map((part) => "/blog/" + part.articleSlug))],
    references: [...new Set(selections.map((part) => part.articleSlug))]
      .slice(0, 3)
      .map((slug) => ({
        url: "/blog/" + slug,
        title: articles.find((article) => article.slug === slug)?.title ?? slug,
      })),
  };
}

export const landingPageKnowledge = [
  "PAGE D'ACCUEIL ALLOCLIENT.FR — CONTENU DES SECTIONS PUBLIQUES",
  "Promesse de la page d'accueil : « Arrêtez de perdre des clients quand personne ne décroche. » AlloClient prend les appels lorsque l'équipe est occupée, peut rester disponible 24h/24 et 7j/7 selon la configuration, évite des interruptions et peut réduire les appels manqués.",
  "Démonstration gratuite depuis le haut de la page : la conseillère de démonstration Olivia appelle le numéro français que le visiteur indique ; pas de création de compte ni de carte bancaire exigée pour demander cette démo. Un e-mail est facultatif. Le site distingue appel en attente, sonnerie, appel en cours, terminé et erreurs. Une option d'appel entrant peut apparaître si un numéro de démonstration est disponible.",
  "Pourquoi AlloClient : automatiser les appels simples sans recruter immédiatement une personne pour décrocher ; disponibilité programmable ; préserver le temps de l'équipe ; toujours garder le transfert à un conseiller humain pour les dossiers qui l'exigent.",
  "Création de l'agent : analyse des pages publiques d'un site internet OU configuration manuelle sans site, puis choix libre du prénom, personnalisation du message d'accueil, de la voix, des connaissances et du transfert, puis choix de forfait, paiement et ligne téléphonique.",
  "Capacités commerciales présentées sur la page : reconnaissance du motif, lecture de commandes sous réserve d'accès et d'identification, suivi de livraison, informations sur produits, gestion de demandes de rappel, horaires et politiques de la boutique, transfert humain, journal d'appels, transcription, résumé, intégrations e-commerce.",
  "Cas d'usage : boutiques de meubles, électroménager, literie, pièces automobiles, entreprises de service et professionnels recevant des appels liés aux rendez-vous et livraisons. Les exemples de conversations de la page sont des démonstrations, pas des garanties de résultats réels.",
  "Simulateur ROI : le visiteur peut estimer l'intérêt de la disponibilité téléphonique et le coût des appels manqués selon ses hypothèses ; ce sont des estimations, pas des économies garanties.",
  "Sections de la page : démonstration téléphonique (#test-ia), pourquoi choisir AlloClient, exemples produit, mise en place, capacités (#capacites), secteurs (#secteurs), estimation des gains (#roi), prix (#tarifs) et questions fréquentes (#faq).",
  "Intégrations visibles : Shopify, WooCommerce et PrestaShop. Les accès commandes/produits/pages restent soumis aux permissions et connecteurs en place.",
  "Choix du service : /choisir permet de sélectionner Standard téléphonique IA ou Prospection commerciale. Onboarding : /onboarding. Essai dans le navigateur : /demo. Comparaison des forfaits : /#tarifs. Blog : /blog/ (l'assistant flottant ne s'affiche pas dans les pages blog, mais peut conseiller avec leurs contenus).",
  "IMPORTANT : les montants de forfait, quotas d'appels et conditions tarifaires proviennent UNIQUEMENT du catalogue de tarification actuel transmis séparément, jamais des anciens textes éditoriaux présents dans des archives de blog.",
].join("\n");
