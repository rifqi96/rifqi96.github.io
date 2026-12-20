/** One line of "Before you publish" */
export interface PublishCheck {
  label: string;
  /** Says it when the label alone doesn't: "No cover image" */
  missing?: string;
  ok: boolean;
  /** Has to be fixed first; the others are only advice */
  required?: boolean;
  /** Id of the field to go to */
  field?: string;
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const filled = (value?: string | null) => !!value?.trim();

const tags = (html: string, name: string) =>
  html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];

const attribute = (tag: string, name: string) =>
  new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag)?.[1] ?? "";

/** Images in the text without a description */
export const countUndescribedImages = (html: string) =>
  tags(html, "img").filter((tag) => !filled(attribute(tag, "alt"))).length;

/** Links that lead nowhere: empty, or only a scheme */
export const countBrokenLinks = (html: string) =>
  tags(html, "a").filter((tag) =>
    /^\s*(#|https?:\/*)?\s*$/i.test(attribute(tag, "href")),
  ).length;

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** What is easy to forget in a long text, including gaps the AI left */
function getTextChecks(text: string): PublishCheck[] {
  const images = tags(text, "img").length;
  const undescribed = countUndescribedImages(text);
  const links = tags(text, "a").length;
  const broken = countBrokenLinks(text);
  const todos = text.match(/\[TODO\b/gi)?.length ?? 0;
  return [
    ...(images
      ? [
          {
            label: undescribed
              ? `${plural(
                  undescribed,
                  "image has",
                  "images have",
                )} no description`
              : "Images have a description",
            ok: !undescribed,
            field: "content",
          },
        ]
      : []),
    ...(links
      ? [
          {
            label: broken
              ? `${plural(broken, "link leads", "links lead")} nowhere`
              : "Links have an address",
            ok: !broken,
            field: "content",
          },
        ]
      : []),
    ...(todos
      ? [
          {
            label: `${plural(todos, "gap is", "gaps are")} still marked [TODO]`,
            ok: false,
            field: "content",
          },
        ]
      : []),
  ];
}

const slugCheck = (slug?: string | null): PublishCheck => ({
  label: !filled(slug)
    ? "Page address"
    : SLUG_PATTERN.test(slug ?? "")
      ? "Page address"
      : "Page address: lowercase letters, numbers and single dashes",
  ok: SLUG_PATTERN.test(slug ?? ""),
  required: true,
  field: "slug",
});

export function checkBlogPost(post: {
  title: string;
  slug: string;
  description: string;
  content: string;
  media_id?: string | null;
  image_url?: string | null;
}): PublishCheck[] {
  return [
    { label: "Title", ok: filled(post.title), required: true, field: "title" },
    {
      label: "Description",
      ok: filled(post.description),
      required: true,
      field: "description",
    },
    {
      label: "Text",
      ok: filled(post.content),
      required: true,
      field: "content",
    },
    slugCheck(post.slug),
    {
      label: "Cover image",
      missing: "No cover image",
      ok: !!post.media_id || filled(post.image_url),
      field: "cover",
    },
    ...getTextChecks(post.content),
  ];
}

export function checkProject(project: {
  title: string;
  description: string;
  slug?: string | null;
  has_detail_page?: boolean;
  outcome?: string | null;
  content?: string | null;
  technologies?: string[];
  media_id?: string | null;
  image_url?: string | null;
}): PublishCheck[] {
  return [
    {
      label: "Title",
      ok: filled(project.title),
      required: true,
      field: "title",
    },
    {
      label: "Short description",
      ok: filled(project.description),
      required: true,
      field: "description",
    },
    {
      label: "Cover image",
      missing: "No cover image",
      ok: !!project.media_id || filled(project.image_url),
      field: "cover",
    },
    {
      label: "Technologies",
      missing: "No technologies",
      ok: !!project.technologies?.length,
      field: "technologies",
    },
    ...(project.has_detail_page
      ? [
          slugCheck(project.slug),
          {
            label: "Outcome",
            missing: "No outcome",
            ok: filled(project.outcome),
            field: "outcome",
          },
          {
            label: "Write-up",
            missing: "No write-up",
            ok: filled(project.content),
            field: "content",
          },
          ...getTextChecks(project.content ?? ""),
        ]
      : []),
  ];
}

export function checkExperience(experience: {
  company: string;
  position: string;
  location: string;
  description: string;
  start_date?: string | null;
  end_date?: string | null;
  current: boolean;
}): PublishCheck[] {
  const text = (
    label: string,
    field: "company" | "position" | "location" | "description",
  ): PublishCheck => ({
    label,
    ok: filled(experience[field]),
    required: true,
    field,
  });
  const { start_date: start, end_date: end, current } = experience;
  const isOrdered = current || !end || !start || end > start;
  return [
    text("Position", "position"),
    text("Company", "company"),
    text("Location", "location"),
    text("Description", "description"),
    {
      label: "Start date",
      ok: filled(start),
      required: true,
      field: "start_date",
    },
    {
      label: isOrdered
        ? "End date, or “I work here now”"
        : "End date: has to be after the start date",
      ok: current || (filled(end) && isOrdered),
      required: true,
      field: "end_date",
    },
  ];
}
