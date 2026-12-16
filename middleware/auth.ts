import { useAuth } from "@/domains/auth/composables/useAuth";
import type { UserRole } from "@/types/User";

/**
 * Protects routes whose meta declares `middleware: ["auth"]`.
 *
 * Route meta:
 * - `requiredRole`: the user must have this role (e.g. superadmin)
 * - `requireWhitelist`: the user's email must be on the whitelist
 *
 * The session lives in a cookie shared by every subdomain, so there is no
 * cross-domain syncing to do here: either the session is valid or the user
 * is sent to the login page with a link back to where they were going.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  // Profiles/whitelist are checked in the browser; SSR renders the shell.
  if (import.meta.server) return;

  const { checkAccess, isAuthenticated, getLoginUrl } = useAuth();
  const config = useRuntimeConfig();

  const hasAccess = await checkAccess(
    to.meta.requiredRole as UserRole | undefined,
    Boolean(to.meta.requireWhitelist),
  );
  if (hasAccess) return;

  if (!isAuthenticated.value) {
    const returnTo = `${window.location.origin}${to.fullPath}`;
    return navigateTo(getLoginUrl(returnTo), { external: true, replace: true });
  }

  return navigateTo(
    buildDomainUrl(config.public.authDomain, "/not-authorized"),
    { external: true, replace: true },
  );
});
