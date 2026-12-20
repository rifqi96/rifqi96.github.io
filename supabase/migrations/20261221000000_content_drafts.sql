-- Drafts and history for blog posts, projects and work experience.
--
-- The console saves what is typed to `content_drafts`, and the site keeps
-- showing the row itself until `publish_content` copies the draft over it.
-- Both tables hold unpublished text and AI notes: superadmins only.
--
-- Additive: run this before deploying the console that uses it.

-- 1. Work experience can be unpublished too. Existing entries stay public;
--    new ones start hidden, like projects and posts.
ALTER TABLE public.work_experiences
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.work_experiences
  ALTER COLUMN is_published SET DEFAULT false;

DROP POLICY IF EXISTS "Anyone can view work experiences"
  ON public.work_experiences;
CREATE POLICY "Anyone can view published work experiences"
  ON public.work_experiences
  FOR SELECT
  TO anon, authenticated
  USING (is_published);

-- 2. One draft per item. `data` has the columns of the item's row (for
--    projects also its `gallery`), and `uploads`: the files added while
--    editing. `revision` goes up with every save, so a second tab can't
--    overwrite a newer draft unnoticed.
CREATE TABLE IF NOT EXISTS public.content_drafts (
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('blog_post', 'project', 'work_experience')),
  entity_id UUID NOT NULL,
  data JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, entity_id)
);

-- 3. What was published, newest last. Never holds the AI notes.
CREATE TABLE IF NOT EXISTS public.content_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('blog_post', 'project', 'work_experience')),
  entity_id UUID NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS content_versions_entity_idx
  ON public.content_versions (entity_type, entity_id, created_at DESC);

ALTER TABLE public.content_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_drafts, public.content_versions
  FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.content_drafts, public.content_versions TO authenticated;

CREATE POLICY "Superadmin full access"
  ON public.content_drafts
  FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY "Superadmin full access"
  ON public.content_versions
  FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

DROP TRIGGER IF EXISTS update_content_drafts_modtime ON public.content_drafts;
CREATE TRIGGER update_content_drafts_modtime
  BEFORE UPDATE ON public.content_drafts
  FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

-- 4. Files. An image a draft replaces may still be on the site or in the
--    history, so a file goes only when nothing refers to it any more. That is
--    looked at when a draft ends (published, discarded) or a version goes,
--    not while editing: removing an image can be undone until then.
CREATE OR REPLACE FUNCTION public.delete_media_if_unused(p_media_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.media m
  WHERE m.id = p_media_id
    AND NOT EXISTS (
      SELECT 1 FROM public.blog_posts b WHERE b.media_id = m.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.projects p WHERE p.media_id = m.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.work_experiences w
      WHERE w.company_logo_media_id = m.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.project_media pm WHERE pm.media_id = m.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.content_drafts d
      WHERE position(m.id::text IN d.data::text) > 0)
    AND NOT EXISTS (
      SELECT 1 FROM public.content_versions v
      WHERE position(m.id::text IN v.data::text) > 0);
$$;

-- The uploaded files a draft or version refers to
CREATE OR REPLACE FUNCTION public.content_media_ids(p_data JSONB)
RETURNS SETOF UUID
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT (p_data ->> 'media_id')::uuid
  WHERE p_data ->> 'media_id' IS NOT NULL
  UNION
  SELECT (p_data ->> 'company_logo_media_id')::uuid
  WHERE p_data ->> 'company_logo_media_id' IS NOT NULL
  UNION
  SELECT (item ->> 'media_id')::uuid
  FROM jsonb_array_elements(
    CASE jsonb_typeof(p_data -> 'gallery')
      WHEN 'array' THEN p_data -> 'gallery'
      ELSE '[]'::jsonb
    END
  ) AS item
  UNION
  SELECT upload::uuid
  FROM jsonb_array_elements_text(
    CASE jsonb_typeof(p_data -> 'uploads')
      WHEN 'array' THEN p_data -> 'uploads'
      ELSE '[]'::jsonb
    END
  ) AS upload;
$$;

CREATE OR REPLACE FUNCTION public.clean_up_content_media()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.delete_media_if_unused(id)
  FROM public.content_media_ids(OLD.data) AS id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER clean_up_draft_media
  AFTER DELETE ON public.content_drafts
  FOR EACH ROW EXECUTE FUNCTION public.clean_up_content_media();
CREATE TRIGGER clean_up_version_media
  AFTER DELETE ON public.content_versions
  FOR EACH ROW EXECUTE FUNCTION public.clean_up_content_media();

-- 5. A deleted item takes its draft and history along
CREATE OR REPLACE FUNCTION public.delete_content_records()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.content_drafts
  WHERE entity_type = TG_ARGV[0] AND entity_id = OLD.id;
  DELETE FROM public.content_versions
  WHERE entity_type = TG_ARGV[0] AND entity_id = OLD.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER delete_blog_post_records
  AFTER DELETE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.delete_content_records('blog_post');
CREATE TRIGGER delete_project_records
  AFTER DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.delete_content_records('project');
CREATE TRIGGER delete_work_experience_records
  AFTER DELETE ON public.work_experiences
  FOR EACH ROW
  EXECUTE FUNCTION public.delete_content_records('work_experience');

-- 6. The published state of an item, as stored in its history
CREATE OR REPLACE FUNCTION public.content_snapshot(p_type TEXT, p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_data JSONB;
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmins can read the history'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_type = 'blog_post' THEN
    SELECT to_jsonb(b) - 'content_blocks' - 'excerpt' INTO v_data
    FROM public.blog_posts b WHERE b.id = p_id;
  ELSIF p_type = 'project' THEN
    SELECT to_jsonb(p) || jsonb_build_object('gallery', (
      SELECT coalesce(
        jsonb_agg(
          jsonb_build_object('media_id', g.media_id, 'caption', g.caption)
          ORDER BY g."order", g.created_at
        ),
        '[]'::jsonb
      )
      FROM public.project_media g WHERE g.project_id = p.id
    )) INTO v_data
    FROM public.projects p WHERE p.id = p_id;
  ELSIF p_type = 'work_experience' THEN
    SELECT to_jsonb(w) INTO v_data
    FROM public.work_experiences w WHERE w.id = p_id;
  END IF;

  RETURN v_data - 'ai_brief';
END;
$$;

-- 7. Publish: write the row, keep a version and drop the draft, all or
--    nothing. Runs with the caller's rights, so the row policies apply.
CREATE OR REPLACE FUNCTION public.publish_content(
  p_type TEXT,
  p_id UUID,
  p_data JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_before JSONB;
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmins can publish'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  v_before := public.content_snapshot(p_type, p_id);
  IF v_before IS NULL THEN
    RAISE EXCEPTION 'Nothing to publish: % % does not exist', p_type, p_id
      USING ERRCODE = 'no_data_found';
  END IF;

  -- Published before there was a history: keep that version too
  IF (v_before ->> 'is_published')::boolean AND NOT EXISTS (
    SELECT 1 FROM public.content_versions v
    WHERE v.entity_type = p_type AND v.entity_id = p_id
  ) THEN
    INSERT INTO public.content_versions
      (entity_type, entity_id, data, created_at)
    VALUES (
      p_type, p_id, v_before,
      coalesce((v_before ->> 'updated_at')::timestamptz, now())
    );
  END IF;

  IF p_type = 'blog_post' THEN
    UPDATE public.blog_posts b
    SET title = r.title,
        slug = r.slug,
        description = r.description,
        content = r.content,
        tags = r.tags,
        image_url = r.image_url,
        media_id = r.media_id,
        -- Without a date it goes live now
        published_at = coalesce(r.published_at, now()),
        ai_brief = r.ai_brief,
        is_published = true
    FROM jsonb_populate_record(NULL::public.blog_posts, p_data) r
    WHERE b.id = p_id;

  ELSIF p_type = 'project' THEN
    UPDATE public.projects p
    SET title = r.title,
        slug = r.slug,
        description = r.description,
        content = r.content,
        role = r.role,
        outcome = r.outcome,
        technologies = r.technologies,
        link = r.link,
        repo_url = r.repo_url,
        image_url = r.image_url,
        media_id = r.media_id,
        start_date = r.start_date,
        end_date = r.end_date,
        is_featured = r.is_featured,
        is_available = r.is_available,
        is_coming_soon = r.is_coming_soon,
        has_detail_page = r.has_detail_page,
        ai_brief = r.ai_brief,
        is_published = true
    FROM jsonb_populate_record(NULL::public.projects, p_data) r
    WHERE p.id = p_id;

    DELETE FROM public.project_media g
    WHERE g.project_id = p_id
      AND g.media_id NOT IN (
        SELECT (item ->> 'media_id')::uuid
        FROM jsonb_array_elements(p_data -> 'gallery') AS item
      );
    INSERT INTO public.project_media (project_id, media_id, caption, "order")
    SELECT p_id, (item ->> 'media_id')::uuid, item ->> 'caption', position - 1
    FROM jsonb_array_elements(p_data -> 'gallery')
      WITH ORDINALITY AS entry(item, position)
    ON CONFLICT (project_id, media_id) DO UPDATE
      SET caption = EXCLUDED.caption, "order" = EXCLUDED."order";

  ELSE
    UPDATE public.work_experiences w
    SET company = r.company,
        position = r.position,
        location = r.location,
        description = r.description,
        start_date = r.start_date,
        end_date = r.end_date,
        current = r.current,
        technologies = r.technologies,
        company_url = r.company_url,
        company_logo_url = r.company_logo_url,
        company_logo_media_id = r.company_logo_media_id,
        is_published = true
    FROM jsonb_populate_record(NULL::public.work_experiences, p_data) r
    WHERE w.id = p_id;
  END IF;

  INSERT INTO public.content_versions (entity_type, entity_id, data)
  VALUES (p_type, p_id, public.content_snapshot(p_type, p_id));

  -- After the new version: files in use are still referred to
  DELETE FROM public.content_drafts d
  WHERE d.entity_type = p_type AND d.entity_id = p_id;

  -- Keep the 20 newest versions
  DELETE FROM public.content_versions v
  WHERE v.id IN (
    SELECT o.id FROM public.content_versions o
    WHERE o.entity_type = p_type AND o.entity_id = p_id
    ORDER BY o.created_at DESC
    OFFSET 20
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_media_if_unused(UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.content_media_ids(JSONB)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clean_up_content_media()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_content_records()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.content_snapshot(TEXT, UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_content(TEXT, UUID, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.content_snapshot(TEXT, UUID)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_content(TEXT, UUID, JSONB)
  TO authenticated;
