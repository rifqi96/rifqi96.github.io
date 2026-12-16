/**
 * Page-wide cursor spotlight. Any element with a `data-spotlight` attribute
 * ("grid", "dots", "glow" or "scan", styled in assets/css/tokens.css) reveals
 * its pattern around the pointer while the pointer is over it.
 *
 * One listener for the whole page: on each animation frame it finds the
 * spotlight section under the pointer and writes the pointer position, in
 * that section's coordinates, to its `--spot-x` / `--spot-y` variables. The
 * position eases towards the pointer; reduced motion snaps instead. Mouse and
 * pen only.
 */
export function useSpotlight() {
  let cleanup: (() => void) | null = null;

  onMounted(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      return;
    }
    const ease = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : 0.3;

    let pointer: { x: number; y: number } | null = null;
    let current: HTMLElement | null = null;
    const position = { x: 0, y: 0 };
    let frame = 0;

    const setCurrent = (element: HTMLElement | null) => {
      if (element === current) return;
      current?.classList.remove("is-spot");
      current = element;
      current?.classList.add("is-spot");
    };

    const update = () => {
      frame = 0;
      if (!pointer) {
        setCurrent(null);
        return;
      }
      const element =
        document
          .elementFromPoint(pointer.x, pointer.y)
          ?.closest<HTMLElement>("[data-spotlight]") ?? null;
      const switched = element !== current;
      setCurrent(element);
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const targetX = pointer.x - rect.left;
      const targetY = pointer.y - rect.top;
      // Snap when entering a new section, ease within one
      const step = switched ? 1 : ease;
      position.x += (targetX - position.x) * step;
      position.y += (targetY - position.y) * step;
      element.style.setProperty("--spot-x", `${position.x}px`);
      element.style.setProperty("--spot-y", `${position.y}px`);

      const settled =
        Math.abs(targetX - position.x) < 0.5 &&
        Math.abs(targetY - position.y) < 0.5;
      if (!settled) frame = requestAnimationFrame(update);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    };

    const onPointerOut = (event: PointerEvent) => {
      // Left the window
      if (!event.relatedTarget) {
        pointer = null;
        schedule();
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerout", onPointerOut);
    // Content moves under a still pointer while scrolling
    window.addEventListener("scroll", schedule, { passive: true });

    cleanup = () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerout", onPointerOut);
      window.removeEventListener("scroll", schedule);
      if (frame) cancelAnimationFrame(frame);
      setCurrent(null);
    };
  });

  onBeforeUnmount(() => cleanup?.());
}
