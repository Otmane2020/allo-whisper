import { blogArticles as previousArticles, isProspectionArticle } from "./articles";
import { lot5Articles } from "./lot5";
import type { BlogArticle } from "./types";

export { isProspectionArticle };

const allArticles: BlogArticle[] = [...lot5Articles, ...previousArticles];

const normalizeKeyword = (value: string) => value.trim().toLocaleLowerCase("fr-FR");

// Slugs must be unique across the whole catalog (one route per article).
const seenSlugs = new Set<string>();
for (const article of allArticles) {
  if (seenSlugs.has(article.slug)) throw new Error(`Duplicate blog slug: ${article.slug}`);
  seenSlugs.add(article.slug);
}

// New lots must not reuse a primary keyword. Older lots contain one historical
// overlap (legacy vs lot3) that is kept as-is to avoid rewriting published articles.
const previousKeywords = new Set(previousArticles.map((a) => normalizeKeyword(a.primaryKeyword)));
const lot5Keywords = new Set<string>();
for (const article of lot5Articles) {
  const keyword = normalizeKeyword(article.primaryKeyword);
  if (previousKeywords.has(keyword) || lot5Keywords.has(keyword)) {
    throw new Error(`Duplicate blog primary keyword: ${article.primaryKeyword}`);
  }
  lot5Keywords.add(keyword);
}

export const blogArticles = allArticles.sort((a, b) =>
  a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0,
);

export function getBlogArticle(slug: string) {
  return blogArticles.find((article) => article.slug === slug);
}
