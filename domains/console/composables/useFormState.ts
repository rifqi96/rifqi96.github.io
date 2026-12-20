import type { Ref } from "vue";
import { mergeSaved, snapshot } from "@/domains/console/utils/formState";

/**
 * Values of an edit form, and whether they differ from what is saved.
 *
 * On submit call `markSubmitted`, and once the save is done `load` with the
 * saved values: text typed in between is kept and stays unsaved.
 */
export function useFormState<T extends object>(initial: T) {
  const form = ref(initial) as Ref<T>;
  const savedSnapshot = ref(snapshot(initial));
  const isDirty = computed(() => snapshot(form.value) !== savedSnapshot.value);
  let submitted: T | null = null;

  function markSubmitted() {
    submitted = JSON.parse(snapshot(form.value)) as T;
  }

  function load(saved: T) {
    savedSnapshot.value = snapshot(saved);
    form.value = mergeSaved(form.value, submitted, saved);
    submitted = null;
  }

  /**
   * For a page that closes after saving: leaving needs no warning. Wait for
   * it before navigating, so the save bar knows too.
   */
  function markSaved() {
    savedSnapshot.value = snapshot(form.value);
    submitted = null;
    return nextTick();
  }

  return { form, isDirty, markSubmitted, load, markSaved };
}
