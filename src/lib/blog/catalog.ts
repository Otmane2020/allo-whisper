import { blogArticles as previousArticles, isProspectionArticle } from "./articles";
import { lot5Articles } from "./lot5";
import type { BlogArticle } from "./types";

export { isProspectionArticle };

const allArticles: BlogArticle[] = [...lot5Articles, ...previousArticles];

const seenSlugs = new Set<string>();
const seenKeywords = new Set<string>();
for (const article of allArticles) {
  if (seenSlugs.has(article.slug)) throw new Error(`Duplicate blog slug: ${article.slug}`);
  const keyword = article.primaryKeyword.trim().toLocaleLowerCase("fr-FR");
  if (seenKeywords.has(keyword)) throw new Error(`Duplicate blog primary keyword: ${article.primaryKeyword}`);
  seenSlugs.add(article.slug);
  seenKeywords.add(keyword);
}

export const blogArticles = allArticles.sort((a, b) =>
  a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0,
);

export function getBlogArticle(slug: string) {
  return blogArticles.find((article) => article.slug === slug);
}
