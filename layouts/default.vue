<script setup lang="ts">
import CrossDomainLink from "~/components/CrossDomainLink.vue";
import CrossDomainButton from "~/components/CrossDomainButton.vue";
import { useAuth } from "@/domains/auth/composables/useAuth";

const route = useRoute();
const drawer = ref(false);
const isScrolled = ref(false);
const isMobile = ref(false);
const isLoading = ref(false);
const loadingProgress = ref(0);
const loadingTimer = ref<number | null>(null);
const { isAuthenticated } = useAuth();

const config = useRuntimeConfig();
const consoleUrl = buildDomainUrl(config.public.consoleDomain, "/");

// Public site theme (dark first, persisted in a cookie)
const { isDark, themeName, toggle: toggleTheme, mode } = useSiteTheme();
useHead({
  htmlAttrs: { "data-site-theme": mode },
});

// Social preview for every public page; pages with their own image (blog
// posts) override og:image.
const defaultOgImage = buildDomainUrl(
  config.public.mainDomain,
  "/og-default.png",
);
useSeoMeta({
  ogSiteName: "Rifqi Ruhyattamam",
  ogType: "website",
  ogImage: defaultOgImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: "Rifqi Ruhyattamam, Software Engineer",
  twitterCard: "summary_large_image",
  twitterImage: defaultOgImage,
});

// The home hero is dark-on-dark already: keep the bar transparent over it
const transparentNavbar = computed<boolean>(() => {
  return route.path === "/" && !isScrolled.value;
});

const updateScroll = () => {
  isScrolled.value = window.scrollY > 24;
};

const checkMobile = () => {
  isMobile.value = window.innerWidth < 960;
};

// Start loading progress animation
const startLoading = () => {
  isLoading.value = true;
  loadingProgress.value = 0;

  const simulateProgress = () => {
    if (loadingProgress.value < 90) {
      const increment = Math.random() * 10 + 5;
      loadingProgress.value = Math.min(loadingProgress.value + increment, 90);
      loadingTimer.value = window.setTimeout(simulateProgress, 200);
    }
  };

  simulateProgress();
};

// Complete loading progress
const completeLoading = () => {
  if (loadingTimer.value) {
    clearTimeout(loadingTimer.value);
    loadingTimer.value = null;
  }

  loadingProgress.value = 100;

  setTimeout(() => {
    isLoading.value = false;
    loadingProgress.value = 0;
  }, 300);
};

// Close drawer when route changes
watch(
  () => route.path,
  () => {
    drawer.value = false;
  },
);

// Cursor spotlight on every section that opts in with data-spotlight
useSpotlight();

onMounted(() => {
  updateScroll();
  checkMobile();
  window.addEventListener("scroll", updateScroll, { passive: true });
  window.addEventListener("resize", checkMobile);

  const router = useRouter();

  router.beforeEach(() => {
    startLoading();
    return true;
  });

  router.afterEach(() => {
    completeLoading();
  });
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateScroll);
  window.removeEventListener("resize", checkMobile);
});
</script>

<template>
  <v-app :theme="themeName" class="site-app">
    <!-- Loading Bar -->
    <div v-if="isLoading" class="loading-bar-container">
      <div class="loading-bar" :style="{ width: `${loadingProgress}%` }"></div>
    </div>

    <v-app-bar
      :elevation="0"
      height="64"
      app
      :class="['site-bar', { 'site-bar--solid': !transparentNavbar }]"
    >
      <div class="site-bar__inner rr-container">
        <!-- Mobile only: Hamburger icon -->
        <v-app-bar-nav-icon
          v-if="isMobile"
          class="mr-1"
          aria-label="Open navigation"
          @click="drawer = !drawer"
        ></v-app-bar-nav-icon>

        <!-- Logo -->
        <CrossDomainLink to="/" class="logo-link" aria-label="Home">
          <img src="/initials-logo.svg" alt="RR" class="initials-logo" />
        </CrossDomainLink>

        <v-spacer></v-spacer>

        <!-- Desktop only: Navigation links -->
        <nav v-if="!isMobile" class="desktop-nav rr-mono">
          <CrossDomainButton
            to="/"
            className="nav-btn"
            variant="text"
            size="small"
            exact
            >Home</CrossDomainButton
          >
          <CrossDomainButton
            to="/projects"
            className="nav-btn"
            variant="text"
            size="small"
            >Projects</CrossDomainButton
          >
          <CrossDomainButton
            to="/blog"
            className="nav-btn"
            variant="text"
            size="small"
            >Blog</CrossDomainButton
          >
          <CrossDomainButton
            v-if="isAuthenticated"
            :to="consoleUrl"
            :external="true"
            className="nav-btn"
            variant="text"
            size="small"
          >
            <v-icon start size="small">mdi-console</v-icon>
            Console
          </CrossDomainButton>
        </nav>

        <v-btn
          icon
          variant="text"
          size="small"
          class="theme-toggle ml-2"
          aria-label="Toggle theme"
          @click="toggleTheme"
        >
          <v-icon size="20">{{
            isDark ? "mdi-weather-sunny" : "mdi-weather-night"
          }}</v-icon>
        </v-btn>
      </div>
    </v-app-bar>

    <!-- Mobile Navigation Drawer -->
    <v-navigation-drawer v-model="drawer" app temporary class="site-drawer">
      <div class="drawer-header py-6 px-4">
        <img src="/logo.svg" alt="Rifqi Ruhyattamam" class="full-logo mb-2" />
        <p class="drawer-subtitle rr-mono">Software Engineer</p>
      </div>

      <v-list nav class="rr-mono">
        <v-list-item to="/" class="nav-item" exact>
          <template v-slot:prepend>
            <v-icon size="small">mdi-home</v-icon>
          </template>
          <v-list-item-title>Home</v-list-item-title>
        </v-list-item>

        <v-list-item to="/projects" class="nav-item">
          <template v-slot:prepend>
            <v-icon size="small">mdi-folder-multiple</v-icon>
          </template>
          <v-list-item-title>Projects</v-list-item-title>
        </v-list-item>

        <v-list-item to="/blog" class="nav-item">
          <template v-slot:prepend>
            <v-icon size="small">mdi-post-outline</v-icon>
          </template>
          <v-list-item-title>Blog</v-list-item-title>
        </v-list-item>

        <v-list-item v-if="isAuthenticated" :href="consoleUrl" class="nav-item">
          <template v-slot:prepend>
            <v-icon size="small">mdi-console</v-icon>
          </template>
          <v-list-item-title>Console</v-list-item-title>
        </v-list-item>
      </v-list>

      <template v-slot:append>
        <div class="pa-4">
          <v-btn
            block
            color="primary"
            variant="flat"
            href="mailto:mail@rifqi.dev"
          >
            Get In Touch
          </v-btn>
        </div>
        <div v-if="isAuthenticated" class="px-4 pb-4">
          <v-btn block variant="outlined" to="/logout"> Logout </v-btn>
        </div>
      </template>
    </v-navigation-drawer>

    <!-- Main Content -->
    <v-main>
      <slot></slot>
    </v-main>

    <!-- Footer -->
    <footer class="footer">
      <div class="rr-container">
        <div class="footer-grid">
          <div class="footer-brand">
            <img
              src="/logo.svg"
              alt="Rifqi Ruhyattamam"
              class="full-logo mb-3"
            />
            <p class="footer-text">
              Software Engineer focused on building elegant, performant
              applications using modern web technologies.
            </p>
          </div>

          <div>
            <h3 class="footer-heading rr-mono">Links</h3>
            <div class="footer-links">
              <CrossDomainLink to="/" class="footer-link">Home</CrossDomainLink>
              <CrossDomainLink to="/projects" class="footer-link"
                >Projects</CrossDomainLink
              >
              <CrossDomainLink to="/blog" class="footer-link"
                >Blog</CrossDomainLink
              >
              <CrossDomainLink
                v-if="isAuthenticated"
                :to="consoleUrl"
                :external="true"
                class="footer-link"
                >Console</CrossDomainLink
              >
              <CrossDomainLink
                v-if="isAuthenticated"
                to="/logout"
                class="footer-link"
                >Logout</CrossDomainLink
              >
            </div>
          </div>

          <div>
            <h3 class="footer-heading rr-mono">Connect</h3>
            <div class="footer-social">
              <v-btn
                icon
                variant="outlined"
                size="small"
                href="https://github.com/rifqi96"
                target="_blank"
                rel="noopener"
                aria-label="GitHub"
              >
                <v-icon size="18">mdi-github</v-icon>
              </v-btn>
              <v-btn
                icon
                variant="outlined"
                size="small"
                href="https://linkedin.com/in/rifqi-ruhyattamam"
                target="_blank"
                rel="noopener"
                aria-label="LinkedIn"
              >
                <v-icon size="18">mdi-linkedin</v-icon>
              </v-btn>
              <v-btn
                icon
                variant="outlined"
                size="small"
                href="https://twitter.com/rifqi_qi"
                target="_blank"
                rel="noopener"
                aria-label="Twitter"
              >
                <v-icon size="18">mdi-twitter</v-icon>
              </v-btn>
            </div>
          </div>
        </div>

        <div class="footer-bottom rr-mono">
          &copy; {{ new Date().getFullYear() }} — Rifqi Ruhyattamam. All rights
          reserved.
        </div>
      </div>
    </footer>
  </v-app>
</template>

<style scoped>
.site-app {
  background: var(--rr-bg) !important;
}

/* App bar */
.site-bar {
  background: transparent !important;
  color: var(--rr-text) !important;
  border-bottom: 1px solid transparent;
  transition:
    background-color var(--rr-duration) var(--rr-ease),
    border-color var(--rr-duration) var(--rr-ease);
}

.site-bar--solid {
  background: color-mix(in srgb, var(--rr-bg) 82%, transparent) !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom-color: var(--rr-rule);
}

.site-bar :deep(.v-toolbar__content) {
  padding: 0;
}

.site-bar__inner {
  display: flex;
  align-items: center;
  height: 100%;
}

.desktop-nav {
  display: flex;
  gap: 4px;
}

.desktop-nav :deep(.nav-btn) {
  font-family: var(--rr-font-mono);
  font-size: 0.8125rem;
  color: var(--rr-muted);
  letter-spacing: 0;
}

.desktop-nav :deep(.nav-btn:hover),
.desktop-nav :deep(.nav-btn.v-btn--active) {
  color: var(--rr-text);
}

.desktop-nav :deep(.nav-btn.v-btn--active .v-btn__overlay) {
  opacity: 0;
}

.desktop-nav :deep(.nav-btn.v-btn--active) {
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--rr-accent);
  border-radius: 0;
}

.theme-toggle {
  color: var(--rr-muted);
}

.theme-toggle:hover {
  color: var(--rr-text);
}

/* Loading Bar */
.loading-bar-container {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 2px;
  overflow: hidden;
  z-index: 2000;
}

.loading-bar {
  height: 100%;
  background: var(--rr-accent);
  transition: width 0.2s ease-out;
}

/* Logo */
.logo-link {
  display: inline-flex;
  align-items: center;
}

.initials-logo {
  height: 40px;
  width: auto;
  filter: var(--rr-logo-filter);
}

.full-logo {
  height: 48px;
  width: auto;
  display: block;
  filter: var(--rr-logo-filter);
}

/* Drawer */
.site-drawer {
  background: var(--rr-surface) !important;
  border-right: 1px solid var(--rr-rule) !important;
}

.drawer-header {
  border-bottom: 1px solid var(--rr-rule);
}

.drawer-subtitle {
  font-size: 0.75rem;
  color: var(--rr-muted);
}

.nav-item {
  margin-bottom: 2px;
  border-radius: 4px;
  font-size: 0.875rem;
}

/* Footer */
.footer {
  border-top: 1px solid var(--rr-rule);
  padding: var(--rr-space-8) 0 var(--rr-space-4);
  background: var(--rr-bg);
  color: var(--rr-muted);
}

.footer-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: var(--rr-space-6);
}

.footer-text {
  max-width: 36ch;
  font-size: 0.9375rem;
  line-height: 1.6;
}

.footer-heading {
  font-size: 0.75rem;
  font-weight: 400;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--rr-muted);
  margin-bottom: var(--rr-space-2);
}

.footer-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.footer-link {
  color: var(--rr-text);
  font-size: 0.9375rem;
  width: fit-content;
  transition: color var(--rr-duration) var(--rr-ease);
}

.footer-link:hover {
  color: var(--rr-accent);
}

.footer-social {
  display: flex;
  gap: 8px;
}

.footer-social .v-btn {
  border-color: var(--rr-rule-strong);
  color: var(--rr-muted);
}

.footer-social .v-btn:hover {
  color: var(--rr-accent);
}

.footer-bottom {
  margin-top: var(--rr-space-6);
  padding-top: var(--rr-space-3);
  border-top: 1px solid var(--rr-rule);
  font-size: 0.75rem;
  color: var(--rr-muted);
}

@media (max-width: 960px) {
  .footer-grid {
    grid-template-columns: 1fr 1fr;
  }

  .footer-brand {
    grid-column: 1 / -1;
  }
}
</style>
