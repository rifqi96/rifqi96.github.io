import type { H3Event } from "h3";

/**
 * Allow the request only for the signed-in superadmin. The console sends the
 * user's access token as `Authorization: Bearer …` (not a cookie), so these
 * routes can't be triggered from another site. The token is verified by
 * Supabase; the role is read from `profiles`.
 */
export async function requireSuperadmin(
  event: H3Event,
): Promise<{ userId: string }> {
  const header = getHeader(event, "authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: "Sign in first" });
  }

  const supabase = useServiceSupabase();
  const { data: userData, error: userError } =
    await supabase.auth.getUser(token);
  if (userError || !userData.user) {
    throw createError({ statusCode: 401, statusMessage: "Session expired" });
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (error || profile?.role !== "superadmin") {
    throw createError({ statusCode: 403, statusMessage: "Not allowed" });
  }

  return { userId: userData.user.id };
}
