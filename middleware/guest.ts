import { createClient } from "@supabase/supabase-js";
import { getCookie, setCookie } from "h3";
import { readSessionToken } from "@/domains/auth/utils/sessionCookie";

/** Set for a few seconds after redirecting away, to rule out loops. */
const BOUNCE_COOKIE = "rr-login-bounce";
/** Give up on the check (and just render the page) after this long. */
const PROFILE_TIMEOUT_MS = 2500;

/**
 * Sends visitors who are already signed in away from the login page on the
 * server, before the form renders (no flash of the login form). They go to
 * the validated `redirect` target, or home.
 *
 * Only redirects when the session cookie holds a live access token and the
 * user's profile row can be read with it, which is when the browser also
 * considers the user signed in. Anything else (expired token, no profile,
 * Supabase unreachable) renders the page as before, and the login page's own
 * check in the browser takes over. If the destination sends the user straight
 * back, the bounce cookie makes the second visit render the page instead of
 * redirecting again.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.client) return;

  const event = useRequestEvent();
  if (!event || getCookie(event, BOUNCE_COOKIE)) return;

  const { supabaseUrl, supabaseKey, mainDomain, consoleDomain, cookieSecure } =
    useRuntimeConfig().public;

  const session = await readSessionToken(
    event.node.req.headers.cookie ?? "",
    supabaseUrl,
  );
  if (!session) return;

  // Reading the profile with the user's token also verifies the token:
  // Supabase rejects invalid or expired ones.
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: { Authorization: `Bearer ${session.accessToken}` } },
  });
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", session.userId)
    .abortSignal(AbortSignal.timeout(PROFILE_TIMEOUT_MS))
    .maybeSingle();
  if (error || !profile) return;

  // The auth host itself is not a valid destination (it would loop)
  const requested =
    typeof to.query.redirect === "string" ? to.query.redirect : undefined;
  const target = resolveSafeRedirect(
    requested,
    [mainDomain, consoleDomain],
    buildDomainUrl(mainDomain, "/"),
  );

  setCookie(event, BOUNCE_COOKIE, "1", {
    maxAge: 15,
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(cookieSecure),
  });
  return navigateTo(target, { external: true, redirectCode: 302 });
});
