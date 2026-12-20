/**
 * Seed a LOCAL Supabase stack with test users and sample content, so every
 * part of the site (public pages, console, margin calculator) can be used
 * without touching production.
 *
 * Usage (Node 24 runs TypeScript directly):
 *   npx supabase start
 *   SUPABASE_URL=http://127.0.0.1:54321 \
 *   SUPABASE_SERVICE_ROLE_KEY=<service_role key from `npx supabase status`> \
 *   node scripts/seed-local.ts
 *
 * Test accounts (password for all: see LOCAL_TEST_PASSWORD below):
 *   owner@rifqi.test    superadmin + whitelisted: console and margin calculator
 *   member@rifqi.test   whitelisted user: margin calculator, no console
 *   visitor@rifqi.test  signed in but not whitelisted: "not authorized"
 *
 * The script refuses to run against anything but a local Supabase URL and is
 * safe to run again (it upserts).
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/** Local-only test password. Never use it for a real account. */
const LOCAL_TEST_PASSWORD = "local-test-only-2026";

const TEST_USERS = [
  { email: "owner@rifqi.test", role: "superadmin", whitelisted: true },
  { email: "member@rifqi.test", role: "whitelisted_user", whitelisted: true },
  { email: "visitor@rifqi.test", role: "whitelisted_user", whitelisted: false },
] as const;

const supabaseUrl = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const { hostname } = new URL(supabaseUrl);
if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(hostname)) {
  console.error(
    `Refusing to seed ${supabaseUrl}: this script only runs against a local Supabase.`,
  );
  process.exit(1);
}
if (!serviceRoleKey) {
  console.error(
    "Set SUPABASE_SERVICE_ROLE_KEY (shown by `npx supabase status`).",
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const fail = (step: string, error: unknown): never => {
  console.error(`Seeding failed at "${step}":`, error);
  process.exit(1);
};

/** Create the user if needed and return its id. */
async function ensureUser(email: string): Promise<string> {
  const { data: list, error: listError } = await supabase.auth.admin.listUsers({
    perPage: 1000,
  });
  if (listError) fail("list users", listError);

  const existing = list?.users.find((user) => user.email === email);
  if (existing) {
    await supabase.auth.admin.updateUserById(existing.id, {
      password: LOCAL_TEST_PASSWORD,
    });
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: LOCAL_TEST_PASSWORD,
    email_confirm: true,
  });
  if (error || !data.user) return fail(`create user ${email}`, error);
  return data.user.id;
}

/** A simple generated cover image, so the seed needs no network. */
function coverSvg(title: string, hue: number): string {
  const escaped = title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750" viewBox="0 0 1200 750">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${hue},45%,22%)"/><stop offset="1" stop-color="hsl(${
      hue + 40
    },55%,10%)"/>
  </linearGradient></defs>
  <rect width="1200" height="750" fill="url(#g)"/>
  <g stroke="rgba(255,255,255,0.08)">${Array.from(
    { length: 16 },
    (_, i) => `<line x1="${i * 75}" y1="0" x2="${i * 75}" y2="750"/>`,
  ).join("")}</g>
  <text x="72" y="660" font-family="monospace" font-size="56" fill="rgba(255,255,255,0.85)">${escaped}</text>
</svg>`;
}

/** Upload a file to the public "media" bucket and register it in `media`. */
async function ensureMedia(
  path: string,
  body: Buffer | string,
  mimeType: string,
  createdBy: string,
): Promise<string> {
  const buffer = typeof body === "string" ? Buffer.from(body) : body;
  const { error: uploadError } = await supabase.storage
    .from("media")
    .upload(path, buffer, { contentType: mimeType, upsert: true });
  if (uploadError) fail(`upload ${path}`, uploadError);

  const { data, error } = await supabase
    .from("media")
    .upsert(
      {
        bucket_name: "media",
        storage_path: path,
        file_name: path.split("/").pop(),
        mime_type: mimeType,
        size_bytes: buffer.byteLength,
        created_by: createdBy,
      },
      { onConflict: "bucket_name,storage_path" },
    )
    .select("id")
    .single();
  if (error || !data) return fail(`media row ${path}`, error);
  return data.id as string;
}

async function main() {
  // Users, roles and whitelist
  const ids: Record<string, string> = {};
  for (const user of TEST_USERS) {
    ids[user.email] = await ensureUser(user.email);

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: ids[user.email], email: user.email, role: user.role });
    if (profileError) fail(`profile ${user.email}`, profileError);

    if (user.whitelisted) {
      const { error } = await supabase
        .from("whitelist")
        .upsert({ email: user.email }, { onConflict: "email" });
      if (error) fail(`whitelist ${user.email}`, error);
    } else {
      await supabase.from("whitelist").delete().eq("email", user.email);
    }
  }
  const ownerId = ids["owner@rifqi.test"];

  // Options used by the margin calculator (dummy values)
  const { error: optionsError } = await supabase.from("options").upsert(
    [
      {
        key: "MC_ALEEERT_DEFAULT_SLOT",
        value: "local-test-slot",
        description: "Local test value",
        access_level: "whitelisted",
      },
      {
        key: "MC_ALEEERT_DEFAULT_API_SECRET",
        value: "local-test-secret",
        description: "Local test value",
        access_level: "whitelisted",
      },
    ],
    { onConflict: "key" },
  );
  if (optionsError) fail("options", optionsError);

  // Projects (cleared and recreated so the seed stays idempotent)
  await supabase.from("projects").delete().ilike("title", "[Seed]%");
  const projects: Array<
    { title: string; gallery?: string[] } & Record<string, unknown>
  > = [
    {
      title: "[Seed] Data Dashboard",
      description: "Real-time dashboard with charts and alerts.",
      technologies: ["Vue 3", "TypeScript", "D3.js", "Supabase"],
      link: "https://example.com",
      repo_url: "https://github.com/example/dashboard",
      is_featured: true,
      // Detail page with a write-up and a gallery
      slug: "seed-data-dashboard",
      has_detail_page: true,
      role: "Lead engineer · team of 3",
      outcome: "Cut the time to spot a failing pipeline from hours to minutes.",
      start_date: "2023-02-01",
      end_date: "2024-06-30",
      content: [
        "<p>Operations needed one place to see every data pipeline, instead of checking five tools each morning.</p>",
        "<h2>What I built</h2>",
        "<ul><li>Live charts of throughput and errors, streamed from <strong>Supabase</strong> realtime.</li><li>Alert rules with quiet hours, sent to Slack.</li><li>A <code>D3.js</code> timeline of incidents.</li></ul>",
        "<h2>Results</h2>",
        '<p>The team stopped the morning check-in and caught two outages before customers noticed. <a href="https://example.com">See the demo</a>.</p>',
        "<blockquote><p>Seed content for local testing.</p></blockquote>",
      ].join(""),
      gallery: ["Overview screen", "Alert rules", ""],
      ai_brief: { summary: "Private notes: must not reach visitors." },
    },
    {
      title: "[Seed] Story Platform",
      description:
        "Platform for publishing data-driven stories, with a block editor and a headless CMS behind it.",
      technologies: ["Nuxt 3", "Laravel", "AWS", "Docker"],
      link: "/margin-calculator",
      is_featured: true,
    },
    {
      title: "[Seed] AI Assistant",
      description: "Scores documents against a rubric using an LLM.",
      technologies: ["Python", "FastAPI", "OpenRouter API"],
      repo_url: "https://github.com/example/assistant",
      is_featured: true,
    },
    {
      title: "[Seed] Coming Soon Tool",
      description: "Not released yet.",
      technologies: ["Vue.js", "Python"],
      is_available: false,
      is_coming_soon: true,
      is_featured: false,
    },
    {
      title: "[Seed] Draft Project",
      description: "Unpublished: must not appear on the public site.",
      technologies: ["Laravel"],
      is_published: false,
    },
  ];
  for (const [index, project] of projects.entries()) {
    const mediaId = await ensureMedia(
      `seed/project-${index + 1}.svg`,
      coverSvg(project.title.replace("[Seed] ", ""), 160 + index * 40),
      "image/svg+xml",
      ownerId,
    );
    const { gallery, ...fields } = project;
    const { data: inserted, error } = await supabase
      .from("projects")
      .insert({
        is_published: true,
        is_available: true,
        is_coming_soon: false,
        ...fields,
        media_id: mediaId,
        order: index,
      })
      .select("id")
      .single();
    if (error || !inserted) fail(`project ${project.title}`, error);

    for (const [position, caption] of (gallery ?? []).entries()) {
      const galleryMediaId = await ensureMedia(
        `seed/project-${index + 1}-gallery-${position + 1}.svg`,
        coverSvg(caption || `Screen ${position + 1}`, 200 + position * 50),
        "image/svg+xml",
        ownerId,
      );
      const { error: galleryError } = await supabase
        .from("project_media")
        .insert({
          project_id: inserted!.id,
          media_id: galleryMediaId,
          caption: caption || null,
          order: position,
        });
      if (galleryError) fail(`gallery of ${project.title}`, galleryError);
    }
  }

  // Work experience
  await supabase.from("work_experiences").delete().ilike("company", "[Seed]%");
  const logoId = await ensureMedia(
    "seed/company-logo.webp",
    readFileSync(new URL("../public/profile-thumb.webp", import.meta.url)),
    "image/webp",
    ownerId,
  );
  const experiences = [
    {
      company: "[Seed] Company A",
      position: "Lead Software Engineer",
      location: "Singapore",
      description: "Leads the platform team.\nOwns the frontend architecture.",
      start_date: "2022-03-01",
      end_date: null,
      current: true,
      technologies: ["Vue 3", "Nuxt 3", "Laravel"],
      company_url: "https://example.com",
      company_logo_media_id: logoId,
    },
    {
      company: "[Seed] Company B",
      position: "Senior Full-Stack Engineer",
      location: "Jakarta",
      description: "Built the data platform and the CMS.",
      start_date: "2019-01-01",
      end_date: "2022-02-01",
      current: false,
      technologies: ["Laravel", "AWS"],
    },
    {
      company: "[Seed] Company C",
      position: "Software Engineer",
      location: "Remote",
      description: "Web applications for logistics clients.",
      start_date: "2016-06-01",
      end_date: "2018-12-01",
      current: false,
      technologies: ["PHP", "CodeIgniter"],
    },
  ];
  const { error: experienceError } = await supabase
    .from("work_experiences")
    .insert(experiences.map((entry) => ({ ...entry, is_published: true })));
  if (experienceError) fail("work experiences", experienceError);

  // Blog posts in each state (cleared and recreated)
  await supabase.from("blog_posts").delete().ilike("title", "[Seed]%");
  const day = 24 * 60 * 60 * 1000;
  const daysFromNow = (days: number) =>
    new Date(Date.now() + days * day).toISOString();
  const posts: Array<{ title: string } & Record<string, unknown>> = [
    {
      title: "[Seed] Row level security, tested as a visitor",
      slug: "seed-row-level-security",
      description:
        "Policies look right until you read the table as someone else. A short routine that catches the mistakes.",
      tags: ["supabase", "postgres"],
      is_published: true,
      published_at: daysFromNow(-3),
      ai_brief: { topic: "Private notes: must not reach visitors." },
      content: [
        "<p>A policy that reads well can still return too much. The quickest check is to <strong>query as the visitor</strong>.</p>",
        "<h2>Read the table as anon</h2>",
        "<p>Switch the role for one transaction:</p>",
        "<pre><code>begin;\nset local role anon;\nselect id, title from blog_posts;\nrollback;</code></pre>",
        "<h2>What to look for</h2>",
        "<ul><li>Drafts and scheduled posts.</li><li>Columns with <code>private</code> notes.</li></ul>",
        '<blockquote><p>Seed content for local testing. <a href="https://example.com">Example link</a>.</p></blockquote>',
      ].join(""),
    },
    {
      title: "[Seed] Hello, world",
      slug: "seed-hello-world",
      description: "A sample post without a cover image.",
      tags: ["testing"],
      is_published: true,
      published_at: daysFromNow(-30),
      content:
        "<h2>Sample post</h2><p>This post exists only in the local database.</p><ul><li>One</li><li>Two</li></ul>",
    },
    {
      title: "[Seed] Scheduled post",
      slug: "seed-scheduled",
      description: "Dated in the future: must not appear on the public site.",
      tags: ["testing", "scheduled"],
      is_published: true,
      published_at: daysFromNow(30),
      content: "<p>Not live yet.</p>",
    },
    {
      title: "[Seed] Draft post",
      slug: "seed-draft",
      description: "Unpublished: must not appear on the public site.",
      tags: ["draft"],
      is_published: false,
      content: "<p>Work in progress.</p>",
      ai_brief: { topic: "Private notes: must not reach visitors." },
    },
  ];
  const coverId = await ensureMedia(
    "seed/post-1.svg",
    coverSvg("Row level security", 200),
    "image/svg+xml",
    ownerId,
  );
  for (const [index, post] of posts.entries()) {
    const { error: postError } = await supabase.from("blog_posts").insert({
      ...post,
      media_id: index === 0 ? coverId : null,
      author_id: ownerId,
      order: index + 1,
    });
    if (postError) fail(`post ${post.title}`, postError);
  }

  console.log("Local seed complete. Test accounts:");
  for (const user of TEST_USERS) {
    console.log(
      `  ${user.email.padEnd(20)} ${user.role}${
        user.whitelisted ? " + whitelisted" : ""
      }`,
    );
  }
  console.log("Password: see LOCAL_TEST_PASSWORD in scripts/seed-local.ts");
}

main().catch((error) => fail("unexpected", error));
