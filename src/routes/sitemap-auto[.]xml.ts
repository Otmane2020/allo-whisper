import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sitemap-auto.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { listAutoBlogPosts } = await import("@/lib/blog/auto.functions");
        const posts = await listAutoBlogPosts();
        const urls = posts
          .map(
            (p) =>
              `<url><loc>https://alloclient.fr/blog/${p.slug}</loc><lastmod>${p.updatedAt}</lastmod></url>`,
          )
          .join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } },
        );
      },
    },
  },
});
