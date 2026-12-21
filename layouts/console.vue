<script setup lang="ts">
import { useDisplay } from "vuetify";
import { isNavigationFailure, NavigationFailureType } from "vue-router";
import { useAuth } from "@/domains/auth/composables/useAuth";
import CommandPalette from "@/domains/console/components/CommandPalette.vue";
import {
  useConsoleTheme,
  type ConsoleThemeMode,
} from "@/domains/console/composables/useConsoleTheme";
import { mediaService } from "@/domains/console/services/media.service";
import type { Command } from "@/domains/console/utils/commands";

const config = useRuntimeConfig();
const mainSiteUrl = buildDomainUrl(config.public.mainDomain, "/");

// Open next to the page on a desktop, over it (from the menu button) on a phone.
// Without a value, the drawer picks the right state for the screen itself.
const { smAndDown: mobile } = useDisplay();
const drawer = ref<boolean | null>(null);
const { user, isAuthenticated, isSuperAdmin, initAuth, signOut } = useAuth();

const navItems = [
  { title: "Home", icon: "mdi-home", to: "/" },
  {
    title: "Content",
    icon: "mdi-post-outline",
    to: "/blog",
    // Its tabs have their own addresses
    paths: ["/blog", "/projects", "/experience"],
  },
  { title: "Media", icon: "mdi-image-multiple-outline", to: "/media" },
  { title: "Users", icon: "mdi-account-group", to: "/users" },
  { title: "Settings", icon: "mdi-cog", to: "/settings" },
];

const { mode: themeMode, isDark, themeName } = useConsoleTheme();
const themeOptions: { mode: ConsoleThemeMode; label: string; icon: string }[] =
  [
    { mode: "system", label: "Same as the device", icon: "mdi-monitor" },
    { mode: "light", label: "Light", icon: "mdi-weather-sunny" },
    { mode: "dark", label: "Dark", icon: "mdi-weather-night" },
  ];

const paletteOpen = ref(false);
const themeCommand = computed(
  (): Command => ({
    id: "action-theme",
    title: isDark.value ? "Use the light theme" : "Use the dark theme",
    icon: isDark.value ? "mdi-weather-sunny" : "mdi-weather-night",
    group: "Actions",
    keywords: "theme dark light mode appearance night day",
    run: () => (themeMode.value = isDark.value ? "light" : "dark"),
  }),
);
const pageCommands: Command[] = [
  ...navItems.map(
    ({ title, icon, to }): Command => ({
      id: `page-${title}`,
      title,
      icon,
      group: "Go to",
      keywords: title === "Media" ? "images files upload" : "",
      to,
    }),
  ),
  {
    id: "page-site",
    title: "View the site",
    icon: "mdi-open-in-new",
    group: "Go to",
    keywords: "website open",
    href: mainSiteUrl,
  },
];
// Shown as the key on the user's keyboard
const shortcut = ref("⌘K");
onMounted(() => {
  if (!/mac|iphone|ipad/i.test(navigator.userAgent)) shortcut.value = "Ctrl K";
});

const router = useRouter();
const handleLogout = async () => {
  // Through the home screen, so a page with unsaved changes asks first
  const failure = await router.push("/");
  if (isNavigationFailure(failure, NavigationFailureType.aborted)) return;
  await signOut({ redirectTo: mainSiteUrl });
};

// Access control is enforced by the auth route middleware; this only makes
// sure the (shared, de-duplicated) session lookup has run before rendering.
onMounted(() => initAuth());

// Get the current route to highlight active nav item
const route = useRoute();
const isActive = ({ to, paths = [to] }: { to: string; paths?: string[] }) =>
  paths.some(
    (path) =>
      route.path === path ||
      (path !== "/" && route.path.startsWith(`${path}/`)),
  );

// Publishing or deleting can leave files nothing uses: see the media service
watch(
  () => isSuperAdmin.value && route.path,
  (path) => {
    if (path && import.meta.client) mediaService.removeDeletedFiles();
  },
  { immediate: true },
);
</script>

<template>
  <!-- The server doesn't know who is signed in: nothing to render there -->
  <ClientOnly>
    <!-- The site's own themes: what is written looks the same here -->
    <v-app v-if="isAuthenticated && isSuperAdmin" :theme="themeName">
      <v-navigation-drawer
        v-model="drawer"
        width="232"
        mobile-breakpoint="md"
        color="surface-variant"
        border="0"
        aria-label="Console"
      >
        <div class="nav">
          <p class="nav-brand">Console</p>
          <button type="button" class="nav-search" @click="paletteOpen = true">
            <span>Find or create</span>
            <kbd v-if="!mobile" class="rr-mono">{{ shortcut }}</kbd>
          </button>
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="nav-item"
            :class="{ 'is-active': isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
          >
            <v-icon :icon="item.icon" size="20" aria-hidden="true" />
            {{ item.title }}
          </NuxtLink>
        </div>

        <template #append>
          <div class="nav">
            <a
              :href="mainSiteUrl"
              target="_blank"
              rel="noopener"
              class="nav-item"
            >
              <v-icon icon="mdi-open-in-new" size="20" aria-hidden="true" />
              View the site
            </a>
            <button type="button" class="nav-item" @click="handleLogout">
              <v-icon icon="mdi-logout" size="20" aria-hidden="true" />
              Log out
            </button>
            <div class="nav-theme" role="group" aria-label="Theme">
              <button
                v-for="option in themeOptions"
                :key="option.mode"
                type="button"
                :aria-label="option.label"
                :title="option.label"
                :aria-pressed="themeMode === option.mode"
                @click="themeMode = option.mode"
              >
                <v-icon :icon="option.icon" size="20" aria-hidden="true" />
              </button>
            </div>
            <p class="nav-user" :title="user?.email">
              {{ user?.full_name || user?.email }}
            </p>
          </div>
        </template>
      </v-navigation-drawer>

      <v-app-bar v-if="mobile" color="surface-variant" density="compact" flat>
        <v-app-bar-nav-icon
          aria-label="Open the menu"
          @click="drawer = !drawer"
        />
        <v-app-bar-title>Console</v-app-bar-title>
        <v-btn
          icon="mdi-magnify"
          aria-label="Find or create"
          @click="paletteOpen = true"
        />
      </v-app-bar>

      <v-main>
        <v-container fluid>
          <slot></slot>
        </v-container>
      </v-main>

      <CommandPalette
        v-model="paletteOpen"
        :pages="[...pageCommands, themeCommand]"
      />
    </v-app>
  </ClientOnly>
</template>

<style scoped>
.nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 12px;
}

.nav-brand {
  margin: 4px 12px 12px;
  font-size: 1.125rem;
  font-weight: 600;
}

.nav-search {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  margin-bottom: 8px;
  padding: 0 12px;
  border: 1px solid var(--rr-rule-strong);
  border-radius: 6px;
  background: var(--rr-surface);
  color: var(--rr-muted);
}

.nav-search:hover {
  border-color: var(--rr-muted);
}

.nav-search kbd {
  font-size: 0.8125rem;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 6px;
  color: var(--rr-text);
  text-align: left;
  text-decoration: none;
}

.nav-item:hover {
  background: var(--rr-rule);
}

.nav-item.is-active {
  background: var(--rr-surface);
  font-weight: 600;
}

.nav-theme {
  display: flex;
  gap: 4px;
  margin: 8px 12px 0;
  padding: 3px;
  border: 1px solid var(--rr-rule-strong);
  border-radius: 6px;
}

.nav-theme button {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  border-radius: 4px;
  color: var(--rr-muted);
}

.nav-theme button:hover {
  color: var(--rr-text);
}

.nav-theme button[aria-pressed="true"] {
  background: var(--rr-surface);
  color: var(--rr-text);
  box-shadow: 0 0 0 1px var(--rr-rule);
}

.nav-user {
  overflow: hidden;
  margin: 8px 12px 0;
  font-size: 0.875rem;
  color: var(--rr-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

<!-- Every page of the console starts the same way -->
<style>
.console-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1240px;
  margin: 0 auto;
  padding: 12px 8px 64px;
}

.console-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.console-header h1 {
  font-size: 2rem;
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.console-actions,
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.filter {
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--rr-rule-strong);
  border-radius: 6px;
  background: var(--rr-surface);
  font-weight: 500;
}

.filter:hover {
  border-color: var(--rr-muted);
}

.filter[aria-pressed="true"] {
  border-color: var(--rr-text);
  background: var(--rr-text);
  color: var(--rr-surface);
}

@media (max-width: 600px) {
  .console-page {
    padding: 0 0 48px;
  }

  .console-header h1 {
    font-size: 1.75rem;
  }
}
</style>
