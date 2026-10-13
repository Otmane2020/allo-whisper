import { createFileRoute } from "@tanstack/react-router";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// Daily auto-publication. The unique publish_day column caps generation at one
// article per day, so replaying this public endpoint cannot multiply AI spend.
export const Route = createFileRoute("/api/public/hooks/auto-blog")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace("Bearer ", "");
        if (!token) return json({ error: "Unauthorized" }, 401);
        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return json({ error: "AI not configured" }, 500);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { blogArticles } = await import("@/lib/blog/catalog");
        const { generateArticle, slugify } = await import("@/lib/blog/auto.server");

        const day = new Date().toISOString().slice(0, 10);
        const { data: existing, error } = await supabaseAdmin
          .from("auto_blog_posts")
          .select("slug, primary_keyword, publish_day, article");
        if (error) return json({ error: "read failed" }, 500);
        if (existing.some((p) => p.publish_day === day)) return json({ ok: true, skipped: "already published today" });

        const titles = [
          ...existing.map((p) => (p.article as { title?: string }).title ?? ""),
          ...blogArticles.map((a) => a.title),
        ];
        const keywords = [...existing.map((p) => p.primary_keyword), ...blogArticles.map((a) => a.primaryKeyword)];
        const related = blogArticles.filter((a) => /standard|accueil|t[ée]l[ée]phon/i.test(a.title)).map((a) => a.slug);
        const shuffled = related.sort(() => Math.random() - 0.5);

        try {
          const article = await generateArticle({
            apiKey,
            existingKeywords: keywords,
            existingTitles: titles,
            relatedSlugs: shuffled,
            day,
          });
          const taken = new Set([...existing.map((p) => p.slug), ...blogArticles.map((a) => a.slug)]);
          let slug = article.slug || slugify(article.title);
          if (taken.has(slug)) slug = `${slug}-${day}`;
          article.slug = slug;
          const { error: insertError } = await supabaseAdmin.from("auto_blog_posts").insert({
            slug,
            primary_keyword: article.primaryKeyword,
            publish_day: day,
            article: JSON.parse(JSON.stringify(article)),
          });
          if (insertError) {
            if (insertError.code === "23505") return json({ ok: true, skipped: "already published today" });
            return json({ error: insertError.message }, 500);
          }
          return json({ ok: true, slug, words: article.wordCount });
        } catch (e) {
          console.error("[auto-blog] failed", e);
          return json({ ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "generation failed" });
        }
      },
    },
  },
});
