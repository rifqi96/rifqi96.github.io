-- Phase 2: optional project detail pages and a per-project image gallery.
--
-- A project gets its own page at /projects/<slug> only when it is published
-- AND has_detail_page is on (off by default, so existing projects keep their
-- current card-only behaviour).

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS has_detail_page BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS content TEXT,   -- long-form HTML from the editor
  ADD COLUMN IF NOT EXISTS role TEXT,      -- "Lead frontend", "Solo", ...
  ADD COLUMN IF NOT EXISTS outcome TEXT;   -- one-line result

-- Backfill slugs from titles; duplicates get a short id suffix
WITH base AS (
  SELECT
    id,
    created_at,
    coalesce(
      nullif(
        trim(BOTH '-' FROM lower(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g'))),
        ''
      ),
      'project'
    ) AS slug
  FROM public.projects
  WHERE slug IS NULL
),
ranked AS (
  SELECT
    id,
    slug,
    row_number() OVER (PARTITION BY slug ORDER BY created_at, id) AS n
  FROM base
)
UPDATE public.projects p
SET slug = CASE
  WHEN r.n = 1
    AND NOT EXISTS (
      SELECT 1 FROM public.projects o WHERE o.slug = r.slug AND o.id <> r.id
    )
  THEN r.slug
  ELSE r.slug || '-' || left(r.id::text, 6)
END
FROM ranked r
WHERE p.id = r.id;

ALTER TABLE public.projects
  ADD CONSTRAINT projects_slug_key UNIQUE (slug),
  ADD CONSTRAINT projects_slug_format
    CHECK (slug IS NULL OR slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT projects_detail_needs_slug
    CHECK (NOT has_detail_page OR slug IS NOT NULL);

-- Gallery images, in order, each with an optional caption
CREATE TABLE IF NOT EXISTS public.project_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  media_id UUID NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
  caption TEXT,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, media_id)
);

CREATE INDEX IF NOT EXISTS project_media_project_order_idx
  ON public.project_media (project_id, "order");

ALTER TABLE public.project_media ENABLE ROW LEVEL SECURITY;

-- Visitors see a gallery only when its project is published
CREATE POLICY "Public can view media of published projects"
  ON public.project_media
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.is_published
    )
  );

CREATE POLICY "Superadmin full access"
  ON public.project_media
  FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- Deleting a project removes its gallery rows (cascade); remove the media
-- rows too, which in turn deletes the files (media delete trigger).
CREATE OR REPLACE FUNCTION public.delete_gallery_media_on_project_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.media m
  USING public.project_media pm
  WHERE pm.project_id = OLD.id AND pm.media_id = m.id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trigger_delete_gallery_media_on_project_delete
  ON public.projects;
CREATE TRIGGER trigger_delete_gallery_media_on_project_delete
  BEFORE DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.delete_gallery_media_on_project_delete();
