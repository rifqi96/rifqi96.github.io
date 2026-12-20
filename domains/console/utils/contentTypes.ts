import type { RouteLocationRaw } from "vue-router";
import type { ContentType } from "@/types/Content";

interface ContentTypeInfo {
  /** "Post" */
  name: string;
  /** "post" */
  noun: string;
  /** "Posts" */
  plural: string;
  icon: string;
  /** Route names; "new" and the editor go with the list */
  route: string;
}

/** How the console calls each type, and where it edits it */
export const CONTENT_TYPES: Record<ContentType, ContentTypeInfo> = {
  blog_post: {
    name: "Post",
    noun: "post",
    plural: "Posts",
    icon: "mdi-post-outline",
    route: "console-blog",
  },
  project: {
    name: "Project",
    noun: "project",
    plural: "Projects",
    icon: "mdi-folder-multiple",
    route: "console-projects",
  },
  work_experience: {
    name: "Experience",
    noun: "experience",
    plural: "Experience",
    icon: "mdi-account-tie",
    route: "console-experience",
  },
};

export const getListRoute = (type: ContentType): RouteLocationRaw => ({
  name: CONTENT_TYPES[type].route,
});

export const getNewRoute = (type: ContentType): RouteLocationRaw => ({
  name: `${CONTENT_TYPES[type].route}-new`,
});

/** The editor of an item, at a field if one is given */
export const getEditRoute = (
  item: { type: ContentType; id: string },
  field?: string,
): RouteLocationRaw => ({
  name: `${CONTENT_TYPES[item.type].route}-edit`,
  params: { id: item.id },
  ...(field && { query: { field } }),
});
