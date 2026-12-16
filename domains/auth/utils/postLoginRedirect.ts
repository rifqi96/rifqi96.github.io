/**
 * The post-login destination, carried across the OAuth round trip.
 *
 * Kept in a short-lived cookie on the parent domain (e.g. ".rifqi.dev")
 * rather than in sessionStorage on the auth origin: if Supabase doesn't
 * accept our callback URL it sends the user to the Site URL (the main
 * domain) instead, and the main domain must still be able to read where the
 * user was going. Browser only.
 */
const COOKIE_NAME = "rr-auth-redirect";
/** Long enough for a Google sign-in, short enough not to linger. */
const MAX_AGE_SECONDS = 600;

const cookieAttributes = () => {
  const { cookieDomain, cookieSecure } = useRuntimeConfig().public;
  const domain = resolveCookieDomain(cookieDomain, window.location.hostname);
  return [
    "path=/",
    "SameSite=Lax",
    domain ? `domain=${domain}` : "",
    cookieSecure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
};

export const storePostLoginRedirect = (target?: string | null) => {
  const attributes = cookieAttributes();
  document.cookie = target
    ? `${COOKIE_NAME}=${encodeURIComponent(
        target,
      )}; Max-Age=${MAX_AGE_SECONDS}; ${attributes}`
    : `${COOKIE_NAME}=; Max-Age=0; ${attributes}`;
};

/** Read and clear the stored destination (it is used at most once). */
export const takePostLoginRedirect = (): string | null => {
  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
  if (!entry) return null;

  storePostLoginRedirect(null);
  try {
    return decodeURIComponent(entry.slice(COOKIE_NAME.length + 1)) || null;
  } catch {
    return null;
  }
};

export const hasPostLoginRedirect = () =>
  document.cookie
    .split("; ")
    .some((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
