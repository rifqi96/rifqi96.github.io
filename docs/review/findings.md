# Website Review — Findings (Dec 2026)

Scope: rifqi.dev (main), auth.rifqi.dev, console.rifqi.dev. Nuxt 3 + Vuetify +
Supabase, deployed on Vercel. Review by static analysis of the codebase; the
login flow could not be exercised against the production Supabase project
(no `.env` locally), so the fix below is verified by typecheck, lint, a
production build and unit tests of the redirect logic.

Legend: ✅ fixed in this pass · 📋 planned in [implementation-plan.md](implementation-plan.md) · 💡 recommendation

---

## 1. Console login bug (the one you reported) — ✅ fixed

### Symptom

Console → login → lands on **home** → click **Console** → back on the **login
page**. Logging in a second time works. Not consistent.

### Root cause: the session existed in up to 6 places that disagreed

The old code kept auth state in two Supabase clients × three origins:

| Where | Client | Storage key |
| --- | --- | --- |
| `plugins/auth.ts` | client #1 (`flowType: implicit`) | localStorage `sb-auth` **per origin** + a JSON cookie `sb-auth` on `.rifqi.dev` |
| `composables/useSupabaseClient.ts` (used by every service, `useAuth`, middleware) | client #2 | localStorage `sb-<project>-auth-token` **per origin** |

localStorage is per-origin, so rifqi.dev, auth.rifqi.dev and console.rifqi.dev
each had their own copy. The `sb-auth` cookie and the `/sync-session` page
tried to copy sessions between them. Each of these breaks the flow on its own:

1. **Middleware validates with the wrong client.** On console.rifqi.dev the
   plugin copied the cookie into localStorage `sb-auth`, so
   `hasValidSession()` was true, but `validateSession()` asked **client #2**,
   whose storage on that origin was empty (or stale) → "invalid session" →
   `signOut()` → redirect to `/logout` → login page. This is the bug you saw.
   It only "worked" when client #2 still had a usable session on the console
   origin from an earlier visit, which explains the inconsistency.
2. **Two clients refreshing one refresh token.** Both clients had
   `autoRefreshToken: true`. Supabase refresh tokens are single-use, so when an
   access token expired (1 h) the slower client got "refresh token already
   used" → `SIGNED_OUT` → the plugin wiped the shared cookie.
3. **Stale copies overwrite fresh ones.** On page load the plugin preferred
   the origin's localStorage copy over the cookie and wrote it back to the
   shared cookie, so an old session on console.* could clobber the session you
   just created on auth.*.
4. **The cookie is probably too big.** A Supabase session (JWT + user object
   with Google identity data) is usually > 4 KB once JSON-encoded; browsers
   silently drop cookies over 4 KB, so the cross-domain copy often never
   arrived.
5. **The "return to" path was lost.** The middleware sent
   `login?redirect=…`, but the login page ignored it and the callback read
   `auth_redirect` from the **auth** origin's localStorage, which nothing ever
   wrote → always redirected to `/` (home). That's the "redirects to home"
   step.
6. **Domain comparisons never matched.** Domain env vars contain the protocol
   (`https://rifqi.dev`, per commit 6921ef2) but were compared with
   `window.location.hostname` (`rifqi.dev`), so `signOut()` always bounced to
   `/logout` and the middleware always tried a cross-domain sync.
7. `isWhitelisted` was a local `ref` inside `useAuth()`, so every caller got
   its own copy that started as `false` (also broke `useOptions` and the
   margin calculator's whitelist checks).
8. Route meta used `requiredRole` but the middleware read `meta.role`, so the
   role was never checked there; `router/console/projects.ts` had
   `requiredWhitelist` (typo) and `router/console/blog.ts` had `requireRole`.

### Fix

- **One** Supabase browser client (`@supabase/ssr` `createBrowserClient`) whose
  session lives in chunked cookies on the parent domain (`cookieDomain`,
  e.g. `.rifqi.dev`). All three subdomains now read and refresh the **same**
  session; there is nothing to sync. SSR uses a separate session-less client.
  → `composables/useSupabaseClient.ts`
- `plugins/auth.ts` (second client + cookie/localStorage mirroring) and
  `/sync-session` deleted. New `plugins/auth.client.ts` cleans up the legacy
  `sb-auth` cookie/localStorage once and keeps auth state in step with
  sign-in/out events.
- `useAuth()` rewritten: shared state (`useState`) including `isWhitelisted`,
  one de-duplicated `initAuth()` promise per page load (middleware, layout and
  `AuthProvider` no longer race), PKCE OAuth callback, and a `getLoginUrl()` /
  `getPostLoginUrl()` pair.
- The intended destination now survives login: `/login?redirect=…` → stored in
  `sessionStorage` on the auth origin → read by `/callback` → **validated**
  against our own domains → redirect. No Supabase dashboard change is needed
  (`redirectTo` is still `https://auth.rifqi.dev/callback`).
- `middleware/auth.ts` reduced to ~30 lines: check access → login (with return
  URL) or not-authorized. Reads `requiredRole` / `requireWhitelist`; route meta
  typos fixed.
- `utils/domain.util.ts`: `toOrigin`, `buildDomainUrl`, `resolveSafeRedirect`,
  `resolveCookieDomain` so domain env vars work with or without a protocol.
  The cookie domain is only applied when the current host belongs to it, so
  Vercel preview URLs still work.
- Sign-out uses `scope: "local"`: signs this browser out of every subdomain
  without revoking your sessions on other devices (the old default was
  `global`).

### What you need to do after deploying

1. Make sure `NUXT_PUBLIC_COOKIE_DOMAIN=.rifqi.dev` is set on Vercel (it
   already defaults to that).
2. Expect to log in **once** more: the old `sb-auth` cookie is cleared.
3. Test: open an incognito window → console.rifqi.dev → you should land on
   the login page → sign in → you should land **directly on the console**
   (not home) → go to rifqi.dev → click Console → console opens without login.
4. If anything misbehaves, the browser console now logs only real errors.

---

## 2. Security

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| S1 | **Critical** | `/sync-session?redirect=<any URL>` appended the visitor's full session (access **and refresh** token) to whatever URL was passed. A link like `rifqi.dev/sync-session?redirect=https://attacker.example` handed your Supabase session to a third party. | ✅ page and route removed |
| S2 | High | Sessions travelled in URL query strings (`?session=`), so they landed in browser history, Vercel logs, `Referer` headers and probably GTM/GA page-view URLs. | ✅ removed (cookie-only now) |
| S3 | High | Open redirect after login: `redirect` was not validated. | ✅ `resolveSafeRedirect()` only allows our own hosts |
| S4 | High | `NUXT_PUBLIC_MC_ALEEERT_DEFAULT_API_SECRET` is in **public** runtime config, i.e. shipped to every browser. Same for the margin-calculator fallback password, hard-coded as `"satuduatiga"` in `useMarginCalculator.ts`. | 💡 rotate the secret, move the API calls to a Nuxt server route, delete the `prompt()` password fallback |
| S5 | Medium | Owner/whitelist checks happen only in the browser; protection of the data relies entirely on Supabase RLS. RLS policies for `projects`/`blog_posts`/`media` look correct (superadmin-only writes). | 💡 keep it that way; add RLS tests (`supabase test db`) when adding the new project tables |
| S6 | Medium | Public site showed **unpublished** projects to you when signed in (RLS lets the superadmin read drafts, and the public query didn't filter). Becomes more visible now that the session is shared with rifqi.dev. | ✅ public queries filter `is_published = true` |
| S7 | Low | Console layout used `navigateTo(externalUrl)` without `{ external: true }` (throws in Nuxt 3). | ✅ removed; middleware handles access |
| S8 | Low | robots.txt is the same on every subdomain: `Disallow: /auth/**` and `/console/**` never match because those paths don't exist on the subdomains, so auth.* and console.* are crawlable. | 💡 serve `Disallow: /` for auth/console hosts (Nitro route by host), plus `X-Robots-Tag: noindex` |

## 3. Bugs found along the way

| # | Finding | Status |
| --- | --- | --- |
| B1 | `useProject()` used the same `useAsyncData` key (`"projects"`) for featured and all projects, so going Home → Projects client-side showed only the featured ones. | ✅ separate keys |
| B2 | `HeroSection` built the logo `src` from `baseURL` on the server and `window.location.origin` on the client → hydration mismatch. | ✅ uses `/logo.svg` |
| B3 | `CrossDomainLink/Button` did a full page reload for every link, even on the same subdomain. | ✅ same-origin links now navigate client-side |
| B4 | `.github/workflows/deploy.yml` deploys to GitHub Pages with Node 18 and `./dist`; the site is on Vercel (Node 24, `.output`). It probably fails or does nothing on every push to `main`. | 💡 delete it (not done: it's a CI change, your call) |
| B5 | `.env.example` uses `auth.localhost` without a protocol; the old code only added `http://` for values starting with `localhost`, giving relative URLs locally. | ✅ handled by `toOrigin()` |
| B6 | `definePageMeta({ middleware, meta })` in console pages has no effect: routes are defined in `router/**` and passed through `app/router.options.ts`. | 💡 remove the dead `definePageMeta` blocks or move to file-based routing later |
| B7 | `LoginDialog` in `AuthProvider` can never open (`showLoginDialog` is never set to `true`). | 💡 delete it, or wire it to the margin calculator's "requireAuth" |

## 4. Landing page / design — 📋 see plan §2

- The hero is a grey gradient + logo + "Creating elegant solutions through
  clean code…" — generic, and it says nothing about data or visualisation.
- Stats section: "100% Client Satisfaction" and a hard-coded "35+ projects"
  read as filler and undermine credibility. Use real, sourced numbers (count
  published projects, years since first role from `work_experiences`) or
  remove.
- Poppins everywhere, Vuetify defaults (`v-btn` shapes, chips), and a global
  `button { background-color: #1a1a1a }` rule from the Vite template fight
  each other. There's no type scale or spacing system.
- Dark theme exists in `plugins/vuetify.ts` but the toggle is commented out
  and several components hard-code `background: white`.
- Projects grid: image-on-hover overlay hides the CTA on touch devices; no
  project detail page (that's ask #3).
- Footer still says "Software Engineer focused on building elegant, performant
  applications" — doesn't match the positioning you want.

## 5. Projects & CMS — 📋 see plan §3–4

- `projects` has one `description` text field and a single image. No slug, no
  long-form content, no gallery.
- The blog already has the pieces a detail page needs: the TipTap `Editor`
  component, `content_blocks` JSON, featured image + `media` table, slug-based
  public route. The project page should reuse them, not duplicate them.
- `projects/new.vue` and `projects/[id].vue` duplicate ~250 lines of form
  logic; a shared `ProjectForm` component is the natural place for the AI
  assistant panel.

## 6. SEO & performance

| Finding | Status |
| --- | --- |
| Sitemap is three static URLs; blog posts (and future project pages) are missing. | 💡 generate from Supabase in `sitemap.urls` |
| `og:image` falls back to `/img/default-og.jpg`, which doesn't exist in `public/`. | 💡 add one (or generate per page with `nuxt-og-image`) |
| Google Fonts loaded via CSS `@import` (render-blocking) on top of `@mdi/font` (~400 KB of icon CSS/font for ~20 icons). | 💡 self-host fonts with `@nuxt/fonts`; switch to tree-shaken MDI SVG icons (`@mdi/js` + Vuetify `mdi-svg` iconset) |
| `nuxt.config.ts` `content.documentDriven: true` + `content/blog/*.md` are leftovers — blog is served from Supabase. | 💡 remove `@nuxt/content` if unused (big dependency) |
| Production build took ~40 min on this WSL machine (not profiled; WSL file I/O on a large `node_modules` is the likely main cost). | 💡 removing unused `@nuxt/content` and `@mdi/font` will shrink it; build from the Linux filesystem if the repo lives on `/mnt/c` |

## 7. Developer experience

- Auth code logged session details (`console.log` of auth state, URLs with
  tokens) in production — ✅ removed with the rewrite.
- `@supabase/supabase-js` upgraded 2.49 → 2.120 (required by `@supabase/ssr`
  0.12). No other API changes were needed; typecheck is clean.
- Shell default Node on this machine is 16; the project needs 24
  (`nvm use 24`). Consider an `.nvmrc`.
- No tests at all. 💡 Start with Vitest for `utils/` and `useAuth` (the
  redirect rules are now pure functions and easy to test).
