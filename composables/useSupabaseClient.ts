import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * One Supabase client per runtime.
 *
 * Browser: the session is stored in (chunked) cookies scoped to the parent
 * domain (e.g. ".rifqi.dev"), so rifqi.dev, auth.rifqi.dev and
 * console.rifqi.dev all read and refresh the *same* session. There must be no
 * other Supabase client in the browser: two clients auto-refreshing the same
 * single-use refresh token log each other out.
 *
 * Server: a session-less client used only for public reads during SSR. It
 * never stores auth state, so sharing it between requests is safe.
 */
let browserClient: SupabaseClient | undefined;
let serverClient: SupabaseClient | undefined;

export const useSupabaseClient = (): SupabaseClient => {
  if (import.meta.client && browserClient) {
    return browserClient;
  }
  if (import.meta.server && serverClient) {
    return serverClient;
  }

  const config = useRuntimeConfig();
  const { supabaseUrl, supabaseKey, cookieDomain, cookieSecure } =
    config.public;

  if (import.meta.server) {
    serverClient = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    return serverClient;
  }

  browserClient = createBrowserClient(supabaseUrl, supabaseKey, {
    cookieOptions: {
      domain: resolveCookieDomain(cookieDomain, window.location.hostname),
      path: "/",
      sameSite: "lax",
      secure: Boolean(cookieSecure),
    },
  });
  return browserClient;
};
