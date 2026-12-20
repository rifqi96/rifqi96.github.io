import type { Ref } from "vue";
import type { RewriteSelection } from "@/types/Ai";

/** What the rewrite needs from ContentEditor */
interface RewritableEditor {
  getSelection: () => {
    from: number;
    to: number;
    text: string;
    before: string;
    after: string;
  } | null;
  replaceRange: (from: number, to: number, html: string) => void;
}

/**
 * "Rewrite selection" in a form with a description textarea and a
 * ContentEditor: remembers what is selected, opens AiRewriteDialog with it
 * and puts the replacement back in the same place.
 */
export function useTextRewrite(
  form: Ref<{ description: string }>,
  contentEditor: Ref<RewritableEditor | null>,
) {
  const descriptionRange = ref<{ start: number; end: number } | null>(null);
  const contentHasSelection = ref(false);
  const rewriteOpen = ref(false);
  const rewriteSelection = ref<RewriteSelection | null>(null);
  let contentRange: { from: number; to: number } | null = null;

  function trackDescriptionSelection(event: Event) {
    // The listeners sit on the whole field: ignore events from its buttons
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    const textarea = event.target;
    descriptionRange.value =
      textarea.selectionEnd > textarea.selectionStart
        ? { start: textarea.selectionStart, end: textarea.selectionEnd }
        : null;
  }

  function rewriteDescription() {
    const range = descriptionRange.value;
    if (!range) return;
    const text = form.value.description;
    rewriteSelection.value = {
      field: "description",
      text: text.slice(range.start, range.end),
      before: text.slice(0, range.start),
      after: text.slice(range.end),
    };
    contentRange = null;
    rewriteOpen.value = true;
  }

  function rewriteContent() {
    const selection = contentEditor.value?.getSelection();
    if (!selection) return;
    contentRange = { from: selection.from, to: selection.to };
    rewriteSelection.value = {
      field: "content",
      text: selection.text,
      before: selection.before,
      after: selection.after,
    };
    rewriteOpen.value = true;
  }

  function applyRewrite(replacement: string) {
    const selection = rewriteSelection.value;
    if (!selection) return;
    if (selection.field === "description" && descriptionRange.value) {
      const { start, end } = descriptionRange.value;
      const text = form.value.description;
      form.value.description =
        text.slice(0, start) + replacement + text.slice(end);
      descriptionRange.value = null;
    } else if (selection.field === "content" && contentRange) {
      contentEditor.value?.replaceRange(
        contentRange.from,
        contentRange.to,
        replacement,
      );
      contentRange = null;
    }
  }

  return {
    descriptionRange,
    contentHasSelection,
    rewriteOpen,
    rewriteSelection,
    trackDescriptionSelection,
    rewriteDescription,
    rewriteContent,
    applyRewrite,
  };
}
