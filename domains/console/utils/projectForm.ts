import type { ProjectInput } from "@/domains/console/services/project.service";
import type { ProjectBrief } from "@/types/Ai";
import type { GalleryEntry } from "@/types/Content";
import type { Project } from "@/types/Project";

/** What the project form edits: text fields are "" when empty */
export interface ProjectFormValues {
  title: string;
  description: string;
  technologies: string[];
  link: string;
  repo_url: string;
  start_date: string;
  end_date: string;
  link_state: ProjectLinkState;
  is_featured: boolean;
  media_id: string | null;
  image_url: string | null;
  slug: string;
  has_detail_page: boolean;
  role: string;
  outcome: string;
  content: string;
  gallery: GalleryEntry[];
  ai_brief: ProjectBrief;
}

/**
 * What the project's button does on the site. One choice for the columns
 * `is_available` and `is_coming_soon`, which could contradict each other.
 */
export type ProjectLinkState = "visible" | "coming_soon" | "hidden";

/** As the site shows it: a link that works wins over "Coming soon" */
function toLinkState(
  project?: Pick<
    Partial<Project>,
    "is_available" | "is_coming_soon" | "link"
  > | null,
): ProjectLinkState {
  const isAvailable = project?.is_available ?? true;
  const isComingSoon = project?.is_coming_soon ?? false;
  if (isAvailable && (project?.link || !isComingSoon)) return "visible";
  return isComingSoon ? "coming_soon" : "hidden";
}

/** Trimmed text, or null when empty (also for a cleared field's null) */
const textOrNull = (value?: string | null) => value?.trim() || null;

/** Gallery rows or a draft's entries, in order */
const toGallery = (items: unknown): GalleryEntry[] =>
  (Array.isArray(items) ? items : []).map((item) => ({
    media_id: item.media_id,
    caption: item.caption ?? "",
  }));

/** Form values for a project, or for a new one */
export function toProjectForm(
  project?: (Partial<Omit<Project, "gallery">> & { gallery?: unknown }) | null,
): ProjectFormValues {
  return {
    title: project?.title ?? "",
    description: project?.description ?? "",
    technologies: project?.technologies ?? [],
    link: project?.link ?? "",
    repo_url: project?.repo_url ?? "",
    start_date: project?.start_date ?? "",
    end_date: project?.end_date ?? "",
    link_state: toLinkState(project),
    is_featured: project?.is_featured ?? false,
    media_id: project?.media_id ?? null,
    image_url: project?.image_url ?? null,
    slug: project?.slug ?? "",
    has_detail_page: project?.has_detail_page ?? false,
    role: project?.role ?? "",
    outcome: project?.outcome ?? "",
    content: project?.content ?? "",
    gallery: toGallery(project?.gallery),
    ai_brief: project?.ai_brief ?? {},
  };
}

/**
 * The columns a draft holds and publishing writes, plus the gallery. Every
 * optional field is there, as null when empty.
 */
export function toProjectInput(value: ProjectFormValues): ProjectInput {
  const hasBrief = Object.values(value.ai_brief).some(
    (answer) => answer?.trim(),
  );
  return {
    title: (value.title ?? "").trim(),
    description: (value.description ?? "").trim(),
    technologies: value.technologies ?? [],
    link: textOrNull(value.link),
    repo_url: textOrNull(value.repo_url),
    start_date: value.start_date || null,
    end_date: value.end_date || null,
    is_available: value.link_state === "visible",
    is_coming_soon: value.link_state === "coming_soon",
    is_featured: !!value.is_featured,
    media_id: value.media_id || null,
    image_url: textOrNull(value.image_url),
    slug: textOrNull(value.slug),
    has_detail_page: !!value.has_detail_page,
    role: textOrNull(value.role),
    outcome: textOrNull(value.outcome),
    content: value.content || null,
    gallery: value.gallery.map((item) => ({
      media_id: item.media_id,
      caption: textOrNull(item.caption),
    })),
    ai_brief: hasBrief ? value.ai_brief : null,
  };
}
