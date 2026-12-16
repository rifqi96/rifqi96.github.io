import { UserRole } from "@/types/User";
import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/console/blog",
    name: "console-blog",
    component: () => import("~/pages/console/blog/index.vue"),
    meta: {
      title: "Blog Management",
      layout: "console",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
  {
    path: "/console/blog/new",
    name: "console-blog-new",
    component: () => import("~/pages/console/blog/new.vue"),
    meta: {
      title: "New Blog Post",
      layout: "console",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
  {
    path: "/console/blog/:id",
    name: "console-blog-edit",
    component: () => import("~/pages/console/blog/[id].vue"),
    meta: {
      title: "Edit Blog Post",
      layout: "console",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
];

export default routes;
