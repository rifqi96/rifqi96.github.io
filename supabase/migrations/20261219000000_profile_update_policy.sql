-- Only superadmins may update profiles. The old policy let users update their
-- own row, and a row policy can't leave out a column, so that included `role`.
-- The app never needs it: a profile only holds the email, role and dates, and
-- it is created by a trigger on sign-up.
--
-- This also makes changing a role on the console's Users page work: no policy
-- allowed a superadmin to update someone else's profile.

DROP POLICY IF EXISTS "Users can update their own profile"
  ON public.profiles;
DROP POLICY IF EXISTS "Superadmin can update profiles"
  ON public.profiles;

CREATE POLICY "Superadmin can update profiles"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());
