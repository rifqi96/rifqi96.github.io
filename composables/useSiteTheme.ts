/**
 * Light/dark theme of the public site. Dark by default; the choice is kept
 * in a cookie so the server renders the right theme (no flash on load).
 */
export type SiteThemeMode = "dark" | "light";

const THEME_NAMES: Record<SiteThemeMode, string> = {
  dark: "siteDark",
  light: "siteLight",
};

export function useSiteTheme() {
  const mode = useCookie<SiteThemeMode>("rr-theme", {
    default: () => "dark",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    path: "/",
  });

  const isDark = computed(() => mode.value !== "light");
  const themeName = computed(
    () => THEME_NAMES[isDark.value ? "dark" : "light"],
  );

  const toggle = () => {
    mode.value = isDark.value ? "light" : "dark";
  };

  return { mode, isDark, themeName, toggle };
}
