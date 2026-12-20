-- Bring blog posts in line with project pages: AI brief, a checked page
-- address, and a publish date that is enforced (a post dated in the future
-- stays hidden until then).

-- 1. Interview answers of the AI writer (same as projects.ai_brief)
ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS ai_brief JSONB;

-- 2. Existing rows: fill what the rules below rely on
UPDATE public.blog_posts SET is_published = false WHERE is_published IS NULL;
UPDATE public.blog_posts SET "order" = 0 WHERE "order" IS NULL;
UPDATE public.blog_posts
SET published_at = coalesce(created_at, now())
WHERE is_published AND published_at IS NULL;

-- Addresses the old editor could produce ("", "-foo", "foo_bar")
WITH base AS (
  SELECT
    id,
    created_at,
    coalesce(
      nullif(
        trim(BOTH '-' FROM lower(regexp_replace(slug, '[^a-zA-Z0-9]+', '-', 'g'))),
        ''
      ),
      'post'
    ) AS slug
  FROM public.blog_posts
  WHERE slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
),
ranked AS (
  SELECT
    id,
    slug,
    row_number() OVER (PARTITION BY slug ORDER BY created_at, id) AS n
  FROM base
)
UPDATE public.blog_posts p
SET slug = CASE
  WHEN r.n = 1
    AND NOT EXISTS (
      SELECT 1 FROM public.blog_posts o WHERE o.slug = r.slug AND o.id <> r.id
    )
  THEN r.slug
  ELSE r.slug || '-' || left(r.id::text, 6)
END
FROM ranked r
WHERE p.id = r.id;

ALTER TABLE public.blog_posts
  ALTER COLUMN is_published SET NOT NULL,
  ALTER COLUMN "order" SET NOT NULL,
  ADD CONSTRAINT blog_posts_slug_format
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT blog_posts_published_needs_date
    CHECK (NOT is_published OR published_at IS NOT NULL);

-- 3. Visitors see a post once it is published and its date has come. Two
--    policies allowed every published post; both have to go, as any one
--    matching policy is enough to read a row.
DROP POLICY IF EXISTS "Anyone can view published blog posts"
  ON public.blog_posts;
DROP POLICY IF EXISTS "Allow read access for published posts"
  ON public.blog_posts;

CREATE POLICY "Anyone can view live blog posts"
  ON public.blog_posts
  FOR SELECT
  TO anon, authenticated
  USING (is_published AND published_at <= now());

-- 4. The AI brief is working notes: visitors can't read that column. A new
--    column the public site needs has to be added to this list.
REVOKE SELECT ON public.blog_posts FROM anon;
GRANT SELECT (
  id, title, slug, description, content, tags, image_url, media_id,
  is_published, published_at, "order", created_at, updated_at
) ON public.blog_posts TO anon;

-- 5. Keep updated_at true (sitemap lastmod). Only for changes to the post
--    itself, so reordering the list doesn't touch it.
DROP TRIGGER IF EXISTS update_blog_posts_modtime ON public.blog_posts;
CREATE TRIGGER update_blog_posts_modtime
  BEFORE UPDATE OF
    title, slug, description, content, tags, image_url, media_id
  ON public.blog_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_modified_column();
