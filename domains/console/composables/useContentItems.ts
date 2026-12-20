import { blogPostService } from "@/domains/console/services/blogPost.service";
import { draftService } from "@/domains/console/services/draft.service";
import { mediaService } from "@/domains/console/services/media.service";
import { projectService } from "@/domains/console/services/project.service";
import { experienceService } from "@/domains/console/services/workExperience.service";
import {
  toBlogPostItem,
  toExperienceItem,
  toProjectItem,
} from "@/domains/console/utils/contentItems";
import type { BlogPost } from "@/types/BlogPost";
import type { ContentItem } from "@/types/Content";
import type { Project } from "@/types/Project";
import type { WorkExperience } from "@/types/WorkExperience";

/** Covers and logos, also the ones only a draft refers to */
async function addImages(items: ContentItem[]): Promise<ContentItem[]> {
  const ids = items
    .map((item) => item.mediaId)
    .filter((id): id is string => !!id);
  const files = await mediaService.getByIds([...new Set(ids)]);
  const addresses = new Map(
    files.map((file) => [file.id, mediaService.getPublicUrl(file)]),
  );
  return items.map((item) =>
    item.mediaId ? { ...item, image: addresses.get(item.mediaId) ?? "" } : item,
  );
}

/** Every item, per type in the order of the site */
async function fetchItems() {
  const [posts, projects, experiences, ...drafts] = await Promise.all([
    blogPostService.getAllPosts(),
    projectService.getAllProjects(),
    experienceService.getAllExperiences(),
    draftService.getDrafts<Partial<BlogPost>>("blog_post"),
    draftService.getDrafts<Partial<Project>>("project"),
    draftService.getDrafts<Partial<WorkExperience>>("work_experience"),
  ]);
  const [postDrafts, projectDrafts, experienceDrafts] = drafts;
  return addImages([
    ...posts.map((row) => toBlogPostItem(row, postDrafts.get(row.id))),
    ...projects.map((row) => toProjectItem(row, projectDrafts.get(row.id))),
    ...experiences.map((row) =>
      toExperienceItem(row, experienceDrafts.get(row.id)),
    ),
  ]);
}

/**
 * Posts, projects and work experience for the lists, the home screen and the
 * search. Shared and kept between pages: a page shows what is known at once
 * and refreshes it.
 */
export function useContentItems() {
  const items = useState<ContentItem[]>("console-items", () => []);
  const isLoaded = useState("console-items-loaded", () => false);
  const loadError = ref<string | null>(null);

  async function load() {
    loadError.value = null;
    try {
      items.value = await fetchItems();
      isLoaded.value = true;
    } catch (err) {
      console.error("Error loading the content:", err);
      loadError.value = "Couldn't load your content. Check your connection.";
    }
  }

  return { items, isLoaded, loadError, load };
}
