-- Media library: one file can be used by several items, and files are deleted
-- in a way Supabase's hosted storage accepts.
--
-- Run this after 20261221000000_content_drafts.sql and before deploying the
-- console that uses it.

-- 1. Deleting files. Storage rejects `DELETE FROM storage.objects` (it left the
--    file itself behind), which made every delete of a `media` row fail. The
--    row's file is now noted here, and the console deletes it through the
--    Storage API.
CREATE TABLE IF NOT EXISTS public.media_deletions (
  bucket_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket_name, storage_path)
);

ALTER TABLE public.media_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_deletions FROM anon, authenticated;
GRANT SELECT, DELETE ON public.media_deletions TO authenticated;

CREATE POLICY "Superadmin full access"
  ON public.media_deletions
  FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE OR REPLACE FUNCTION public.handle_media_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Nothing to do when the file went first and took this row along
  INSERT INTO public.media_deletions (bucket_name, storage_path)
  SELECT o.bucket_id, o.name
  FROM storage.objects o
  WHERE o.bucket_id = OLD.bucket_name AND o.name = OLD.storage_path
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END;
$$;

-- 2. Every text that can refer to a file: the items, their drafts and their
--    history. Covers, logos and galleries refer to it by id, images in a text
--    by address.
CREATE OR REPLACE FUNCTION public.media_sources()
RETURNS TABLE (entity_type TEXT, entity_id UUID, place TEXT, body TEXT)
LANGUAGE sql
STABLE
AS $$
  SELECT 'blog_post', b.id, 'item',
    concat_ws(' ', b.media_id, b.image_url, b.content)
  FROM public.blog_posts b
  UNION ALL
  SELECT 'project', p.id, 'item',
    concat_ws(' ', p.media_id, p.image_url, p.content, (
      SELECT string_agg(g.media_id::text, ' ')
      FROM public.project_media g WHERE g.project_id = p.id
    ))
  FROM public.projects p
  UNION ALL
  SELECT 'work_experience', w.id, 'item',
    concat_ws(' ', w.company_logo_media_id, w.company_logo_url)
  FROM public.work_experiences w
  UNION ALL
  SELECT d.entity_type, d.entity_id, 'draft', d.data::text
  FROM public.content_drafts d
  UNION ALL
  SELECT v.entity_type, v.entity_id, 'history', v.data::text
  FROM public.content_versions v;
$$;

-- The part of a file's address that is the same however it's encoded:
-- "/media/blog/1766221200000-" of "blog/1766221200000-my photo.png"
CREATE OR REPLACE FUNCTION public.media_address(p_bucket TEXT, p_path TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT '/' || p_bucket || '/' || coalesce(
    substring(p_path FROM '^(?:.*/)?[0-9]{10,}-'),
    replace(p_path, ' ', '%20')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_media_used(p_media_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.media m, public.media_sources() s
    WHERE m.id = p_media_id
      AND (
        position(m.id::text IN s.body) > 0
        OR position(
          public.media_address(m.bucket_name, m.storage_path) IN s.body
        ) > 0
      )
  );
$$;

-- 3. A file goes when nothing refers to it any more, now also counting images
--    in a text. Files uploaded in the media library stay until they're deleted
--    there.
CREATE OR REPLACE FUNCTION public.delete_media_if_unused(p_media_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.media m
  WHERE m.id = p_media_id
    AND coalesce(m.metadata ->> 'library', '') <> 'true'
    AND NOT public.is_media_used(m.id);
$$;

-- 4. Deleting an item deleted its files even when another item used them.
--    The draft and history are gone by then: triggers run in name order.
CREATE OR REPLACE FUNCTION public.delete_media_on_blog_post_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.delete_media_if_unused(OLD.media_id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_media_on_project_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.delete_media_if_unused(OLD.media_id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_media_on_work_experience_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.delete_media_if_unused(OLD.company_logo_media_id);
  RETURN NULL;
END;
$$;

-- The gallery's rows go with the project, so look at each file after its row
DROP TRIGGER IF EXISTS trigger_delete_gallery_media_on_project_delete
  ON public.projects;
DROP FUNCTION IF EXISTS public.delete_gallery_media_on_project_delete();

CREATE OR REPLACE FUNCTION public.clean_up_gallery_media()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.delete_media_if_unused(OLD.media_id);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS clean_up_gallery_media ON public.project_media;
CREATE TRIGGER clean_up_gallery_media
  AFTER DELETE ON public.project_media
  FOR EACH ROW EXECUTE FUNCTION public.clean_up_gallery_media();

-- 5. For the library: where each file is used, and deleting an unused one
CREATE OR REPLACE FUNCTION public.get_media_usage()
RETURNS TABLE (
  media_id UUID,
  entity_type TEXT,
  entity_id UUID,
  place TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmins can see where files are used'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN QUERY
  WITH sources AS MATERIALIZED (SELECT * FROM public.media_sources())
  SELECT DISTINCT m.id, s.entity_type, s.entity_id, s.place
  FROM public.media m
  JOIN sources s ON
    position(m.id::text IN s.body) > 0
    OR position(
      public.media_address(m.bucket_name, m.storage_path) IN s.body
    ) > 0;
END;
$$;

-- Tells whether it was deleted: false when it's in use after all
CREATE OR REPLACE FUNCTION public.delete_unused_media(p_media_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmins can delete files'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  DELETE FROM public.media m
  WHERE m.id = p_media_id AND NOT public.is_media_used(m.id);
  RETURN FOUND;
END;
$$;

-- 6. Featuring or reordering projects isn't editing them: keep `updated_at`
--    for changes to the project itself, as blog posts do.
DROP TRIGGER IF EXISTS update_projects_modtime ON public.projects;
CREATE TRIGGER update_projects_modtime
  BEFORE UPDATE OF
    title, slug, description, content, role, outcome, technologies, link,
    repo_url, image_url, media_id, start_date, end_date, is_available,
    is_coming_soon, has_detail_page
  ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_modified_column();

REVOKE ALL ON FUNCTION public.handle_media_deletion()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.media_sources()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.media_address(TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_media_used(UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_media_on_blog_post_delete()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_media_on_project_delete()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_media_on_work_experience_delete()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clean_up_gallery_media()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_media_usage()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_unused_media(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_media_usage() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_unused_media(UUID) TO authenticated;
