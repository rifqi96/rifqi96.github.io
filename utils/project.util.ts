import type { Project } from "@/types/Project";

export type ProjectStatus = "draft" | "coming_soon" | "live";

/**
 * What visitors see of a project. `is_available` isn't part of it: that only
 * tells whether the project's own link works.
 */
export function getProjectStatus(
  project: Pick<Project, "is_published" | "is_coming_soon">,
): ProjectStatus {
  if (!project.is_published) return "draft";
  return project.is_coming_soon ? "coming_soon" : "live";
}
