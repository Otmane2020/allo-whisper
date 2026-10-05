export type BlogFaq = {
  question: string;
  answer: string;
};

export type BlogSection = {
  id: string;
  title: string;
  titleLevel?: 2 | 3;
  paragraphs: string[];
  bullets?: string[];
};

export type BlogArticle = {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  category: string;
  primaryKeyword: string;
  summary: string;
  publishedAt: string;
  updatedAt: string;
  sections: BlogSection[];
  faq: BlogFaq[];
  wordCount: number;
  readingMinutes: number;
  relatedSlugs: string[];
  heroImage?: string | undefined;
  heroAlt?: string | undefined;
};

/** Article rédigé à la main : les métriques sont calculées à la compilation. */
export type EditorialArticle = Omit<
  BlogArticle,
  "wordCount" | "readingMinutes" | "publishedAt" | "updatedAt"
>;
