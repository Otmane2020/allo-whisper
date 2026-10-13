import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { BlogArticle } from "./types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const listAutoBlogPosts = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("auto_blog_posts")
    .select("article")
    .order("publish_day", { ascending: false })
    .limit(1000);
  if (error) {
    console.error("[auto-blog] list", error.message);
    return [] as BlogArticle[];
  }
  return data.map((r) => r.article as unknown as BlogArticle);
});

export const getAutoBlogPost = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    const { data: row } = await publicClient()
      .from("auto_blog_posts")
      .select("article")
      .eq("slug", data.slug)
      .maybeSingle();
    return (row?.article as unknown as BlogArticle | undefined) ?? null;
  });
