import { useLocalStorage, usePreferredDark } from "@vueuse/core";

/**
 * Light or dark console, in the site's own themes. Follows the device until
 * a theme is picked; the choice is kept in this browser.
 */
export type ConsoleThemeMode = "system" | "light" | "dark";

export const CONSOLE_THEME_MODES: ConsoleThemeMode[] = [
  "system",
  "light",
  "dark",
];

export function consoleThemeName(
  mode: ConsoleThemeMode,
  systemIsDark: boolean,
) {
  const dark = mode === "dark" || (mode === "system" && systemIsDark);
  return dark ? "siteDark" : "siteLight";
}

export function useConsoleTheme() {
  const mode = useLocalStorage<ConsoleThemeMode>("rr-console-theme", "system");
  const systemIsDark = usePreferredDark();

  const themeName = computed(() =>
    consoleThemeName(
      CONSOLE_THEME_MODES.includes(mode.value) ? mode.value : "system",
      systemIsDark.value,
    ),
  );
  const isDark = computed(() => themeName.value === "siteDark");

  return { mode, isDark, themeName };
}
