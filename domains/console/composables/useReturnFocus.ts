import type { Ref } from "vue";

/**
 * Put the cursor back where it was when a dialog closes. Vuetify only does it
 * for dialogs that were opened by their own activator button.
 */
export function useReturnFocus(open: Ref<boolean>) {
  let previous: Element | null = null;

  watch(open, async (isOpen) => {
    if (isOpen) {
      previous = document.activeElement;
      return;
    }
    const target = previous;
    previous = null;
    await nextTick();
    if (target instanceof HTMLElement && target.isConnected) {
      target.focus({ preventScroll: true });
    }
  });
}
