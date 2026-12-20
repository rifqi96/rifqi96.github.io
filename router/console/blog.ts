import { UserRole } from "@/types/User";
import type { RouteRecordRaw } from "vue-router";

// The same page for "new" and an existing item, and kept when a new one gets
// its address with the first save: the cursor stays where it is.
const EDITOR_KEY = "console-blog-editor";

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
    component: () => import("~/pages/console/blog/[id].vue"),
    meta: {
      key: EDITOR_KEY,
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
      key: EDITOR_KEY,
      title: "Edit Blog Post",
      layout: "console",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
];

export default routes;
