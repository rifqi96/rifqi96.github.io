import { buildDomainUrl, resolveSafeRedirect } from "@/utils/domain.util";

export interface PostLoginDomains {
  mainDomain: string;
  authDomain: string;
  consoleDomain: string;
}

/**
 * Where a user who has just signed in goes next.
 *
 * - Users who are neither superadmin nor whitelisted go to /not-authorized.
 * - Otherwise the requested target, if it is on one of our hosts.
 * - Anything else (missing, other hosts, `javascript:`…) goes home.
 */
export const resolvePostLoginUrl = (
  requestedRedirect: string | null | undefined,
  hasAccess: boolean,
  { mainDomain, authDomain, consoleDomain }: PostLoginDomains,
): string => {
  if (!hasAccess) {
    return buildDomainUrl(authDomain, "/not-authorized");
  }
  return resolveSafeRedirect(
    requestedRedirect,
    [mainDomain, consoleDomain, authDomain],
    buildDomainUrl(mainDomain, "/"),
  );
};
