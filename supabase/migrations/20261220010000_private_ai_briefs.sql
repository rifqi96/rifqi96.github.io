-- Make the AI writer's interview answers (`ai_brief`) private to superadmins,
-- for projects and blog posts. Row policies can't do this: the public-read
-- policies match whole rows, so anyone who could see a project or post could
-- also read its notes.
--
-- Browser roles get SELECT on named columns only, without `ai_brief`. A new
-- column the site or the console reads has to be added to these lists, and
-- `select *` on these tables is refused. Writing `ai_brief` is unchanged (row
-- policies: superadmins only).

-- 1. Projects: the same columns for visitors and signed-in users
REVOKE SELECT ON public.projects FROM anon, authenticated;
GRANT SELECT (
  id, title, slug, description, content, role, outcome, technologies, link,
  repo_url, image_url, media_id, start_date, end_date, is_featured,
  is_available, is_coming_soon, is_published, has_detail_page, "order",
  created_at, updated_at
) ON public.projects TO anon, authenticated;

-- 2. Blog posts: `anon` was limited in 20261220000000; signed-in users get
--    the same columns, plus the author the console shows
REVOKE SELECT ON public.blog_posts FROM authenticated;
GRANT SELECT (
  id, title, slug, description, content, tags, image_url, media_id,
  is_published, published_at, "order", author_id, created_at, updated_at
) ON public.blog_posts TO authenticated;

-- 3. The console reads a brief through these functions. Anyone but a
--    superadmin gets an error, not an empty brief.
CREATE OR REPLACE FUNCTION public.get_project_ai_brief(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmins can read AI briefs'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN (SELECT p.ai_brief FROM public.projects p WHERE p.id = p_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_blog_post_ai_brief(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmins can read AI briefs'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN (SELECT b.ai_brief FROM public.blog_posts b WHERE b.id = p_id);
END;
$$;

REVOKE ALL ON FUNCTION public.get_project_ai_brief(UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_blog_post_ai_brief(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_project_ai_brief(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_blog_post_ai_brief(UUID) TO authenticated;
