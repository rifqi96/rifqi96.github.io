import {
  PublishError,
  type ContentAdapter,
} from "@/domains/console/adapters/contentAdapter";
import {
  projectService,
  type ProjectInput,
} from "@/domains/console/services/project.service";
import { asSwitch, asText } from "@/domains/console/utils/contentChanges";
import {
  toProjectForm,
  toProjectInput,
  type ProjectFormValues,
} from "@/domains/console/utils/projectForm";
import { checkProject } from "@/domains/console/utils/publishChecks";
import type { Media } from "@/types/Media";
import type { Project } from "@/types/Project";
import { getProjectStatus } from "@/utils/project.util";

export const projectAdapter: ContentAdapter<
  Project,
  ProjectInput,
  ProjectFormValues
> = {
  type: "project",
  async load(id) {
    const [project, gallery] = await Promise.all([
      projectService.getProject(id),
      projectService.getGallery(id),
    ]);
    const media = [project.media, ...gallery.map((item) => item.media)];
    return {
      row: { ...project, gallery },
      media: media.filter((item): item is Media => !!item),
    };
  },
  create: () => projectService.createProject(),
  toForm: toProjectForm,
  toData: toProjectInput,
  getStatus: getProjectStatus,
  check: checkProject,
  changeLabels: {
    title: { label: "Title", format: asText },
    description: { label: "Short description" },
    outcome: { label: "Outcome", format: asText },
    content: { label: "Write-up" },
    gallery: { label: "Gallery" },
    media_id: { label: "Cover image" },
    image_url: { label: "Cover image address" },
    technologies: { label: "Technologies", format: asText },
    role: { label: "My role", format: asText },
    start_date: { label: "Start date", format: asText },
    end_date: { label: "End date", format: asText },
    link: { label: "Project link", format: asText },
    repo_url: { label: "Repository", format: asText },
    is_available: { label: "Link on the site", format: asSwitch },
    is_coming_soon: { label: "“Coming soon” label", format: asSwitch },
    is_featured: { label: "Featured on the home page", format: asSwitch },
    has_detail_page: { label: "Own page", format: asSwitch },
    slug: { label: "Page address", format: asText },
    ai_brief: { label: "Notes for the AI writer (private)" },
  },
  keepOnRestore: ["ai_brief"],
  async prepare(data, id) {
    if (!data.slug || (await projectService.isSlugAvailable(data.slug, id))) {
      return data;
    }
    if (data.has_detail_page) {
      throw new PublishError("Another project already uses this page address.");
    }
    // Without its own page the address isn't shown: make it unique quietly
    const suffix = Date.now().toString(36).slice(-4);
    return { ...data, slug: `${data.slug}-${suffix}` };
  },
};
