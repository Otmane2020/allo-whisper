CREATE TABLE public.auto_blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  primary_keyword text NOT NULL,
  publish_day date NOT NULL UNIQUE,
  article jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.auto_blog_posts TO anon, authenticated;
GRANT ALL ON public.auto_blog_posts TO service_role;
ALTER TABLE public.auto_blog_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read auto blog posts" ON public.auto_blog_posts FOR SELECT TO anon, authenticated USING (true);