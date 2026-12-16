import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/_main",
    name: "projects",
    component: () => import("~/pages/_main/projects/index.vue"),
    meta: {
      title: "Projects",
      middleware: [],
      layout: "default",
    },
  },
  {
    path: "/_main/projects/:slug",
    name: "project-detail",
    component: () => import("~/pages/_main/projects/[slug].vue"),
    meta: {
      title: "Project",
      middleware: [],
      layout: "default",
    },
  },
];

export default routes;
