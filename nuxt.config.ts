// https://nuxt.com/docs/api/configuration/nuxt-config
import path from "path";
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify";

// Longest a Vercel Function may run, in seconds (60 is the Hobby plan's
// limit without Fluid compute). AI drafts stream inside one request, so the
// writer stops itself a little earlier and says why.
const FUNCTION_MAX_SECONDS = 60;

/** Where the editors of the live pages are, loaded when editing starts */
const LIVE_EDITOR_FOLDER = "domains/console/components/live/";

export default defineNuxtConfig({
  // Enable SSR for better SEO
  ssr: true,

  nitro: {
    vercel: { functions: { maxDuration: FUNCTION_MAX_SECONDS } },
  },

  hooks: {
    // Pages tell browsers to fetch the parts they may load later. Visitors
    // never edit: leave the editor of the live pages out of that.
    "build:manifest": (manifest) => {
      for (const item of Object.values(manifest)) {
        item.dynamicImports = item.dynamicImports?.filter(
          (file) => !file.includes(LIVE_EDITOR_FOLDER),
        );
      }
    },
  },

  // Runtime config
  runtimeConfig: {
    public: {
      baseURL: process.env.NUXT_PUBLIC_SITE_URL || "http://localhost:3000",
      gtmKey: process.env.NUXT_PUBLIC_GTM_KEY,
      buildEnv: process.env.NODE_ENV,
      // Supabase configuration
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL,
      supabaseKey: process.env.NUXT_PUBLIC_SUPABASE_KEY,
      // Domain configuration
      mainDomain: process.env.NUXT_PUBLIC_MAIN_DOMAIN || "rifqi.dev",
      authDomain: process.env.NUXT_PUBLIC_AUTH_DOMAIN || "auth.rifqi.dev",
      consoleDomain:
        process.env.NUXT_PUBLIC_CONSOLE_DOMAIN || "console.rifqi.dev",
      // Cookie configuration for authentication
      cookieDomain: process.env.NUXT_PUBLIC_COOKIE_DOMAIN || ".rifqi.dev", // Shared across all subdomains
      cookieSecure: process.env.NODE_ENV === "production", // Only secure in production
    },
    // Private server-side config
    supabaseServiceKey: process.env.NUXT_SUPABASE_SERVICE_KEY,
    // Seconds an AI draft may stream (NUXT_AI_TIME_LIMIT_SECONDS)
    aiTimeLimitSeconds: FUNCTION_MAX_SECONDS - 8,
    // OpenRouter API base (NUXT_AI_OPENROUTER_BASE_URL); empty = openrouter.ai.
    // Only for testing the AI writer against a local mock.
    aiOpenrouterBaseUrl: "",
  },

  // Configure TypeScript
  typescript: {
    strict: true,
    // Temporarily disable type checking on build due to ufo errors
    // @todo: enable type checking on build
    typeCheck: process.env.NODE_ENV !== "production",
    shim: true,
  },

  build: {
    // vuedraggable-es (+ its sortablejs) is bundled into the server build:
    // left as an external import, Vercel's bundle didn't include the package
    // and the console pages using it failed with a 500.
    transpile: ["vuetify", "vuedraggable-es", "sortablejs"],
  },

  // Configure modules
  modules: [
    // SEO modules
    "@nuxtjs/robots",
    "@nuxtjs/sitemap",
    "@nuxt/image",

    // Self-hosted fonts (no render-blocking Google Fonts @import)
    "@nuxt/fonts",

    // UI modules
    (_options, nuxt) => {
      nuxt.hooks.hook("vite:extendConfig", (config) => {
        // @ts-expect-error
        config.plugins.push(vuetify({ autoImport: true }));
      });
    },
  ],

  vite: {
    vue: {
      template: {
        transformAssetUrls,
      },
    },
  },

  // Configure app metadata
  app: {
    head: {
      title: "Rifqi Ruhyattamam | Software Engineer",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          name: "description",
          content: "Personal website of Rifqi Ruhyattamam, Software Engineer",
        },
      ],
      link: [{ rel: "icon", type: "image/x-icon", href: "/favicon.svg" }],
    },
  },

  // Configure cookie options for authentication
  appConfig: {
    nuxtCookies: {
      sameSite: "lax", // Allow cookies to be sent on navigations
    },
  },

  // Global middleware for authentication
  routeRules: {
    // Auth domain rules
    "/auth/**": {
      ssr: true,
    },
    // Console domain rules - protected by superadmin role
    "/console/**": {
      ssr: true,
      appMiddleware: ["auth"],
      // @todo: meta isn't available. to fix later
      // meta: {
      //   requireRole: "superadmin",
      // },
    },
    // Margin calculator domain - protected by whitelist
    "/margin-calculator/**": {
      ssr: true,
      appMiddleware: ["auth"],
      // @todo: meta isn't available. to fix later
      // meta: {
      //   requireWhitelist: true,
      // },
    },
  },

  // Include global CSS
  css: ["/assets/css/main.css", "/assets/css/tokens.css"],

  // Fonts: Inter Tight + JetBrains Mono for the public site, Poppins for the
  // console. @nuxt/fonts downloads and serves them from the app.
  fonts: {
    families: [
      { name: "Inter Tight", provider: "google", weights: ["400 700"] },
      { name: "JetBrains Mono", provider: "google", weights: ["400 600"] },
      {
        name: "Poppins",
        provider: "google",
        weights: [300, 400, 500, 600, 700],
      },
    ],
    defaults: {
      subsets: ["latin", "latin-ext"],
    },
  },

  // Configure image module
  image: {
    // Image optimization configuration
    provider: "ipx",
  },

  // Sitemap of the main site. Routes come from router/**, not pages/, so
  // the module's page scan would list internal paths (/_main/…, /console,
  // /auth/…): it is switched off and the public pages are listed here, plus
  // published blog posts from Supabase (server/api/__sitemap__/urls.ts).
  sitemap: {
    excludeAppSources: true,
    urls: ["/", "/projects", "/blog"],
    sources: ["/api/__sitemap__/urls"],
  },

  // robots.txt for the main site. The auth and console hosts get
  // `Disallow: /` and a noindex header (server/plugins/robots-hosts.ts).
  robots: {
    groups: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: ["/margin-calculator", "/logout"],
      },
    ],
  },

  // Add aliases for imports
  alias: {
    "@": path.resolve(__dirname, "."),
    "~": path.resolve(__dirname, "."),
    "@domains": path.resolve(__dirname, "./domains"),
  },

  // Directory structure configuration
  dir: {
    pages: "pages",
    layouts: "layouts",
  },

  compatibilityDate: "2025-02-28",

  devtools: {
    // Temporarily disable devtools to avoid spawn EBADF error
    enabled: false,
    // timeline: {
    //   enabled: true,
    // },
  },
});
