import type { Ref } from "vue";

/**
 * Plays an element's entrance once, when it first scrolls into view.
 *
 * The server and the first client paint render the final state, so content
 * never depends on JavaScript. On mount, an element that is still below the
 * fold is put in its start state (`pending`, invisible because it's off
 * screen) and released when it enters the viewport. Elements already on
 * screen, and visitors who prefer reduced motion, see no animation.
 */
export function useRevealOnScroll(target: Ref<HTMLElement | null>) {
  const pending = ref(false);
  let observer: IntersectionObserver | null = null;

  onMounted(() => {
    const element = target.value;
    if (!element || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    pending.value = true;
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          pending.value = false;
          observer?.disconnect();
          observer = null;
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return { pending };
}
