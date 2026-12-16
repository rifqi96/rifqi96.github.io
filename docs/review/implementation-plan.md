# Implementation Plan

Companion to [findings.md](findings.md). Phase 0 is done in this branch; the
remaining phases are designed so each one can ship on its own.

| Phase | What | Depends on | Size |
| --- | --- | --- | --- |
| 0 | Auth rewrite, security fixes, quick wins | — | ✅ done |
| 1 | Design system + landing page redesign (visual only, copy unchanged) | — | L |
| 2 | Project detail pages + gallery (optional per project) | — | M |
| 3 | AI-assisted project writing (OpenRouter + ChatGPT plan OAuth), keys in settings DB | Phase 2 schema | M |
| 4 | Clean-up backlog (robots, sitemap, fonts/icons, dead code, CI) | — | S |

Phases 1 and 2 are independent and can run in parallel; phase 3 needs phase
2's `content` field.

---

## Phase 0 — done

See findings §1–3. Files: `composables/useSupabaseClient.ts`,
`domains/auth/**`, `middleware/auth.ts`, `plugins/auth.client.ts`,
`utils/domain.util.ts`, `pages/auth/*`, `pages/_main/logout.vue`,
`layouts/*`, `components/CrossDomain*.vue`, `router/**`,
`services/project.service.ts`, `domains/home/{components/HeroSection.vue,composables/useProject.ts}`.
Deleted: `plugins/auth.ts`, `pages/_main/sync-session.vue`,
`router/_main/sync-session.ts`.

---

## Phase 1 — Landing page redesign (look and feel only)

**Scope: visual design only. All existing wording stays as it is** (hero
line, section titles, about text, stats labels, footer, CTAs). The data-viz
influence is purely aesthetic; the site's positioning and copy don't change.
Any copy edits stay your call, separate from this phase.

### Direction

Dark-first, editorial, precise, with the visual language of observability
dashboards and Observable / Pudding-style essays rather than a template
portfolio: a near-black canvas, one accent colour, monospace for numbers and
labels, generous whitespace, thin 1px rules and grids, and chart-like
graphics as decoration.

| Token | Value (proposal) |
| --- | --- |
| Background / surface / raised | `#0B0D10` / `#111418` / `#171B21` |
| Text / muted / faint | `#E8EAED` / `#9AA0A6` / `#5F6368` |
| Accent (one) | `#4FD1C5` (teal): links, focus, highlighted series |
| Data palette (charts only) | 5 hues validated for contrast on dark: teal, amber `#F6AD55`, violet `#9F7AEA`, rose `#F687B3`, sky `#63B3ED` |
| Type | Display/body: **Inter Tight** (or Geist); numbers/labels/code: **JetBrains Mono** (or Geist Mono); tabular numerals everywhere |
| Grid | 12-col, 72px max gutter, 8px spacing scale; hairline `rgba(255,255,255,.08)` rules |
| Motion | 150–250 ms, ease-out; charts animate in once on scroll; respect `prefers-reduced-motion` |

A light theme stays available (same tokens inverted) via the existing Vuetify
theme, with a working toggle.

### Page structure (same sections and text, new presentation)

1. **Hero:** same logo, description line and two buttons, restyled on the
   new grid. Behind or beside it, an animated chart drawn from real data
   (e.g. GitHub contributions as a streamgraph, or projects by technology over
   time from Supabase) as a visual element, with no extra headline copy.
2. **Stats:** same labels and values, set in mono with small sparklines
   where there's data behind the number.
3. **Featured projects:** same content, as large horizontal cards (cover
   image, title, description, tech tags in mono). The call to action is always
   visible, not hover-only. Cards link to the project page once Phase 2 ships.
4. **About:** same text, editorial layout (narrow measure, larger leading).
5. **Skills:** same skills, shown as a compact matrix/heatmap instead of a
   chip cloud.
6. **Experience:** same entries, shown as a horizontal timeline (Gantt-like
   bars per role) instead of stacked cards.
7. **Contact and footer:** same text and links, minimal mono styling.

### Implementation steps

1. `assets/css/tokens.css` (CSS custom properties) + update
   `plugins/vuetify.ts` themes to read them; delete the Vite-template rules in
   `main.css` (`button {…}`, `a {…}`, `h1 {…}`, `em {…}`).
2. Fonts via `@nuxt/fonts` (self-hosted, no render-blocking `@import`).
3. Chart layer: **D3 modules** (`d3-scale`, `d3-shape`, `d3-array`) rendering to
   SVG inside Vue components (no React-style wrapper libraries). Components:
   `HeroChart.vue`, `Sparkline.vue`, `SkillHeatmap.vue`, `ExperienceTimeline.vue`.
   Each takes plain data props, is responsive (`ResizeObserver`), has an
   accessible `<title>/<desc>` + visually-hidden data table, and a static
   first paint for SSR.
4. Data: a Nitro route `server/api/stats.get.ts` that aggregates projects,
   experience and (optionally) GitHub contributions, cached with
   `defineCachedEventHandler` (e.g. 6 h). The hero must not depend on GitHub
   being up: fall back to Supabase-only data.
5. Rebuild `domains/home/components/*` section by section behind the same
   `pages/_main/index.vue`; ship when all sections are done (or behind a
   `?v=2` preview query while in progress). Text is moved, not rewritten.
6. Lighthouse budget: LCP < 2.0 s on mobile, CLS < 0.05, JS for the home page
   < 150 KB gz (D3 modules are ~30 KB).

### Open questions for you

- Which 3–4 projects to feature (if different from the current featured ones).
- Hero dataset: GitHub contributions (needs a GitHub token on the server) or
  something from your own work you'd like to showcase?
- Keep Vuetify for the public site, or only for the console? (Recommendation:
  keep it for now; the redesign mostly replaces styling, not components.)
- Optional, separate from this phase: the Stats section's "100% Client
  Satisfaction" and hard-coded "35+" (see findings §4). The redesign keeps
  them unless you decide otherwise.

---

## Phase 2 — Project detail pages + gallery

### Data model (migration `supabase/migrations/2026xxxx_project_details.sql`)

```sql
ALTER TABLE projects
  ADD COLUMN slug TEXT UNIQUE,
  ADD COLUMN has_detail_page BOOLEAN NOT NULL DEFAULT false, -- your "optional, hidden by default"
  ADD COLUMN content TEXT,                 -- long-form HTML from the TipTap editor
  ADD COLUMN content_blocks JSONB DEFAULT '[]'::jsonb, -- same shape as blog_posts
  ADD COLUMN role TEXT,                    -- "Lead frontend", "Solo", …
  ADD COLUMN outcome TEXT;                 -- one-line result, used on cards

CREATE TABLE project_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  media_id UUID NOT NULL REFERENCES media(id) ON DELETE CASCADE,
  caption TEXT,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, media_id)
);
ALTER TABLE project_media ENABLE ROW LEVEL SECURITY;
-- public read only when the parent project is published
CREATE POLICY "Public can view media of published projects" ON project_media
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM projects p WHERE p.id = project_id AND p.is_published));
CREATE POLICY "Superadmin full access" ON project_media
  FOR ALL USING (auth.uid() IN (SELECT id FROM profiles WHERE role = 'superadmin'));

-- backfill slugs from titles
UPDATE projects SET slug = lower(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g'))
  WHERE slug IS NULL;
```

`types/Project.ts` gains the new fields plus `gallery?: ProjectMedia[]`.

### Public site

- Route `/projects/:slug` (`router/_main/projects.ts` + `pages/_main/projects/[slug].vue`).
  Only resolvable when `is_published && has_detail_page`; otherwise 404.
- Layout: cover image, title, role · dates · tech (mono), outcome line, the
  rich content (reuse the blog's renderer/styles), then a **gallery**: masonry
  grid with captions, opening a keyboard-navigable lightbox (`<dialog>`,
  arrow keys, Esc, swipe). Images through `<NuxtImg>` with `sizes` and lazy
  loading.
- `ProjectCard`: if `has_detail_page` → whole card links to `/projects/:slug`;
  else today's behaviour (external link / repo). CTA always visible (no
  hover-only overlay — touch devices).
- SEO: per-page title/description/og:image (cover), add project URLs to the
  sitemap.

### Console

- Extract a shared `components/console/ProjectForm.vue` from `new.vue` and
  `[id].vue` (they duplicate ~250 lines).
- New sections in the form:
  - **Detail page** switch (`has_detail_page`, off by default) — reveals slug
    (auto from title, editable), role, outcome, and the `Editor` for content.
  - **Gallery** manager: multi-upload via existing `mediaService.upload`
    (folder `projects/<id>`), drag to reorder (`vuedraggable-es`, already a
    dependency), caption per image, delete.
- Service: `projectService.getGallery / addToGallery / reorderGallery /
  removeFromGallery`.

---

## Phase 3 — AI-assisted project writing (OpenRouter + ChatGPT plan)

Two providers behind one interface, both configured from **Console →
Settings**, with every key and token stored in the settings database
(encrypted, never sent to the browser):

| Provider | Auth | Pays with | Status |
| --- | --- | --- | --- |
| **OpenRouter** (default) | API key | OpenRouter credits | Works as soon as a key is saved. Any model on openrouter.ai (OpenAI, Anthropic, Google, …) |
| **ChatGPT plan** | OAuth ("Sign in with ChatGPT", plan-usage scopes) | Your ChatGPT Plus/Pro allowance | Needs OpenAI to approve a client for this site (see 3.3). Built behind a switch; uses OpenRouter until approved |

### 3.1 UX (in `ProjectForm`)

1. **"Write with AI"** opens a side panel (interview).
2. The panel asks a short, fixed set of questions; you answer in free text and
   can skip any:
   - What is the project, in one or two sentences? Who is it for?
   - What problem did it solve / why did it exist?
   - What was *your* role and contribution? (team size, what you owned)
   - Key technical decisions or challenges?
   - Results — numbers, users, impact, what you'd do differently?
   - Links, stack, dates (pre-filled from the form; editable).
3. **Target**: `Short description` · `Detailed content` · `Both`.
4. **Mode** for existing text:
   - *Fill empty* (default when the field is empty)
   - *Rewrite all* (replace the field)
   - *Rewrite selection*: select text in the description or the TipTap
     editor, click "Rewrite with AI", optionally add an instruction
     ("shorter", "more technical", "emphasise my role"). Only the selected
     range is replaced.
5. The result appears as a **preview/diff**; click *Insert* or *Discard*.
   Nothing is saved automatically. Answers are kept in `projects.ai_brief
   JSONB` so you can regenerate later.
6. A small provider badge shows which provider/model answered, plus a
   per-request provider override (e.g. "use OpenRouter this time").

### 3.2 Settings and secret storage

Today `options` rows are readable by the superadmin **from the browser**
(RLS `Superadmin can view all options`), and the settings page loads every
value into the page. That's fine for flags, not for API keys or OAuth refresh
tokens (an XSS or a leaked session would expose them). So secrets get their
own path:

**Migration `2026xxxx_secret_options.sql`**

```sql
-- 1. Mark secret rows; the value column for them holds a Vault secret id.
ALTER TABLE options ADD COLUMN is_secret BOOLEAN NOT NULL DEFAULT false;

-- 2. Browser clients (even the superadmin) never read secret rows.
DROP POLICY "Superadmin can view all options" ON options;
DROP POLICY "Superadmin can manage options" ON options;
CREATE POLICY "Superadmin can view non-secret options" ON options
  FOR SELECT USING (is_superadmin() AND NOT is_secret);
CREATE POLICY "Superadmin can manage non-secret options" ON options
  FOR ALL USING (is_superadmin() AND NOT is_secret)
  WITH CHECK (is_superadmin() AND NOT is_secret);
-- (whitelisted/public policies stay; add AND NOT is_secret to both)

-- 3. Server-only accessors around Supabase Vault (encrypted at rest).
CREATE FUNCTION set_secret_option(p_key TEXT, p_value TEXT, p_description TEXT DEFAULT NULL)
  RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ … $$;
  -- vault.create_secret / vault.update_secret, upsert options row
  -- (key, value = vault id, is_secret = true, access_level = 'superadmin_only')
CREATE FUNCTION get_secret_option(p_key TEXT) RETURNS TEXT … ;  -- reads vault.decrypted_secrets
CREATE FUNCTION delete_secret_option(p_key TEXT) RETURNS VOID … ;
REVOKE ALL ON FUNCTION set_secret_option, get_secret_option, delete_secret_option
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION set_secret_option, get_secret_option, delete_secret_option
  TO service_role;
```

- Only Nitro server routes call these RPCs, with a **service-role** Supabase
  client (`NUXT_SUPABASE_SERVICE_KEY`, already in private runtime config). The
  browser never receives a secret value, only `{ isSet, last4, updatedAt }`.
- Fallback if Vault isn't available on the project: AES-256-GCM in the app
  with a `NUXT_SETTINGS_ENCRYPTION_KEY` env var, ciphertext stored in
  `options.value`. Vault is preferred because no extra key has to be managed.
- Also move the margin calculator's `MC_ALEEERT_DEFAULT_API_SECRET` to a secret
  option (findings S4).

**Setting keys**

| Key | Secret | Purpose |
| --- | --- | --- |
| `AI_PROVIDER` | no | `openrouter` or `chatgpt` |
| `AI_FALLBACK_TO_OPENROUTER` | no | retry on OpenRouter when the ChatGPT plan is exhausted/unavailable |
| `AI_OPENROUTER_API_KEY` | **yes** | OpenRouter key |
| `AI_OPENROUTER_MODEL` | no | model slug picked from a dropdown filled from OpenRouter's model list (only models supporting structured outputs) |
| `AI_CHATGPT_CLIENT_ID` | no | `oaiapp_…` client id issued by OpenAI |
| `AI_CHATGPT_CLIENT_SECRET` | **yes** | only if OpenAI issues a confidential client |
| `AI_CHATGPT_TOKENS` | **yes** | JSON: access token, refresh token, expiry, granted scopes, account email |
| `AI_CHATGPT_MODEL` | no | model picked from `GET /v1/models` with the ChatGPT token |

**Console → Settings → "AI" card** (new, separate from the generic options
table): provider radio, OpenRouter key field (write-only, shows `••••last4`),
model pickers, "Test connection", and **Connect / Disconnect ChatGPT**
showing the connected account email and token expiry.

**Server routes** (all check the shared-cookie session server-side with
`@supabase/ssr` `createServerClient` and require `profiles.role =
'superadmin'`):

- `GET /api/console/ai/settings`: non-secret settings + secret status
- `PUT /api/console/ai/settings`: save settings; secrets via `set_secret_option`
- `POST /api/console/ai/test`: one tiny request to the selected provider
- `GET /api/console/ai/models?provider=`: model list for the dropdowns
- `GET /api/console/ai/chatgpt/connect` and `GET /api/console/ai/chatgpt/callback`: OAuth (3.3)
- `POST /api/console/ai/chatgpt/disconnect`: revoke + delete tokens
- `POST /api/console/ai/project-draft`: generation (3.4)

### 3.3 ChatGPT plan via OAuth: what OpenAI allows (researched 2026-12-16)

OpenAI's official **Sign in with ChatGPT** (launched at DevDay, Sept 2026)
lets an app send Responses API requests that use the signed-in user's plan
allowance (Go/Plus/Pro/Business). Usage counts against the same allowance as
ChatGPT/Codex, and you can cap each app's share in ChatGPT **Settings →
Usage**.

**Eligibility is the catch.** Plan usage is currently open to open-source and
locally hosted apps and to "selected private clients". Commercial partners
are in a limited trial with a waitlist, and *paid or remotely hosted* apps
must apply through the interest form. A hosted site like rifqi.dev isn't
self-serve, even though the repo is public. So:

1. **Apply** at <https://openai.com/form/sign-in-with-chatgpt-interest/> and
   create an OAuth app at <https://platform.openai.com/oauth-apps> (org owner
   needed; if "OAuth apps" is missing, SIWC isn't enabled for the org yet).
   Register `https://console.rifqi.dev/api/console/ai/chatgpt/callback` as the
   redirect URI and request the plan-usage scopes.
2. Until approved, `AI_PROVIDER=openrouter`. The ChatGPT code ships behind
   the switch and can be tested by org members during OpenAI's review.

**Flow (documented):**

- Discovery `https://auth.openai.com/.well-known/openid-configuration`;
  authorize `https://auth.openai.com/api/accounts/authorize`; token
  `https://auth.openai.com/api/accounts/oauth/token`.
- Authorization code + **PKCE (S256)**, `state` and nonce kept in a short-lived,
  httpOnly, server-signed cookie on console.*.
- Scopes `openid profile email offline_access resource.invoke chatgpt.tokens.use.direct`
  and `resource=https://api.openai.com/v1` on authorize, code exchange **and**
  refresh.
- After exchange, **check the granted `scope` contains
  `chatgpt.tokens.use.direct`** (an ID token alone doesn't grant plan usage);
  verify the ID token against JWKS; store tokens in `AI_CHATGPT_TOKENS`.
- Access tokens last about 1 h; refresh tokens rotate on every refresh (30-day
  sliding window). Refresh = `grant_type=refresh_token`, `client_id`,
  `refresh_token`, `resource` (no `scope`). **Serialize refreshes**: Vercel can
  run several instances, and a reused refresh token is rejected
  (`refresh_token_reused`). Use a lease row (`ai_token_lease` with
  `locked_until`, claimed through a `SECURITY DEFINER` RPC with `FOR UPDATE`)
  and save access token, refresh token, expiry and scopes together.
- `invalid_grant`, `refresh_token_expired`, `refresh_token_invalidated` or
  `refresh_token_reused` → mark "Reconnect ChatGPT" in settings. Disconnect
  posts to the discovery `revocation_endpoint`, then deletes the secret.
  OpenAI doesn't notify the app if you disconnect from ChatGPT's side; this
  surfaces as a failed refresh.

**Inference with the plan token:** `POST https://api.openai.com/v1/responses`
with `Authorization: Bearer <access token>`, **`stream: true` and
`store: false` are required**, system prompt in `instructions`. Not
supported: `temperature`, `max_output_tokens`, `metadata`, `user`,
`previous_response_id`, hosted tools (file search, code interpreter, image
generation). Function tools **are** supported. Structured outputs
(`text.format`) aren't documented either way, so the draft is returned
through a **function tool call** (`submit_draft` with a strict JSON schema)
instead. Usage errors: `subscription_sharing_usage_limit_exceeded` (429),
`…_usage_unavailable` (503), `…_user_not_eligible` (403), possibly
mid-stream as `response.failed`. These trigger the OpenRouter fallback when
it's enabled.

**Rejected route:** many tools reuse the Codex CLI's public client ID and call
`chatgpt.com/backend-api/codex/responses`. OpenAI's docs say not to use
`backend-api`, the client ID isn't issued to this site, and the loopback-only
redirect (`127.0.0.1:1455`) of the open-source flow doesn't fit a hosted
site. The risk is action against your ChatGPT account, so this plan doesn't
use it.

### 3.4 Generation server

- Dependencies: `openai` (official SDK; OpenRouter is OpenAI-compatible, so
  one SDK serves both: `baseURL: "https://openrouter.ai/api/v1"` vs
  `https://api.openai.com/v1`), `zod`, `sanitize-html`.
- `server/utils/ai/` with a small provider interface:

  ```ts
  interface DraftProvider {
    streamDraft(req: DraftRequest, signal: AbortSignal): AsyncIterable<DraftEvent>;
  }
  // DraftEvent = { type: "delta"; field; text } | { type: "done"; result } | { type: "error"; code; message }
  ```

  - `openRouterProvider`: Chat Completions with `stream: true`,
    `response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }`,
    `provider: { require_parameters: true }` (so OpenRouter only routes to
    endpoints that support structured outputs), plus optional `HTTP-Referer` /
    `X-Title` attribution headers.
  - `chatGptPlanProvider`: Responses API streaming as described in 3.3, draft
    returned through the `submit_draft` function tool.
- `POST /api/console/ai/project-draft`
  - Auth: superadmin via server-side session check (this endpoint spends
    money/quota).
  - Input (zod): `{ answers, target, mode, existing?: { description?, content? },
    selection?: { field, text, before, after }, instruction?, provider? }`.
  - Output schema: `{ description?: string ≤ 280 chars, content?: string }`
    (HTML limited to `p/h2/h3/ul/ol/li/strong/em/a/code/blockquote`), or
    `{ replacement }` for *Rewrite selection* (with `before`/`after` sent as
    context only).
  - Streams to the browser with SSE (`sendStream`) so the long content fills
    in progressively; the client can abort.
  - Prompt: one stable system prompt (first person, concrete, no buzzwords,
    **never invent facts or numbers**; mark gaps as `[TODO: …]`).
  - Validate the final JSON with zod; sanitise HTML before it reaches the
    editor; map provider errors to clear messages ("ChatGPT plan limit
    reached, retried on OpenRouter").
  - Rate limit: e.g. 30 requests/hour (counter table).
  - Logging: provider, model, latency, token usage; never prompts' secrets or
    tokens.
- Client: `domains/console/composables/useProjectWriter.ts` (SSE reader,
  abort, preview state) and `components/console/AiWriterPanel.vue`.

### 3.5 Build order

1. Secret storage migration + server helpers (`getSecretOption`,
   `setSecretOption`) + AI settings card with OpenRouter only.
2. Draft endpoint + panel on OpenRouter (usable end-to-end).
3. *Rewrite selection* in the description field and TipTap editor.
4. ChatGPT OAuth connect/refresh/disconnect + `chatGptPlanProvider` +
   fallback. Enable once OpenAI approves the client.

### 3.6 Cost

A full draft is about 1–2K input + 1–1.5K output tokens: a few cents on
OpenRouter depending on the model chosen, and $0 extra on the ChatGPT plan
(counts against your plan's usage allowance).


---

## Phase 4 — Clean-up backlog

- robots: `Disallow: /` + `X-Robots-Tag: noindex` on auth/console hosts.
- Sitemap from Supabase (blog posts, project pages).
- Fonts via `@nuxt/fonts`; icons via `@mdi/js` SVG set instead of `@mdi/font`.
- Remove `@nuxt/content` + `content/` if unused; remove dead `definePageMeta`
  blocks in console pages and the unused `LoginDialog`.
- Delete `.github/workflows/deploy.yml` (GitHub Pages, Node 18 — site is on Vercel).
- Margin calculator: move the API secret server-side, delete the hard-coded
  password fallback, rotate the leaked secret.
- Add `.nvmrc` (24) and Vitest with tests for `utils/domain.util.ts` and
  `useAuth` redirect rules.
- Serve a default `og:image`.

## Verification checklist per phase

- `yarn typecheck`, `yarn lint`, `yarn build` pass.
- Manual: login flow across all three subdomains in incognito (Phase 0);
  Lighthouse mobile ≥ 90 performance / 100 accessibility on home (Phase 1);
  project page renders with/without detail page and gallery, RLS hides drafts
  when signed out (Phase 2); AI endpoint rejects non-superadmin and never
  invents facts in a quick spot-check of 5 drafts; secret options never appear in
  any browser response or in `select * from options` as the superadmin; a
  forced token refresh from two parallel requests doesn't trigger
  `refresh_token_reused` (Phase 3).

## Sources (Phase 3 research, 2026-12-16)

- OpenAI, Sign in with ChatGPT docs: <https://developers.openai.com/siwc/llms-full.txt>,
  [registration and sign-in](https://developers.openai.com/siwc/token-sharing-open-source/sign-in),
  [models and inference](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference),
  [request a client ID](https://developers.openai.com/siwc/request-client-id)
- OpenAI Help: [Using your ChatGPT plan in other apps and sites](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)
- OpenRouter: [Structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs),
  [API overview](https://openrouter.ai/docs/api_reference/overview)
- Supabase Vault (encrypted secrets in Postgres): <https://supabase.com/docs/guides/database/vault>
