import type { RouteRecordRaw } from "vue-router";
import { UserRole } from "@/types/User";

// The same page for "new" and an existing item, and kept when a new one gets
// its address with the first save: the cursor stays where it is.
const EDITOR_KEY = "console-experience-editor";

const routes: RouteRecordRaw[] = [
  {
    path: "/console/experience",
    name: "console-experience",
    component: () => import("~/pages/console/experience/index.vue"),
    meta: {
      layout: "console",
      title: "Work Experience",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
  {
    path: "/console/experience/new",
    name: "console-experience-new",
    component: () => import("~/pages/console/experience/[id].vue"),
    meta: {
      key: EDITOR_KEY,
      layout: "console",
      title: "Add Work Experience",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
  {
    path: "/console/experience/:id",
    name: "console-experience-edit",
    component: () => import("~/pages/console/experience/[id].vue"),
    meta: {
      key: EDITOR_KEY,
      layout: "console",
      title: "Edit Work Experience",
      middleware: ["auth"],
      requiredRole: UserRole.SUPERADMIN,
      requireWhitelist: true,
    },
  },
];

export default routes;
