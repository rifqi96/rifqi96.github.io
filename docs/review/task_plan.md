# Task Plan — Website Review & Improvements (Dec 2026)

## Goal

Review rifqi.dev (main / auth / console subdomains), fix the console login bug,
apply safe quick wins, and write implementation plans for the larger asks:

1. Console login bug (intermittent redirect back to login)
2. Sleeker landing page with a data-viz-inspired look (visual only; existing copy unchanged)
3. Projects refactor — optional dedicated project page (blog-like + gallery)
4. AI-assisted project writing in the CMS (Q&A → draft, partial/full edits,
   target = description or detailed content)

## Phases

| #   | Phase                                                   | Status      |
| --- | ------------------------------------------------------- | ----------- |
| 1   | Explore codebase (routing, auth, home, projects, CMS)   | complete    |
| 2   | Root-cause the console login bug                        | complete    |
| 3   | General review (security, bugs, SEO, perf, DX)          | complete    |
| 4   | Write findings ([findings.md](findings.md))             | complete    |
| 5   | Write implementation plan ([implementation-plan.md](implementation-plan.md)) | complete    |
| 6   | Implement Phase 0: auth rewrite + security + quick wins | complete    |
| 7   | Verify (typecheck / lint / build)                       | complete    |
| 8   | Phase 1: landing page redesign                          | complete    |
| 9   | Phases 2–3 (project pages, AI CMS)                      | not started |

## Key decisions

| Decision | Why |
| --- | --- |
| Replace the two Supabase clients + `sb-auth` cookie/localStorage sync with **one** `@supabase/ssr` browser client storing the session in chunked cookies on `.rifqi.dev` | Root cause of the login bug is split session state across origins/clients; a parent-domain cookie is the standard way to share a Supabase session across subdomains and removes the need for `/sync-session` |
| Delete `/sync-session` | It put access + refresh tokens in the URL and accepted any `redirect` target → token exfiltration (critical) |
| Keep "intended destination" in `sessionStorage` on the auth origin between `/login` and `/callback`, and validate it against our own hosts | Avoids changing Supabase's redirect-URL allow-list; closes open redirect |
| AI writer uses OpenRouter (API key) by default and the official Sign in with ChatGPT plan-usage OAuth as a second provider; all keys/tokens live in `options` as Vault-encrypted secret rows that only server routes can read | User asked for OpenRouter + ChatGPT subscription and keys in the settings DB; plan usage for a hosted site needs OpenAI approval, and the Codex-client-ID/backend-api workaround risks the ChatGPT account |
| Big features (redesign, project pages, AI CMS) are planned, not built, in this pass | They need design sign-off, a DB migration applied to the production Supabase project and AI provider credentials |

## Errors encountered

| Error | Resolution |
| --- | --- |
| `/planning-with-files` and `/create-implementation-plan` skills not installed | Followed the same file-based approach manually (this folder) |
| Shell default Node is v16 | Used `nvm use 24` (project pins Node 24.x) |
