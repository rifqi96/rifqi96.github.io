import { useAuth } from "@/domains/auth/composables/useAuth";
import {
  hasPostLoginRedirect,
  takePostLoginRedirect,
} from "@/domains/auth/utils/postLoginRedirect";

/**
 * Remove the storage used by the old auth implementation (a JSON `sb-auth`
 * cookie mirrored into localStorage on every subdomain). Leftovers are large,
 * sent with every request and could resurrect a stale session.
 */
const clearLegacyAuthStorage = (cookieDomain?: string) => {
  const expire = "sb-auth=; Max-Age=0; path=/";
  document.cookie = expire;
  if (cookieDomain) {
    document.cookie = `${expire}; domain=${cookieDomain}`;
  }

  try {
    const staleKeys = Object.keys(window.localStorage).filter(
      (key) =>
        key === "sb-auth" ||
        key === "auth_redirect" ||
        /^sb-.+-auth-token$/.test(key),
    );
    staleKeys.forEach((key) => window.localStorage.removeItem(key));
    window.sessionStorage.removeItem("auth_redirect_count");
    window.sessionStorage.removeItem("auth_redirect");
  } catch {
    // Storage can be unavailable (privacy mode); nothing to clean then.
  }
};

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  clearLegacyAuthStorage(
    resolveCookieDomain(config.public.cookieDomain, window.location.hostname),
  );

  const { getPostLoginUrl, initAuth, initialized, isAuthenticated } = useAuth();
  const supabase = useSupabaseClient();

  // Google sign-in normally returns to auth.*/callback, which sends the user
  // on. If Supabase rejects that callback URL it falls back to the Site URL
  // (the main domain) with the `?code=`: the client signs in from it here,
  // so finish the job and send the user where they were going.
  const isAuthCallback = window.location.pathname.endsWith("/callback");
  const hasOAuthCode = new URLSearchParams(window.location.search).has("code");
  if (!isAuthCallback && hasOAuthCode && hasPostLoginRedirect()) {
    initAuth({ force: true }).then(() => {
      const target = takePostLoginRedirect();
      if (isAuthenticated.value) {
        window.location.replace(getPostLoginUrl(target));
      }
    });
  }

  // Keep the shared auth state in step with sign-in/out in other tabs or
  // after token refresh failures. Supabase calls inside this callback must be
  // deferred, otherwise they deadlock on the client's internal lock.
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT" && isAuthenticated.value) {
      setTimeout(() => initAuth({ force: true }), 0);
    }
    if (event === "SIGNED_IN" && initialized.value && !isAuthenticated.value) {
      setTimeout(() => initAuth({ force: true }), 0);
    }
  });
});
