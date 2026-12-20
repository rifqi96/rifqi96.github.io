-- Make "whitelisted" mean being on the whitelist, and keep the whitelist
-- itself private to superadmins.

-- 1. This checked for the role `whitelisted_user`, which every new account
--    gets, so anyone signed in could read the whitelisted options and
--    playground features. It now looks for the account's confirmed email on
--    the whitelist. The policies that use it stay as they are.
CREATE OR REPLACE FUNCTION public.is_whitelisted_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.whitelist w ON lower(w.email) = lower(u.email)
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
  );
$$;

-- 2. The view ran with its owner's rights and so skipped the row policies of
--    `whitelist`: everyone could read the emails, even signed out. With the
--    reader's own rights only superadmins get rows.
ALTER VIEW public.whitelist_with_profiles SET (security_invoker = true);
REVOKE ALL ON public.whitelist_with_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.whitelist_with_profiles TO authenticated;

-- 3. Told anyone whether an email is on the whitelist; nothing uses it
REVOKE ALL ON FUNCTION public.is_email_whitelisted(TEXT)
  FROM PUBLIC, anon, authenticated;
