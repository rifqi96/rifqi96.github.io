-- Let anonymous visitors read the data the public home page shows.
--
-- 1. media: "Allow read access for everyone" (20250306045300) was created
--    without a USING clause, so it matches no rows and project / company
--    images only load for signed-in users. The files themselves are already
--    public (storage policy "Allow public read access" on bucket "media");
--    this only exposes the metadata rows needed to build their URLs.
-- 2. work_experiences: only authenticated users could read it, so the
--    home page's Work Experience section was empty for visitors.

DROP POLICY IF EXISTS "Allow read access for everyone" ON public.media;
CREATE POLICY "Anyone can view media"
  ON public.media
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow read access for all authenticated users"
  ON public.work_experiences;
CREATE POLICY "Anyone can view work experiences"
  ON public.work_experiences
  FOR SELECT
  TO anon, authenticated
  USING (true);
