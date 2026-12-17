import type { ProjectInput } from "@/domains/console/services/project.service";
import type { ProjectBrief } from "@/types/Ai";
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
  is_available: boolean;
  is_featured: boolean;
  is_coming_soon: boolean;
  is_published: boolean;
  media_id: string | null;
  image_url: string | null;
  slug: string;
  has_detail_page: boolean;
  role: string;
  outcome: string;
  content: string;
  ai_brief: ProjectBrief;
}

/** Trimmed text, or null when empty (also for a cleared field's null) */
const textOrNull = (value?: string | null) => value?.trim() || null;

/** Form values for a project, or for a new one */
export function toProjectForm(project?: Project | null): ProjectFormValues {
  return {
    title: project?.title ?? "",
    description: project?.description ?? "",
    technologies: project?.technologies ?? [],
    link: project?.link ?? "",
    repo_url: project?.repo_url ?? "",
    start_date: project?.start_date ?? "",
    end_date: project?.end_date ?? "",
    is_available: project?.is_available ?? true,
    is_featured: project?.is_featured ?? false,
    is_coming_soon: project?.is_coming_soon ?? false,
    is_published: project?.is_published ?? false,
    media_id: project?.media_id ?? null,
    image_url: project?.image_url ?? null,
    slug: project?.slug ?? "",
    has_detail_page: project?.has_detail_page ?? false,
    role: project?.role ?? "",
    outcome: project?.outcome ?? "",
    content: project?.content ?? "",
    ai_brief: project?.ai_brief ?? {},
  };
}

/**
 * The row to save. Every optional field is sent, as null when empty: an
 * update leaves out a missing (undefined) key, so the old value would stay.
 */
export function toProjectInput(
  value: ProjectFormValues,
  slug: string | null,
): ProjectInput {
  const hasBrief = Object.values(value.ai_brief).some(
    (answer) => answer?.trim(),
  );
  return {
    title: value.title.trim(),
    description: value.description,
    technologies: value.technologies,
    link: textOrNull(value.link),
    repo_url: textOrNull(value.repo_url),
    start_date: value.start_date || null,
    end_date: value.end_date || null,
    is_available: value.is_available,
    is_featured: value.is_featured,
    is_coming_soon: value.is_coming_soon,
    is_published: value.is_published,
    media_id: value.media_id || null,
    image_url: textOrNull(value.image_url),
    slug,
    has_detail_page: value.has_detail_page,
    role: textOrNull(value.role),
    outcome: textOrNull(value.outcome),
    content: value.content || null,
    ai_brief: hasBrief ? value.ai_brief : null,
  };
}
