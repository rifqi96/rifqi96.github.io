<script setup lang="ts">
import { useDisplay } from "vuetify";
import { isNavigationFailure, NavigationFailureType } from "vue-router";
import { useAuth } from "@/domains/auth/composables/useAuth";

const config = useRuntimeConfig();
const mainSiteUrl = buildDomainUrl(config.public.mainDomain, "/");

// Open next to the page on a desktop, over it (from the menu button) on a phone.
// Without a value, the drawer picks the right state for the screen itself.
const { smAndDown: mobile } = useDisplay();
const drawer = ref<boolean | null>(null);
const rail = ref(false);
const { user, isAuthenticated, isSuperAdmin, initAuth, signOut } = useAuth();

// Navigation items
const navItems = [
  { title: "Dashboard", icon: "mdi-view-dashboard", to: "/" },
  { title: "Blog Posts", icon: "mdi-post-outline", to: "/blog" },
  { title: "Projects", icon: "mdi-briefcase", to: "/projects" },
  {
    title: "Work Experience",
    icon: "mdi-account-tie",
    to: "/experience",
  },
  { title: "Users", icon: "mdi-account-group", to: "/users" },
  { title: "Settings", icon: "mdi-cog", to: "/settings" },
];

// Handle logout
const router = useRouter();
const handleLogout = async () => {
  // Through the dashboard, so a page with unsaved changes asks first
  const failure = await router.push("/");
  if (isNavigationFailure(failure, NavigationFailureType.aborted)) return;
  await signOut({ redirectTo: mainSiteUrl });
};

// Access control is enforced by the auth route middleware; this only makes
// sure the (shared, de-duplicated) session lookup has run before rendering.
onMounted(() => initAuth());

// Get the current route to highlight active nav item
const route = useRoute();
const isActive = (path: string) =>
  route.path === path || (path !== "/" && route.path.startsWith(`${path}/`));
</script>

<template>
  <!-- The server doesn't know who is signed in: nothing to render there -->
  <ClientOnly>
    <v-app v-if="isAuthenticated && isSuperAdmin">
      <!-- Navigation drawer -->
      <v-navigation-drawer
        v-model="drawer"
        :rail="rail && !mobile"
        mobile-breakpoint="md"
        @click="rail = false"
      >
        <v-list-item
          prepend-avatar="/profile-thumb.webp"
          :title="user?.full_name || user?.email"
          :subtitle="user?.role"
          class="py-4"
        >
          <template v-slot:append>
            <v-btn
              v-if="!mobile"
              variant="text"
              icon="mdi-chevron-left"
              aria-label="Collapse the menu"
              @click.stop="rail = !rail"
            ></v-btn>
          </template>
        </v-list-item>

        <v-divider></v-divider>

        <v-list density="compact" nav>
          <v-list-item
            v-for="item in navItems"
            :key="item.title"
            :prepend-icon="item.icon"
            :title="item.title"
            :to="item.to"
            :active="isActive(item.to)"
            rounded="lg"
            class="mb-1"
          ></v-list-item>
        </v-list>

        <template v-slot:append>
          <div class="pa-2">
            <v-btn
              block
              color="error"
              prepend-icon="mdi-logout"
              @click="handleLogout"
            >
              Logout
            </v-btn>
          </div>
        </template>
      </v-navigation-drawer>

      <!-- App bar -->
      <v-app-bar color="primary" density="comfortable">
        <v-app-bar-nav-icon
          v-if="mobile"
          aria-label="Open the menu"
          @click="drawer = !drawer"
        />
        <v-app-bar-title>Admin Console</v-app-bar-title>
        <v-btn icon :href="mainSiteUrl" target="_blank" title="View Site">
          <v-icon>mdi-web</v-icon>
        </v-btn>
      </v-app-bar>

      <!-- Main content -->
      <v-main class="bg-grey-lighten-4">
        <v-container fluid>
          <slot></slot>
        </v-container>
      </v-main>
    </v-app>
  </ClientOnly>
</template>

<style scoped>
.v-navigation-drawer :deep(.v-list-item--active) {
  background-color: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
}

.v-navigation-drawer :deep(.v-list-item--active .v-icon) {
  color: rgb(var(--v-theme-primary));
}
</style>
