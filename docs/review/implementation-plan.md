# Implementation Plan

Companion to [findings.md](findings.md). Phase 0 is done in this branch; the
remaining phases are designed so each one can ship on its own.

| Phase | What | Depends on | Size |
| --- | --- | --- | --- |
| 0 | Auth rewrite, security fixes, quick wins | — | ✅ done |
| 1 | Design system + landing page redesign (visual only, copy unchanged) | — | ✅ done (see "Phase 1 — as built") |
| 2 | Project detail pages + gallery (optional per project) | — | ✅ done (see "Phase 2 — as built") |
| 3 | AI-assisted project writing (OpenRouter + ChatGPT plan OAuth), keys in settings DB | Phase 2 schema | ✅ OpenRouter done (see "Phase 3 — as built"); ChatGPT plan deferred |
| 4 | Clean-up backlog (robots, sitemap, fonts/icons, dead code, CI) | — | ✅ done (see "Phase 4 — as built") |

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

### Email/password sign-in and local test setup (2026-12-16)

- The login page has an email/password form above "Sign in with Google". It
  uses Supabase's Email provider; Google OAuth is unchanged. The role and
  whitelist rules are the same for both methods.
- **Production:** password accounts only work once the Email provider is on
  (Supabase dashboard → Authentication → Providers). Turn public sign-ups off
  and create accounts in the dashboard; the site has no sign-up form.
- `scripts/seed-local.ts` seeds a local Supabase with three test accounts
  (superadmin, whitelisted member, non-whitelisted visitor) and sample data.
  It refuses any non-local URL.
- Console blog routes now use the console layout (they rendered inside the
  public layout before).
- UAT against the local stack: owner reaches the console dashboard, projects,
  experience and blog; the margin calculator loads its options; a
  non-whitelisted user gets "Access Denied"; wrong passwords show an error;
  logout clears the shared session.

### Phase 1 — as built (2026-12-16)

Decisions taken for the open questions above (all easy to change later):

- **Featured projects:** unchanged (the `is_featured` flag in the CMS).
- **Hero dataset:** Supabase only, no GitHub token. The hero shows a
  technology × project matrix of the published projects (rows: the 8 most
  used technologies, columns: projects, row totals as bars), served by
  `GET /api/stats` (`server/api/stats.get.ts`, cached 1 h, stale-while-
  revalidate). Technology names are folded with `utils/technology.util.ts`
  ("Vue 3", "vue3", "Vue.js" → Vue).
- **Vuetify:** kept. Two new themes, `siteDark` (default) and `siteLight`,
  are used only by `layouts/default.vue` (`<v-app :theme>`); the console
  keeps the old `light` theme. The choice is stored in the `rr-theme` cookie
  so the server renders the right theme (no flash). Toggle in the app bar.
- **Stats:** values unchanged ("35+", "100%"); each now has a small graphic
  (year ruler, unit squares, skill-level bars, meter).

What changed:

- `assets/css/tokens.css`: colour, type, spacing and motion tokens scoped
  to the site themes; `main.css` lost the Vite-template rules (`button`,
  `h1`, `em`, `prefers-color-scheme`) and the Google Fonts `@import`.
- Fonts self-hosted with `@nuxt/fonts` (Inter Tight, JetBrains Mono, plus
  Poppins for the console). Pinned to `^0.11.4`: 1.x needs `@nuxt/kit` 4.
- D3 modules `d3-scale` + `d3-array` only (no `d3-shape` was needed).
- Charts (`domains/home/components/charts/`): `HeroChart`, `SkillHeatmap`,
  `ExperienceTimeline`. SVG/HTML rendered on the server in their final state;
  below-the-fold charts animate once on scroll (`useRevealOnScroll`), never
  when the visitor prefers reduced motion. Each has an accessible label and
  the hero chart a visually-hidden data table.
- Sections rebuilt on a 12-column grid with numbered headers
  (`SectionHeader`), horizontal featured cards with the CTA always visible,
  editorial About, heat-strip Skills, Gantt-style Experience with linked
  details, minimal Contact and footer. `/projects` uses the same cards.
- `AuthProvider` no longer hides public pages until auth has initialised:
  only routes with the `auth` middleware wait. Before this, the server sent
  an empty `<main>` for every public page (no content for crawlers, slow
  first paint).
- Copy: unchanged, except the auth login card now inverts its logo on dark.

Found during UAT (not design):

- **Anonymous visitors can't read `media` or `work_experiences`**, so on the
  live site logged-out visitors see no project images and an empty Work
  Experience section. `media`'s "read for everyone" policy has no `USING`
  clause (matches no rows); `work_experiences` is authenticated-only.
  Migration `supabase/migrations/20261216000000_public_read_homepage_data.sql`
  fixes both; **not applied** — apply it to the production project when
  you're happy with it. Until then those two areas stay empty for visitors.

Not verified: Lighthouse numbers (dev server only), the console and the
margin calculator in the browser (both need a signed-in whitelisted user),
and blog post pages (no published posts in the database).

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

### Phase 2 — as built (2026-12-17)

- **Migration** `20261217000000_project_details.sql`: `slug` (unique,
  lowercase-dash format, backfilled from titles with an id suffix on
  duplicates), `has_detail_page` (off by default; needs a slug), `content`,
  `role`, `outcome`; table `project_media` (caption, order) with RLS
  (visitors only see galleries of published projects; superadmin manages).
  Deleting a project deletes its gallery images and files. `content_blocks`
  was left out: the blog's block parser is a stub, so it would only store
  `[]`.
- **Public:** `/projects/:slug` (`pages/_main/projects/[slug].vue`) for
  published projects with a detail page, 404 otherwise. Role · dates, outcome,
  technologies, links, cover, write-up (`.rr-prose`), and a masonry gallery
  with a `<dialog>` lightbox (arrow keys, buttons, swipe, Esc, backdrop
  click; focus returns to the thumbnail). Per-page title, description,
  og:image (cover) and canonical URL. Cards with a detail page get "Read
  more" and a small external-link button; the title links too. Detail pages
  are in the sitemap. Plain lazy `<img>` instead of `<NuxtImg>`: IPX would
  need the Supabase host whitelisted and adds a function call per image.
- **Console:** `domains/console/components/ProjectForm.vue` shared by add and
  edit (adds start/end dates, which the old forms didn't have). "Detail page"
  card: page address (follows the title until edited, checked for
  duplicates), role, outcome, write-up editor
  (`ProjectContentEditor.vue`, TipTap with p/h2/h3/lists/quote/code/link;
  the blog editor's required featured-image + block layout didn't fit) and
  `ProjectGalleryManager.vue` (multi-upload or drop, captions, drag or
  up/down buttons to reorder, delete; saved immediately). New projects with a
  detail page open in the editor after creation so the gallery can be added.
- **Seed:** "[Seed] Data Dashboard" has a detail page, write-up and a
  3-image gallery.
- **Production:** apply the migration (`npx supabase db push`) before
  deploying.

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


### Phase 3 — as built (2026-12-17)

Built steps 1–3 of 3.5 (OpenRouter only). Step 4, the ChatGPT plan provider,
waits until OpenAI issues a client ID for the site (decided 2026-12-17).

- **Migration** `20261217010000_secret_options_and_ai.sql`:
  `options.is_secret`; all `options` policies now exclude secret rows (so no
  browser client, the superadmin's included, can read them);
  `set_secret_option` / `get_secret_option` / `delete_secret_option` around
  Supabase Vault, executable by `service_role` only; `projects.ai_brief`;
  `ai_requests` (RLS on, no policies: server only) for the rate limit and
  usage log.
- **Server** (`server/utils/`, `server/api/console/ai/`): service-role
  client; `requireSuperadmin` checks a `Authorization: Bearer` access token
  (not the cookie, so other sites can't trigger the routes) and
  `profiles.role`. Routes: `GET/PUT settings` (key write-only, returned as
  `{ isSet, last4, updatedAt }`), `GET models` (OpenRouter models with
  `structured_outputs`), `POST test`, `POST project-draft` (draft or
  rewrite-selection, streamed as SSE: `start` → `progress` → `done`/`error`).
  OpenRouter is called with plain `fetch` (no SDK needed without the ChatGPT
  provider): Chat Completions, `stream`, strict `json_schema`,
  `provider.require_parameters`. Partial JSON is read as it streams for the
  live preview; the final answer is validated with zod, HTML sanitised to
  p/h2/h3/ul/ol/li/strong/em/a/code/blockquote (`sanitize-html`), the
  description cut to ~280 characters. 30 requests per hour per user; each
  request logged with model, latency, tokens and status (no prompt text).
- **Console:** Settings → "AI writer" card (key, model picker with prices,
  test, usage this hour). In the project form, "Write with AI" opens a side
  panel: six optional interview questions (saved as `ai_brief`), target
  (description / write-up / both; write-up only with a detail page), write
  fresh or rewrite what's there, streamed preview (plain text until the
  sanitised result arrives), Insert / Discard. "Rewrite selection" works in
  the description and the write-up editor, with an optional instruction;
  only the selected range is replaced.
- **Testing:** against a local mock (`NUXT_AI_OPENROUTER_BASE_URL`), not
  the real OpenRouter. Unit tests for the partial-JSON reader and the
  sanitiser.
- **Production:** apply the migration, make sure `NUXT_SUPABASE_SERVICE_KEY`
  is set in Vercel, then add the OpenRouter key and model in Console →
  Settings. Drafts stream inside one request: the Vercel
  function gets `maxDuration: 60` (Hobby limit without Fluid compute;
  `FUNCTION_MAX_SECONDS` in `nuxt.config.ts`) and the writer stops itself
  at 52 s with a clear message. The write-up is asked to stay around
  250–450 words. With Fluid compute on, the limit can go up to 300 s.
- **Not moved:** the margin calculator's `MC_ALEEERT_DEFAULT_API_SECRET`
  stays a whitelisted (browser-readable) option. The calculator writes it
  into the order text whitelisted users copy into their alerts, so they must
  see it; a secret option would gain nothing.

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

### Phase 4 — as built (2026-12-17)

- **robots / noindex:** main host allows `/` except `/margin-calculator`
  and `/logout`. auth.* and console.* serve `Disallow: /` and an
  `X-Robots-Tag: noindex, nofollow` header (`server/plugins/robots-hosts.ts`).
- **Sitemap:** the module's page scan listed internal paths (`/_main/…`,
  `/console`, `/auth/login`) on the live site; it is off
  (`excludeAppSources`). Static pages are listed in `nuxt.config.ts`, blog
  posts come from Supabase (`server/api/__sitemap__/urls.ts`).
- **Fonts:** already self-hosted in Phase 1. **Icons:** `@mdi/font` replaced
  by inline SVG paths from `@mdi/js`; `config/mdiIcons.ts` lists the icons in
  use (add a line when using a new one; dev logs a warning for unknown names).
- **Removed:** `@nuxt/content`, `@nuxtjs/mdc`, `gray-matter`, `content/`, the
  one-off `scripts/migrate-blog-posts.ts`, every `definePageMeta` block (routes
  come from `router/**`), `LoginDialog`, `.github/workflows/deploy.yml`.
- **Margin calculator:** the slot and API secret come only from the
  `options` table (rows with `access_level = 'whitelisted'`), no longer from
  `NUXT_PUBLIC_MC_*` env vars, so they are no longer shipped to every visitor.
  The `prompt()` password fallback is gone; the route's auth middleware
  already requires a whitelisted user. **Still to do (you):** rotate the
  Aleeert API secret (the old one was public), store the new one in
  `options`, and delete the `NUXT_PUBLIC_MC_*` variables in Vercel.
- **Tooling:** `.nvmrc` (24); Vitest 3 (`yarn test`) with tests for
  `utils/domain.util.ts`, the post-login redirect rule
  (`domains/auth/utils/postLoginUrl.ts`, extracted from `useAuth`) and the
  server-side session cookie reader. Vitest 3, not 5: 5 needs Vite ≥ 6.4 and
  Nuxt 3.15 ships 6.2.
- **og:image:** `public/og-default.png` (1200×630), drawn by
  `scripts/og/og-default.html`; set site-wide in `layouts/default.vue`, blog
  posts with an image still use their own.

### Design review follow-up (D + E) — as built (2026-12-17)

From the design review after Phase 1 (A–C were built with Phase 1):

- **D1 — Technology network** (`charts/TechNetwork.vue`) replaces the
  self-rated skill bars in Technical Expertise. Nodes: technologies from
  published projects and roles (top 26), sized by projects + roles; links:
  used together (each node's 4 strongest kept). Data: `network` in
  `GET /api/stats` (cache `site-stats-v3`). d3-force layout runs the same on
  server and client (no hydration jump); circles can be dragged and settle
  back; hover is linked to the page-wide technology highlight. Taller layout
  under 640px. Falls back to plain technology tags if stats are unavailable.
- **D2 — Stack over time** (`charts/StackOverTime.vue`) above the timeline in
  Work Experience: a streamgraph of the technologies used each year (each
  role adds the share of the year it ran), top 7 plus "Other"; drawn in from
  the left on scroll; hovering a band highlights it everywhere and the
  caption shows its roles and years.
- **E — Polish:** timeline bars carry a dot per technology (hover to
  highlight) and a tooltip with dates and duration; section dividers and
  section-number rules draw as the section scrolls in (CSS scroll-driven
  animations, named view timelines; static where unsupported or with reduced
  motion); project images shift slightly against the cursor.
- A technology keeps the same palette colour in every chart
  (`technologyColorSlot` in `utils/technology.util.ts`).

### Blog — as built (2026-12-20)

The blog predated the project pages and had drifted from them. It now follows
the same flow:

- **Migration** `20261220000000_blog_publishing.sql`: `ai_brief`, slug format
  check, `published_at` required once published, one public-read policy that
  also checks the date, `ai_brief` hidden from `anon` by column grants, and an
  `updated_at` trigger.
- **Console:** `BlogPostForm.vue` shared by new and edit (address follows the
  title until edited, checked for duplicates; tags; description; cover;
  publish switch and date). Saving stays on the page. The list shows Draft /
  Scheduled / Live and links live posts to the public site.
- **Shared with projects:** `ProjectContentEditor.vue` became
  `ContentEditor.vue` (posts add images and code blocks), the cover card is
  `CoverImageCard.vue`, "Rewrite selection" is `useTextRewrite.ts`, and
  `useProjectWriter.ts` became `useAiWriter.ts`.
- **AI writer:** `POST /api/console/ai/project-draft` became
  `POST /api/console/ai/draft`, with a `subject` (`project` or `post`) that
  picks the questions, prompt and allowed tags. A draft can keep images that
  are already in the post but not add any.
- **Public:** `/blog` (list, `?tag=` filter) and `/blog/:slug` in the
  redesign's style, linked from the navigation, drawer and footer. Scheduled
  posts are left out of the list, the page and the sitemap until their date.
- **Removed:** the old block editor (`components/Editor`), with its global
  stylesheet, icons and TipTap packages.
- **Private AI briefs** (`20261220010000_private_ai_briefs.sql`): `ai_brief` of
  projects and posts is readable by superadmins only, through two functions;
  `anon` and `authenticated` can select named columns only.
- **Production:** deploy first, then apply both migrations right away
  (`npx supabase db push`). The site deployed before this change reads
  projects and posts with `select *`, which the migrations refuse, so the
  other order breaks those public pages until the deploy is done. In between,
  editing projects and adding or editing posts in the console fails.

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
