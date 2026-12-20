import {
  checkBlogPost,
  checkExperience,
  checkProject,
} from "@/domains/console/utils/publishChecks";
import type { BlogPost } from "@/types/BlogPost";
import type {
  ContentDraft,
  ContentItem,
  ContentRow,
  ContentStatus,
} from "@/types/Content";
import type { Project } from "@/types/Project";
import type { WorkExperience } from "@/types/WorkExperience";
import { getBlogPostStatus } from "@/utils/blogPost.util";
import { getProjectStatus } from "@/utils/project.util";

type Draft<Row> = ContentDraft<Partial<Row>> | undefined;

/** Shown for an item without a name */
const UNTITLED = "Untitled";

const latest = (first: string, second?: string) =>
  second && new Date(second) > new Date(first) ? second : first;

/** "Mar 2022", from a date without a time */
const formatMonth = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(value))
    : "";

/**
 * Lists show what is on the site, and say when a draft differs. Something
 * that isn't on the site yet only exists as a draft, so that is shown.
 * `latest` is the text as it would be published now.
 */
function mergeDraft<Row extends ContentRow>(row: Row, draft: Draft<Row>) {
  const merged: Row = { ...row, ...draft?.data };
  return {
    shown: row.is_published ? row : merged,
    latest: merged,
    common: {
      id: row.id,
      hasChanges: !!draft,
      editedAt: latest(row.updated_at, draft?.updated_at),
    },
  };
}

/** Text to search in; a renamed item is found by both names */
const toKeywords = (...values: unknown[]) =>
  [...new Set(values.flat().filter(Boolean))].join(" ").toLowerCase();

const openProblems = (checks: ContentItem["problems"]) =>
  checks.filter((check) => !check.ok);

export function toBlogPostItem(
  row: BlogPost,
  draft?: Draft<BlogPost>,
  now?: Date,
): ContentItem {
  const { shown, latest: text, common } = mergeDraft(row, draft);
  const status = getBlogPostStatus(row, now);
  return {
    ...common,
    type: "blog_post",
    title: shown.title || UNTITLED,
    detail: (shown.tags ?? []).join(", "),
    status,
    mediaId: shown.media_id ?? null,
    image: shown.image_url ?? "",
    path: status === "live" ? `/blog/${row.slug}` : null,
    publishAt: row.is_published ? row.published_at ?? null : null,
    isFeatured: false,
    problems: openProblems(checkBlogPost(text)),
    keywords: toKeywords(shown.title, text.title, shown.tags, row.slug),
  };
}

export function toProjectItem(
  row: Project,
  draft?: Draft<Project>,
): ContentItem {
  const { shown, latest: text, common } = mergeDraft(row, draft);
  return {
    ...common,
    type: "project",
    title: shown.title || UNTITLED,
    detail: (shown.technologies ?? []).join(", "),
    status: getProjectStatus(row),
    mediaId: shown.media_id ?? null,
    image: shown.image_url ?? "",
    path:
      row.is_published && row.has_detail_page && row.slug
        ? `/projects/${row.slug}`
        : null,
    publishAt: null,
    isFeatured: row.is_featured,
    problems: openProblems(checkProject(text)),
    keywords: toKeywords(shown.title, text.title, shown.technologies),
  };
}

export function toExperienceItem(
  row: WorkExperience,
  draft?: Draft<WorkExperience>,
): ContentItem {
  const { shown, latest: text, common } = mergeDraft(row, draft);
  const end = shown.current ? "now" : formatMonth(shown.end_date);
  const period = [formatMonth(shown.start_date), end].filter(Boolean);
  return {
    ...common,
    type: "work_experience",
    title: shown.company || UNTITLED,
    detail: [shown.position, period.join(" – ")].filter(Boolean).join(", "),
    status: row.is_published ? "live" : "draft",
    mediaId: shown.company_logo_media_id ?? null,
    image: shown.company_logo_url ?? "",
    path: null,
    publishAt: null,
    isFeatured: false,
    problems: openProblems(checkExperience(text)),
    keywords: toKeywords(
      shown.company,
      text.company,
      shown.position,
      shown.technologies,
    ),
  };
}

// Filters

/** A status, or "live with unpublished changes" */
export type ContentFilter = ContentStatus | "changes" | "all";

export const CONTENT_FILTERS: { value: ContentFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "changes", label: "Unpublished changes" },
  { value: "scheduled", label: "Scheduled" },
  { value: "coming_soon", label: "Coming soon" },
  { value: "draft", label: "Draft" },
];

function matchesFilter(item: ContentItem, filter: ContentFilter) {
  if (filter === "all") return true;
  if (filter === "changes") return item.hasChanges && item.status !== "draft";
  return item.status === filter;
}

/** Every word of the search, in any order */
export function matchesQuery(text: string, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((word) => text.toLowerCase().includes(word));
}

export const filterItems = (
  items: ContentItem[],
  query: string,
  filter: ContentFilter,
) =>
  items.filter(
    (item) => matchesFilter(item, filter) && matchesQuery(item.keywords, query),
  );

/** The filters that would show something, and the active one */
export const getFilters = (items: ContentItem[], active: ContentFilter) =>
  CONTENT_FILTERS.filter(
    ({ value }) =>
      value === active || items.some((item) => matchesFilter(item, value)),
  );
