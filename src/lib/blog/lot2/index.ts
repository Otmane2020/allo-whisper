import type { BlogArticle, EditorialArticle } from "../types";

export const LOT2_PUBLISHED_AT = "2026-09-21";

const editorial: EditorialArticle[] = [];

function countWords(article: EditorialArticle) {
  const parts: string[] = [article.title, article.summary, article.description];
  for (const section of article.sections) {
    parts.push(section.title, ...section.paragraphs, ...(section.bullets ?? []));
  }
  for (const item of article.faq) {
    parts.push(item.question, item.answer);
  }
  return parts.join(" ").trim().split(/\s+/).filter(Boolean).length;
}

export const lot2Articles: BlogArticle[] = editorial.map((article) => {
  const wordCount = countWords(article);
  return {
    ...article,
    publishedAt: LOT2_PUBLISHED_AT,
    updatedAt: LOT2_PUBLISHED_AT,
    wordCount,
    readingMinutes: Math.max(10, Math.ceil(wordCount / 220)),
  } satisfies BlogArticle;
});
