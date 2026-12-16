/**
 * Technology names are free text in the CMS ("Vue 3", " vue3", "Vue.js",
 * "Postgresql"...). These helpers fold the variants together so they can be
 * counted and charted.
 */

const DISPLAY_NAMES: Record<string, string> = {
  vue: "Vue",
  nuxt: "Nuxt",
  typescript: "TypeScript",
  javascript: "JavaScript",
  postgresql: "PostgreSQL",
  python: "Python",
  laravel: "Laravel",
  aws: "AWS",
  docker: "Docker",
  fastapi: "FastAPI",
  redis: "Redis",
  vuetify: "Vuetify",
  supabase: "Supabase",
  d3: "D3",
  nginx: "nginx",
  vuex: "Vuex",
};

/** Lower-case key with versions and ".js" suffixes removed: "Vue 3" → "vue". */
export function technologyKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s*\(.*\)\s*$/, "") // "NLP (Natural Language Processing)" → "nlp"
    .replace(/[\s-]*v?\d+(\.\d+)*$/, "") // trailing versions: "Vue 3", "vue3"
    .replace(/\.?js$/, "") // "Vue.js", "Nuxt.js", "D3.js"
    .replace(/\s+/g, " ")
    .trim();
}

/** Human-readable name for a technology key. */
export function technologyLabel(key: string, fallback: string): string {
  return DISPLAY_NAMES[key] ?? fallback.trim().replace(/\.js$/i, "");
}

/** Trimmed tag for display, as typed in the CMS. */
export function cleanTechnology(name: string): string {
  return name.trim();
}

/**
 * Palette slot (1–5, `--rr-data-N`) for a technology: the order of the most
 * used technologies, so a technology has the same colour in every chart.
 */
export function technologyColorSlot(
  key: string,
  rankedKeys: readonly string[],
): number {
  const index = rankedKeys.indexOf(key);
  return ((index < 0 ? key.length : index) % 5) + 1;
}
