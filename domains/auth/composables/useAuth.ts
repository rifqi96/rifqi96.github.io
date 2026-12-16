import { supabaseAuth, supabaseWhitelist } from "../services/supabase.service";
import type { AuthOptions, AuthState, LoginCredentials } from "../types";
import { UserRole } from "@/types/User";

/** sessionStorage key (auth origin) holding the post-login destination. */
const REDIRECT_STORAGE_KEY = "auth_redirect";

/**
 * Pending/finished session resolution for this page load (browser only).
 * Middleware, layouts and AuthProvider all call `initAuth()`; sharing one
 * promise means the session and profile are fetched once, not raced.
 */
let initPromise: Promise<void> | null = null;

export function useAuth() {
  const authState = useState<AuthState>("auth", () => ({
    user: null,
    loading: true,
    error: null,
    isAuthenticated: false,
    isWhitelisted: false,
    initialized: false,
  }));

  const config = useRuntimeConfig();
  const { mainDomain, authDomain, consoleDomain } = config.public;

  const isAuthenticated = computed(() => authState.value.isAuthenticated);
  const isWhitelisted = computed(() => authState.value.isWhitelisted);

  const hasRole = (role: UserRole) => authState.value.user?.role === role;
  const isSuperAdmin = computed(() => hasRole(UserRole.SUPERADMIN));

  const clearUser = () => {
    authState.value.user = null;
    authState.value.isAuthenticated = false;
    authState.value.isWhitelisted = false;
  };

  const checkWhitelistStatus = async () => {
    const email = authState.value.user?.email;
    if (!email) return false;

    try {
      authState.value.isWhitelisted =
        await supabaseWhitelist.isWhitelisted(email);
    } catch (error) {
      console.error("Error checking whitelist status:", error);
      authState.value.isWhitelisted = false;
    }
    return authState.value.isWhitelisted;
  };

  const loadAuthState = async () => {
    authState.value.loading = true;
    authState.value.error = null;

    try {
      // Reads the shared cookie session (refreshing it if needed). On the
      // OAuth callback page this also waits for the ?code= exchange.
      const { data, error } = await supabaseAuth.getSession();
      if (error) throw error;

      if (!data.session) {
        clearUser();
        return;
      }

      const profile = await supabaseAuth.getUserProfile();
      if (!profile) {
        // Signed in, but no profile row (or the session was revoked).
        clearUser();
        return;
      }

      authState.value.user = profile;
      authState.value.isAuthenticated = true;
      await checkWhitelistStatus();
    } catch (error) {
      console.error("Auth initialization error:", error);
      authState.value.error =
        error instanceof Error
          ? error.message
          : "Failed to initialize authentication";
      clearUser();
    } finally {
      authState.value.loading = false;
      authState.value.initialized = true;
    }
  };

  /**
   * Resolve the current session once per page load. Pass `force` to re-read
   * it (e.g. after the OAuth callback or a sign-in in another tab).
   */
  const initAuth = (options: { force?: boolean } = {}): Promise<void> => {
    if (import.meta.server) return Promise.resolve();
    if (!initPromise || options.force) {
      initPromise = loadAuthState();
    }
    return initPromise;
  };

  const allowedRedirectDomains = [mainDomain, consoleDomain, authDomain];
  const homeUrl = buildDomainUrl(mainDomain, "/");

  /** Absolute login URL that returns to `returnTo` after signing in. */
  const getLoginUrl = (returnTo?: string) => {
    const loginUrl = buildDomainUrl(authDomain, "/login");
    return returnTo
      ? `${loginUrl}?redirect=${encodeURIComponent(returnTo)}`
      : loginUrl;
  };

  const signInWithGoogle = async (
    options: AuthOptions = { rememberMe: false },
  ) => {
    authState.value.loading = true;
    authState.value.error = null;

    try {
      // The login and callback pages share an origin (auth.*), so the
      // destination survives the OAuth round trip in sessionStorage.
      if (options.redirectTo) {
        sessionStorage.setItem(REDIRECT_STORAGE_KEY, options.redirectTo);
      } else {
        sessionStorage.removeItem(REDIRECT_STORAGE_KEY);
      }

      const { data, error } = await supabaseAuth.signInWithGoogle(options);
      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Google sign-in error:", error);
      authState.value.error =
        error instanceof Error
          ? error.message
          : "Failed to sign in with Google";
      authState.value.loading = false;
      return null;
    }
    // On success the browser navigates to Google, so loading stays true.
  };

  /**
   * Email/password sign-in. The session lands in the shared cookie right
   * away (no redirect round trip), so the user is sent on from here.
   * Returns null on success (the page is navigating away) or the error
   * message. The message is returned, not only stored in `error`, because
   * the auth plugin re-initialises (and clears `error`) on every sign-in.
   */
  const signInWithPassword = async (
    credentials: LoginCredentials,
    options: { redirectTo?: string } = {},
  ): Promise<string | null> => {
    authState.value.loading = true;
    authState.value.error = null;

    try {
      const { error } = await supabaseAuth.signInWithPassword(
        credentials.email.trim(),
        credentials.password,
      );
      if (error) throw error;

      await initAuth({ force: true });
      if (!authState.value.isAuthenticated) {
        throw new Error(
          authState.value.error ||
            "Signed in, but your session or profile could not be loaded",
        );
      }

      window.location.replace(getPostLoginUrl(options.redirectTo));
      return null;
    } catch (error) {
      console.error("Password sign-in error:", error);
      const message =
        error instanceof Error ? error.message : "Failed to sign in";
      authState.value.error = message;
      authState.value.loading = false;
      return message;
    }
    // On success the browser navigates away, so loading stays true.
  };

  /** Where to send a signed-in user, honouring a validated `redirect`. */
  const getPostLoginUrl = (requestedRedirect?: string | null) => {
    const isAllowed = isSuperAdmin.value || authState.value.isWhitelisted;
    if (!isAllowed) {
      return buildDomainUrl(authDomain, "/not-authorized");
    }
    return resolveSafeRedirect(
      requestedRedirect,
      allowedRedirectDomains,
      homeUrl,
    );
  };

  const handleAuthCallback = async () => {
    authState.value.error = null;

    try {
      const params = new URLSearchParams(window.location.search);
      const oauthError = params.get("error_description") || params.get("error");
      if (oauthError) {
        throw new Error(oauthError);
      }

      await initAuth({ force: true });
      if (!authState.value.isAuthenticated) {
        throw new Error(
          authState.value.error || "No session found after authentication",
        );
      }

      const requestedRedirect = sessionStorage.getItem(REDIRECT_STORAGE_KEY);
      sessionStorage.removeItem(REDIRECT_STORAGE_KEY);

      window.location.replace(getPostLoginUrl(requestedRedirect));
    } catch (error) {
      console.error("Auth callback error:", error);
      authState.value.error =
        error instanceof Error ? error.message : "Authentication failed";
      authState.value.loading = false;
    }
  };

  const signOut = async (options: { redirectTo?: string } = {}) => {
    authState.value.loading = true;

    try {
      await supabaseAuth.signOut();
    } catch (error) {
      // Still clear local state: the user asked to be signed out.
      console.error("Sign-out error:", error);
    } finally {
      clearUser();
      authState.value.loading = false;
      initPromise = Promise.resolve();
    }

    if (options.redirectTo) {
      window.location.replace(options.redirectTo);
    }
  };

  /** Resolve the session (once) and check role / whitelist requirements. */
  const checkAccess = async (
    requiredRole?: UserRole,
    requireWhitelist: boolean = false,
  ) => {
    await initAuth();

    if (!authState.value.isAuthenticated) return false;
    if (requiredRole && authState.value.user?.role !== requiredRole) {
      return false;
    }
    if (requireWhitelist && !authState.value.isWhitelisted) return false;
    return true;
  };

  return {
    user: computed(() => authState.value.user),
    loading: computed(() => authState.value.loading),
    error: computed(() => authState.value.error),
    initialized: computed(() => authState.value.initialized),
    isAuthenticated,
    isSuperAdmin,
    isWhitelisted,

    initAuth,
    signInWithGoogle,
    signInWithPassword,
    signOut,
    handleAuthCallback,
    checkAccess,
    checkWhitelistStatus,
    getLoginUrl,
    getPostLoginUrl,
  };
}
