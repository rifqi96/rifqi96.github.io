/**
 * Helpers for the multi-subdomain setup (main / auth / console).
 *
 * Domain env vars may be configured with or without a protocol
 * ("rifqi.dev", "https://rifqi.dev", "auth.localhost:3000"), so every place
 * that builds a URL or compares hosts must go through these helpers.
 */

const LOCAL_HOST_PATTERN = /(^|\.)localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/i;

/**
 * Normalise a configured domain to an origin, e.g. "https://rifqi.dev".
 */
export const toOrigin = (domain: string): string => {
  const trimmed = domain.trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const protocol = LOCAL_HOST_PATTERN.test(trimmed) ? "http" : "https";
  return `${protocol}://${trimmed}`;
};

/**
 * Hostname (without port) of a configured domain, e.g. "auth.rifqi.dev".
 */
export const toHostname = (domain: string): string => {
  try {
    return new URL(toOrigin(domain)).hostname;
  } catch {
    return "";
  }
};

/**
 * Absolute URL on one of our domains.
 */
export const buildDomainUrl = (domain: string, path: string = "/"): string => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${toOrigin(domain)}${normalizedPath}`;
};

/**
 * Resolve a user-supplied redirect target to an absolute URL, but only if it
 * points to one of our own hosts. Anything else (other hosts, `javascript:`,
 * protocol-relative "//evil.com", malformed input) falls back to `fallbackUrl`.
 * Relative paths are resolved against `fallbackUrl`'s origin.
 */
export const resolveSafeRedirect = (
  target: string | null | undefined,
  allowedDomains: string[],
  fallbackUrl: string,
): string => {
  if (!target) {
    return fallbackUrl;
  }

  try {
    const url = new URL(target, fallbackUrl);
    const allowedHosts = new Set(allowedDomains.map(toHostname));
    const isHttp = url.protocol === "http:" || url.protocol === "https:";

    return isHttp && allowedHosts.has(url.hostname)
      ? url.toString()
      : fallbackUrl;
  } catch {
    return fallbackUrl;
  }
};

/**
 * Only send the cookie domain when the current host actually belongs to it.
 * Otherwise the browser silently drops the cookie (e.g. on Vercel preview
 * URLs), which would make login impossible there.
 */
export const resolveCookieDomain = (
  cookieDomain: string | undefined,
  hostname: string,
): string | undefined => {
  if (!cookieDomain) {
    return undefined;
  }
  const bareDomain = cookieDomain.replace(/^\./, "").toLowerCase();
  const host = hostname.toLowerCase();
  return host === bareDomain || host.endsWith(`.${bareDomain}`)
    ? cookieDomain
    : undefined;
};
