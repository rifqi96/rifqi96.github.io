/**
 * The technology the visitor is pointing at, shared by every chart and tag on
 * the home page: hovering "Laravel" anywhere highlights everything that uses
 * Laravel and fades the rest.
 *
 * Names are compared by `technologyKey`, so "Vue 3", "Vue.js" and "vue3" are
 * the same technology.
 */

/** Delay before a hover ends, so moving between two tags doesn't flicker. */
const CLEAR_DELAY = 90;
let clearTimer: ReturnType<typeof setTimeout> | null = null;

export function useTechHighlight() {
  const active = useState<string | null>("tech-highlight", () => null);

  const cancelClear = () => {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = null;
  };

  /** Start highlighting a technology (any spelling). */
  const highlight = (name: string) => {
    cancelClear();
    active.value = technologyKey(name) || null;
  };

  /** Stop highlighting, after a short delay. */
  const clear = () => {
    cancelClear();
    clearTimer = setTimeout(() => {
      active.value = null;
      clearTimer = null;
    }, CLEAR_DELAY);
  };

  /** True when `name` is the highlighted technology. */
  const isActive = (name: string) =>
    active.value !== null && technologyKey(name) === active.value;

  /**
   * True when a technology is highlighted and none of `names` match it: the
   * item should fade.
   */
  const isFaded = (names: readonly string[] | null | undefined) =>
    active.value !== null &&
    !(names ?? []).some((name) => technologyKey(name) === active.value);

  return { active, highlight, clear, isActive, isFaded };
}
