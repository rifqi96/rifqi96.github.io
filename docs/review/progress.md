# Progress Log

## 2026-12-16

- Explored routing (`app/router.options.ts`, `router/**`), auth
  (`plugins/auth.ts`, `composables/useSupabaseClient.ts`, `useAuth`,
  middleware, sync-session), home sections, projects and console CMS.
- Root-caused the console login bug (findings §1): two Supabase clients,
  per-origin localStorage copies, refresh-token races, lost redirect.
- Found the `/sync-session` token-exfiltration issue (findings S1).
- Implemented Phase 0: `@supabase/ssr` cookie session on the parent domain,
  rewritten `useAuth` + middleware, removed sync-session, redirect validation,
  route meta fixes, published-only public queries, `useAsyncData` key fix,
  hero hydration fix, client-side same-origin navigation.
- Dependencies: added `@supabase/ssr@^0.12.7`, upgraded
  `@supabase/supabase-js` to `^2.114.0` (installed 2.120.1).
- Verification:
  - `nuxi typecheck`: 0 errors
  - `eslint` on all changed files: clean
  - `yarn build` (dummy Supabase env): success (~41 min on WSL)
  - Unit assertions for `utils/domain.util.ts` (redirect allow-list,
    protocol-relative / `javascript:` / look-alike hosts, cookie domain): pass
  - **Not verified**: the real Google login round trip — needs the production
    (or a local) Supabase project. See findings §1 "What you need to do".
- Wrote findings.md and implementation-plan.md (phases 1–4).
- Committed the bug fixes on branch `fix/console-login-shared-session`
  (`3f84d47`); docs kept out of that commit.
- Revised Phase 3 per request: OpenRouter + ChatGPT plan (OAuth) providers,
  keys stored in the settings DB. Researched OpenAI's Sign in with ChatGPT
  docs: plan usage for a hosted, closed-distribution site requires applying
  via OpenAI's interest form; documented flow (PKCE, scopes, refresh rotation,
  Responses API restrictions) captured in the plan. Secrets: `options.is_secret`
  + Supabase Vault + service-role-only RPCs.

- Phase 1 (landing page redesign) implemented; see implementation-plan.md
  "Phase 1 — as built". UAT in Chrome against the production Supabase
  project (anon key, read-only): desktop and 390px mobile, dark and light
  themes, theme cookie + SSR, chart hover/scroll-reveal, drawer, /projects,
  /blog, auth login. Project images and Work Experience were tested with
  injected data because anonymous reads of `media` / `work_experiences` are
  blocked by RLS (migration added, not applied).
