import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/_main",
    name: "blog",
    component: () => import("~/pages/_main/blog/index.vue"),
    meta: {
      title: "Blog",
      middleware: [],
      layout: "default",
    },
  },
  {
    path: "/_main/blog/:slug",
    name: "blog-post",
    component: () => import("~/pages/_main/blog/[slug].vue"),
    meta: {
      title: "Blog Post",
      middleware: [],
      layout: "default",
    },
  },
];

export default routes;
