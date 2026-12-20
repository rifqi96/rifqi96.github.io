# Console CMS: UX review

Date: 2026-12-20. Reviewed in code and by using the console against a throwaway
local Supabase stack with the seed data, at 1440×900 and 375×812. The AI writer
was read in code and opened, but not run (no OpenRouter key locally).

Mockups: [Console CMS redesign](https://claude.ai/artifact/PVYrbLjiVD8T4P1eiS1f73) (private,
interactive). The source files are in [`docs/design/console-cms/`](../design/console-cms/):

| File | Screen |
| --- | --- |
| [`Main.dc.html`](../design/console-cms/Main.dc.html) | Post editor |
| [`Content.dc.html`](../design/console-cms/Content.dc.html) | Content list |
| [`Home.dc.html`](../design/console-cms/Home.dc.html) | Home |
| [`LiveEdit.dc.html`](../design/console-cms/LiveEdit.dc.html) | Editing on the live page |
| [`Phone.dc.html`](../design/console-cms/Phone.dc.html) | Post editor on a phone |
| [`canvas.json`](../design/console-cms/canvas.json) | Position, size and title of each screen |

Read these for layout, copy and styles. They load a `support.js` that only the
canvas provides, so use the link above to see them working. They are a snapshot
of 2026-12-20: copy them again if the canvas changes.

**Verdict:** the foundations are good (shared forms, one Tiptap editor, AI
writer, scheduling), but the console is a set of database forms. It should be a
writing surface. Fix the data-loss problems first, then rebuild around one
editor that works in the console and on the live page.

## 1. Can lose or misreport your work

| # | Problem | Evidence |
| --- | --- | --- |
| 1 | Unsaved edits vanish without a warning | Edited a title, clicked Projects, came back: the edit was gone. No leave guard, autosave or local copy exists |
| 2 | Removing a cover deletes it for good, at once | One click on × on a live post, no confirmation, nothing saved: the `media` row and the stored file were both gone. `CoverImageCard.vue` `clear()`; the experience logo does the same |
| 3 | Unpublished projects are shown as "Available" | The seed's "Draft Project" has `is_published = false` and a green chip. The list reads only `is_available` (`projects/index.vue`) |
| 4 | Every save on a live post or project is public at once | There is nowhere to keep a half-finished edit to something published |
| 5 | CSV import publishes everything, and can half-finish | Rows are inserted in parallel with `is_published: true`. If one fails the rest stay, so a retry duplicates them |
| 6 | A secret is shown in plain text | Settings lists `MC_ALEEERT_DEFAULT_API_SECRET` with its value |

## 2. Slows down writing and updating

| # | Problem | Evidence |
| --- | --- | --- |
| 7 | Save is far below the fold | Post: 1,761 px down on a 900 px screen. Project: 2,607 px. ⌘S does nothing |
| 8 | Writing starts below the paperwork | The post editor starts at 980 px, the project write-up at 1,697 px |
| 9 | The formatting toolbar scrolls away | It is `position: sticky`, but the card around it has `overflow: hidden`, which disables that |
| 10 | The editor doesn't look like the page | `.rr-prose` uses `--rr-*` colours that only exist in the public themes. In the console links look like plain text, and quotes and code blocks have no styling |
| 11 | No preview of a draft | "View post" appears only once live. Projects have no link to their page at all |
| 12 | Saving behaves three ways | Posts stay open; projects and experience return to the list; the gallery and logo save instantly inside a form that doesn't |
| 13 | The first save rebuilds the page | New post → edit is a route change, so the cursor and undo history are lost. The gallery is unavailable until a project is saved |
| 14 | Four project switches can contradict each other | Published, Featured, Link is live and Coming soon are independent |
| 15 | "Rewrite selection" is away from the selection | It sits in the card header, disabled until text is selected |
| 16 | Links use `window.prompt`, some deletes `window.confirm` | `ContentEditor.vue`, `ProjectGalleryManager.vue`, users page |
| 17 | Technologies have no suggestions | Blog tags do. Free typing creates variants ("Vue 3", "Vue.js"), and these feed the home page charts |

## 3. Finding your way around

| # | Problem | Evidence |
| --- | --- | --- |
| 18 | Dashboard is always highlighted | `route.path.startsWith("/")` is always true |
| 19 | Unusable on a phone | The sidebar is `permanent`: 256 px of 375 px, leaving 119 px for content |
| 20 | The dashboard only counts things | No drafts, recent items or anything to resume. Labels are cut off at 1440 px |
| 21 | Content lists have no search or filter | Users and Settings do |
| 22 | Reordering is a separate mode | For projects each move also replaces the list with a spinner |
| 23 | Experience shows raw data | Technologies print as `[ "Vue 3", "Nuxt 3" ]` |
| 24 | Titles describe the form, not the content | "Edit Post" in both the page and the browser tab |
| 25 | The loudest control is Logout | Full-width red, on every screen |

## 4. Accessibility

- Status chip text has low contrast: about 1.9:1 (Draft), 2.4:1 (Live) and
  3.0:1 (Scheduled), estimated on the tonal background. 4.5:1 is the minimum.
- Edit and delete buttons for projects and experience have no accessible name.
- The company link in the experience list is a clickable icon that a keyboard
  can't reach.
- Dragging is the only way to reorder posts and projects. The gallery already
  has up and down buttons.

## 5. Where to take it

**One editor, two places.** Title, description, cover and body are edited as
they appear on the site. Secondary fields move to a side panel. The same editor
opens in the console and on the live page.

**Autosave to a draft, publish on purpose.** Typing never risks work and never
changes the site. "Publish changes" makes the draft public.

**One status per item.** Draft, Scheduled, Live, Live with unpublished changes
and, for projects, Coming soon. Featured becomes a separate toggle in the list.

### Editing on the live page

Feasible with what exists:

- The session cookie is shared across subdomains, so `isSuperAdmin` already
  works on the public layout.
- Row level security allows a superadmin's writes from any of the hosts.
- The AI routes check a bearer token, not the host.
- The editor already produces the same HTML inside `.rr-prose`.

Rules to keep:

- Load the editor only after the superadmin check, so visitors never download
  Tiptap.
- Fetch drafts in the browser after sign-in. Never put them in the
  server-rendered page.
- Hiding the button is convenience. The database policies are the protection.
- Drafts have no public page, so they need a superadmin-only preview.

How it's put together:

- `EditablePage.vue` wraps the two public pages. It shows "Edit page" to a
  superadmin and downloads an editor from `domains/console/components/live/`
  on the first click. `nuxt.config.ts` keeps that folder out of the prefetch
  hints, so visitors' browsers don't fetch it ahead of time.
- `BlogPostArticle.vue` and `ProjectArticle.vue` have a slot for each part. The
  editors fill them with fields, so the layout is written once.
- `useBlogPostEditor`, `useProjectEditor` and `useEditorFrame` hold what the
  console and the live page share.

### Lists, home, search and media

- `ContentList.vue` is the list of all three types. `useContentItems` loads
  posts, projects and experience once, as one `ContentItem` shape, for the
  lists, the home screen and ⌘K.
- The rules behind "Needs attention" are in `contentAttention.ts`: scheduled
  items that aren't complete, mistakes visitors see, changes untouched for 7
  days and drafts untouched for 30.
- In a text, ⌘K makes a link when something is selected and opens the search
  when nothing is.
- The database decides whether an image is used (`get_media_usage`), also by a
  draft, an older version or the text of a post. Only unused images can be
  deleted.
- Images uploaded on the Media page or picked from it stay until they are
  deleted there. Other images go with the last item that uses them.

## 6. Order of work

1. **Stop the losses.** Leave guard and ⌘S, cover removal only on save, true
   project status, sticky save bar and toolbar, editor styling, active nav,
   phone sidebar, raw technologies, masked secret, unpublished CSV imports.
   No database change.
   Done on 2026-12-20. The findings above describe the console before it.
2. **Drafts and the new editor.** A superadmin-only drafts table, autosave,
   publish and discard, version history, side panel, slash menu, AI on the
   selection. Posts first, then projects and experience.
   Built on 2026-12-20, with the migration `20261221000000_content_drafts.sql`.
3. **Edit on the live page.** Projects and posts, using the same editor and
   drafts.
   Built on 2026-12-20, no database change. The page's links, address and
   visibility are still edited in the console.
4. **Lists and home.** One content list with search, filters, inline toggles
   and drag order, the resume screen, ⌘K and a media library.
   Built on 2026-12-20, with the migration `20261222000000_media_library.sql`.

Phase 3 depends on phase 2: without drafts, every edit on the live page would
be public as it is saved.
