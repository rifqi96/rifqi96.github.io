import { defineComponent, h, mergeProps } from "vue";
import type { PropType } from "vue";
import "vuetify/styles";
import { createVuetify } from "vuetify";
import type { IconSet } from "vuetify";
import { aliases } from "vuetify/iconsets/mdi-svg";
import { mdiIcons } from "@/config/mdiIcons";

/**
 * Icons are inline SVG paths from @mdi/js (only the ones listed in
 * config/mdiIcons.ts end up in the bundle) instead of the ~400 KB
 * @mdi/font webfont + CSS. Templates keep writing "mdi-account".
 */
const MdiSvgIcon = defineComponent({
  name: "MdiSvgIcon",
  inheritAttrs: false,
  props: {
    icon: { type: [String, Array, Object] as PropType<unknown> },
    tag: { type: String, default: "i" },
  },
  setup(props, { attrs }) {
    return () => {
      const name = typeof props.icon === "string" ? props.icon : "";
      const path = mdiIcons[name];
      if (!path && import.meta.dev) {
        console.warn(`[icons] "${name}" is not in config/mdiIcons.ts`);
      }
      return h(props.tag, mergeProps(attrs, { style: null }), [
        h(
          "svg",
          {
            class: "v-icon__svg",
            xmlns: "http://www.w3.org/2000/svg",
            viewBox: "0 0 24 24",
            role: "img",
            "aria-hidden": "true",
          },
          path ? [h("path", { d: path })] : [],
        ),
      ]);
    };
  },
});

const mdi: IconSet = { component: MdiSvgIcon as IconSet["component"] };

export const vuetify = createVuetify({
  icons: {
    defaultSet: "mdi",
    aliases,
    sets: { mdi },
  },
  theme: {
    defaultTheme: "light",
    themes: {
      light: {
        dark: false,
        colors: {
          primary: "#4A4A4A",
          secondary: "#1E1E1E",
          accent: "#6C63FF",
          error: "#E63946",
          info: "#3A86FF",
          success: "#00B488",
          warning: "#F4A261",

          white: "#FFFFFF",
          "surface-light": "#f9f9f9", // surface base
          "surface-dark": "#212529", // primary-base
          "text-muted": "#666666",
          "text-primary": "#495057",

          // Additional Colors
          "neutral-darkest": "#333333",
          "neutral-dark": "#444444",
          "neutral-light": "#888888",

          link: "#646cff",
          "link-hover": "#535bf2",
          "link-alt": "#5a54ff",

          "accent-alt": "#747bff",
          "blue-dark": "#213547",

          "bg-alt": "#f5f5f5",
        },
      },
      dark: {
        dark: true,
        colors: {
          primary: "#EEEEEE", // Brighter text for better contrast
          secondary: "#CCCCCC", // Softer gray for secondary elements
          accent: "#7A72FF", // Balanced blue-violet, still vibrant but easier on the eyes
          error: "#FF6B6B", // Adjusted for better visibility in dark mode
          info: "#64A8F6", // Slightly deeper blue for better contrast
          success: "#22B573", // Bright green with good readability
          warning: "#F4A261", // Warm and modern orange tone

          white: "#0A0A0A", // Swapped to a near-black contrast color
          "surface-light": "#121212", // True dark mode background
          "surface-dark": "#1E1E1E", // Slightly lighter dark surface (cards, containers)
          "text-muted": "#A0A0A0", // Muted text in dark mode
          "text-primary": "#E0E0E0", // Primary text color in dark mode

          // Additional Colors
          "neutral-darkest": "#EEEEEE",
          "neutral-dark": "#CCCCCC",
          "neutral-light": "#AAAAAA",

          link: "#8C99FF",
          "link-hover": "#7A72FF",
          "link-alt": "#6974FF",

          "accent-alt": "#7B82FF",
          "blue-dark": "#394B66",

          "bg-alt": "#1A1A1A",
        },
      },
      // Public site themes (rifqi.dev). Values mirror assets/css/tokens.css;
      // the console and auth pages keep the themes above.
      siteDark: {
        dark: true,
        colors: {
          background: "#0B0D10",
          surface: "#111418",
          "surface-bright": "#171B21",
          "surface-variant": "#171B21",
          "on-surface-variant": "#E8EAED",
          "on-background": "#E8EAED",
          "on-surface": "#E8EAED",
          primary: "#4FD1C5",
          "on-primary": "#0B0D10",
          secondary: "#9AA0A6",
          accent: "#4FD1C5",
          error: "#F687B3",
          info: "#63B3ED",
          success: "#4FD1C5",
          warning: "#F6AD55",
          // Light status colours need dark text to stay readable (AA)
          "on-error": "#0B0D10",
          "on-info": "#0B0D10",
          "on-success": "#0B0D10",
          "on-warning": "#0B0D10",

          white: "#0B0D10",
          "surface-light": "#111418",
          "surface-dark": "#E8EAED",
          "text-muted": "#9AA0A6",
          "text-primary": "#E8EAED",
          "neutral-darkest": "#E8EAED",
          "neutral-dark": "#C4C8CC",
          "neutral-light": "#9AA0A6",
          link: "#4FD1C5",
          "link-hover": "#81E6D9",
          "link-alt": "#4FD1C5",
          "accent-alt": "#81E6D9",
          "blue-dark": "#E8EAED",
          "bg-alt": "#171B21",
        },
      },
      siteLight: {
        dark: false,
        colors: {
          background: "#F7F7F5",
          surface: "#FFFFFF",
          "surface-bright": "#FFFFFF",
          "surface-variant": "#EEF0F2",
          "on-surface-variant": "#111418",
          "on-background": "#111418",
          "on-surface": "#111418",
          primary: "#0B7A72",
          "on-primary": "#FFFFFF",
          secondary: "#50565C",
          accent: "#0B7A72",
          error: "#B83280",
          info: "#2B6CB0",
          success: "#0B7A72",
          warning: "#B7791F",

          white: "#F7F7F5",
          "surface-light": "#FFFFFF",
          "surface-dark": "#111418",
          "text-muted": "#50565C",
          "text-primary": "#111418",
          "neutral-darkest": "#111418",
          "neutral-dark": "#2A2F35",
          "neutral-light": "#50565C",
          link: "#0B7A72",
          "link-hover": "#095E58",
          "link-alt": "#0B7A72",
          "accent-alt": "#095E58",
          "blue-dark": "#111418",
          "bg-alt": "#EEF0F2",
        },
      },
    },
  },
  defaults: {
    global: {
      font: {
        family: "Poppins, system-ui, Avenir, Helvetica, Arial, sans-serif",
      },
    },
  },
});

export default defineNuxtPlugin((app) => {
  app.vueApp.use(vuetify);
});
