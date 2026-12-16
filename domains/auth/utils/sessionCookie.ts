import {
  combineChunks,
  parseCookieHeader,
  stringFromBase64URL,
} from "@supabase/ssr";

/** Tokens this close to expiry are left for the browser to refresh. */
const EXPIRY_MARGIN_MS = 30_000;
const BASE64_PREFIX = "base64-";

/**
 * Name of the cookie holding the Supabase session, as supabase-js derives it
 * ("sb-<project ref>-auth-token"). Long sessions are split into `.0`, `.1`…
 */
const sessionCookieName = (supabaseUrl: string) =>
  `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;

export interface SessionToken {
  accessToken: string;
  /** User id (JWT `sub`). Not trusted until the token is verified. */
  userId: string;
}

/**
 * Read the access token from the shared session cookie, on the server.
 *
 * Never refreshes: an expired (or nearly expired) session returns null and
 * is left to the browser client. A refresh here would spend the single-use
 * refresh token without being able to store the new one, which signs the
 * user out. The token is NOT verified; callers must verify it (for example
 * by using it against Supabase, which rejects invalid tokens).
 */
export async function readSessionToken(
  cookieHeader: string,
  supabaseUrl: string,
): Promise<SessionToken | null> {
  try {
    const cookies = new Map(
      parseCookieHeader(cookieHeader).map(({ name, value }) => [name, value]),
    );
    const raw = await combineChunks(sessionCookieName(supabaseUrl), (name) =>
      cookies.get(name),
    );
    if (!raw) return null;

    const json = raw.startsWith(BASE64_PREFIX)
      ? stringFromBase64URL(raw.slice(BASE64_PREFIX.length))
      : raw;
    const session = JSON.parse(json) as {
      access_token?: unknown;
      expires_at?: unknown;
      user?: { id?: unknown };
    };

    if (typeof session.access_token !== "string") return null;
    if (
      typeof session.expires_at !== "number" ||
      session.expires_at * 1000 < Date.now() + EXPIRY_MARGIN_MS
    ) {
      return null;
    }

    const userId = session.user?.id;
    if (typeof userId !== "string") return null;

    return { accessToken: session.access_token, userId };
  } catch {
    return null;
  }
}
