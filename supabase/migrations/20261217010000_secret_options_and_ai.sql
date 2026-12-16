-- Phase 3: secret settings (encrypted in Supabase Vault, server-only) and
-- the tables behind AI-assisted project writing.
--
-- Secret options (API keys) keep a row in `options` so they show up in the
-- settings, but `value` only holds the Vault secret id. Browser clients,
-- even the superadmin's, can't read secret rows; only server routes using
-- the service-role key can, through the functions below.

-- 1. Mark secret rows
ALTER TABLE public.options
  ADD COLUMN IF NOT EXISTS is_secret BOOLEAN NOT NULL DEFAULT false;

-- 2. Policies: secret rows are invisible to every browser client
DROP POLICY IF EXISTS "Superadmin can view all options" ON public.options;
DROP POLICY IF EXISTS "Superadmin can manage options" ON public.options;
DROP POLICY IF EXISTS "Whitelisted users can view whitelisted options"
  ON public.options;
DROP POLICY IF EXISTS "Public can view public options" ON public.options;

CREATE POLICY "Superadmin can view non-secret options"
  ON public.options
  FOR SELECT
  USING (public.is_superadmin() AND NOT is_secret);

CREATE POLICY "Superadmin can manage non-secret options"
  ON public.options
  FOR ALL
  USING (public.is_superadmin() AND NOT is_secret)
  WITH CHECK (public.is_superadmin() AND NOT is_secret);

CREATE POLICY "Whitelisted users can view whitelisted options"
  ON public.options
  FOR SELECT
  USING (
    public.is_whitelisted_user()
    AND access_level IN ('whitelisted', 'public')
    AND NOT is_secret
  );

CREATE POLICY "Public can view public options"
  ON public.options
  FOR SELECT
  USING (access_level = 'public' AND NOT is_secret);

-- 3. Server-only accessors around Vault
CREATE OR REPLACE FUNCTION public.set_secret_option(
  p_key TEXT,
  p_value TEXT,
  p_description TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret_id UUID;
  v_name TEXT := 'option:' || p_key;
BEGIN
  IF p_value IS NULL OR p_value = '' THEN
    RAISE EXCEPTION 'Secret value is empty';
  END IF;

  SELECT o.value::uuid INTO v_secret_id
  FROM public.options o
  WHERE o.key = p_key AND o.is_secret;

  IF v_secret_id IS NULL THEN
    -- A Vault secret may be left over from a deleted row
    SELECT s.id INTO v_secret_id FROM vault.secrets s WHERE s.name = v_name;
  END IF;

  IF v_secret_id IS NULL THEN
    v_secret_id := vault.create_secret(p_value, v_name, coalesce(p_description, ''));
  ELSE
    PERFORM vault.update_secret(v_secret_id, p_value);
  END IF;

  INSERT INTO public.options (key, value, description, access_level, is_secret)
  VALUES (p_key, v_secret_id::text, p_description, 'superadmin_only', true)
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value,
        description = coalesce(EXCLUDED.description, public.options.description),
        access_level = 'superadmin_only',
        is_secret = true,
        updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_secret_option(p_key TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.decrypted_secret
  FROM public.options o
  JOIN vault.decrypted_secrets s ON s.id = o.value::uuid
  WHERE o.key = p_key AND o.is_secret;
$$;

CREATE OR REPLACE FUNCTION public.delete_secret_option(p_key TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret_id UUID;
BEGIN
  SELECT o.value::uuid INTO v_secret_id
  FROM public.options o
  WHERE o.key = p_key AND o.is_secret;

  DELETE FROM public.options WHERE key = p_key AND is_secret;
  IF v_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = v_secret_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_secret_option(TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_secret_option(TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_secret_option(TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_secret_option(TEXT, TEXT, TEXT)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.get_secret_option(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_secret_option(TEXT) TO service_role;

-- 4. Interview answers of the AI writer, kept so a draft can be regenerated
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS ai_brief JSONB;

-- 5. One row per AI request: rate limiting and usage logging. No policies:
--    only the server (service role) reads and writes it.
CREATE TABLE IF NOT EXISTS public.ai_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,                 -- 'draft', 'rewrite', 'test'
  provider TEXT NOT NULL,
  model TEXT,
  status TEXT NOT NULL,               -- 'ok', 'error', 'aborted'
  error_code TEXT,
  latency_ms INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_requests_user_created_idx
  ON public.ai_requests (user_id, created_at DESC);

ALTER TABLE public.ai_requests ENABLE ROW LEVEL SECURITY;
