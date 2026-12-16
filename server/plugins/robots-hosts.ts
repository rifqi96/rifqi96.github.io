import { setHeader } from "h3";

/** Subdomains that must never appear in search results. */
const PRIVATE_SUBDOMAINS = new Set(["auth", "console"]);

const isPrivateHost = (subdomain: unknown) =>
  typeof subdomain === "string" && PRIVATE_SUBDOMAINS.has(subdomain);

/**
 * One deployment serves rifqi.dev, auth.rifqi.dev and console.rifqi.dev, so
 * the robots module's config (path based) is the same on every host. The
 * auth and console hosts get a blanket `Disallow: /` and a `noindex` header
 * instead. `event.context.subdomain` is set by server/middleware/subdomain.ts.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("robots:robots-txt", (ctx) => {
    if (isPrivateHost(ctx.e.context.subdomain)) {
      ctx.robotsTxt = "User-agent: *\nDisallow: /\n";
    }
  });

  nitroApp.hooks.hook("beforeResponse", (event) => {
    if (isPrivateHost(event.context.subdomain)) {
      setHeader(event, "X-Robots-Tag", "noindex, nofollow");
    }
  });
});
