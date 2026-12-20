import { UserRole } from "@/types/User";
import type { RouteRecordRaw } from "vue-router";

// The same page for "new" and an existing item, and kept when a new one gets
// its address with the first save: the cursor stays where it is.
const EDITOR_KEY = "console-projects-editor";

const routes: RouteRecordRaw[] = [
  {
    path: "/console/projects",
    name: "console-projects",
    component: () => import("~/pages/console/projects/index.vue"),
    meta: {
      layout: "console",
      title: "Projects",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
  {
    path: "/console/projects/new",
    name: "console-projects-new",
    component: () => import("~/pages/console/projects/[id].vue"),
    meta: {
      key: EDITOR_KEY,
      layout: "console",
      title: "New Project",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
  {
    path: "/console/projects/:id",
    name: "console-projects-edit",
    component: () => import("~/pages/console/projects/[id].vue"),
    meta: {
      key: EDITOR_KEY,
      layout: "console",
      title: "Edit Project",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
];

export default routes;
