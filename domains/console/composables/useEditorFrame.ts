import type { ContentSession } from "@/domains/console/composables/useContentSession";
import { formatTime } from "@/utils/date.util";

/**
 * What every frame around an editor does, in the console and on the live
 * page: says whether the draft is saved, and saves it before anyone leaves.
 */
export function useEditorFrame(session: ContentSession) {
  const justPublished = ref(false);
  watch(
    () => session.isDirty,
    (isDirty) => {
      if (isDirty) justPublished.value = false;
    },
  );

  const saveStatus = computed(() => {
    const { saveState, isDirty, savedAt, hasDraft } = session;
    if (saveState === "error") return "Not saved yet. Trying again…";
    if (saveState === "conflict") return "Not saved";
    if (saveState === "saving" || isDirty) return "Saving…";
    if (justPublished.value) {
      return session.status === "scheduled"
        ? "Scheduled"
        : "Published. It's on the site.";
    }
    return hasDraft && savedAt ? `Draft saved ${formatTime(savedAt)}` : "";
  });

  // Saving happens by itself; the shortcut is there for the habit

  function onKeydown(event: KeyboardEvent) {
    const isSave =
      (event.metaKey || event.ctrlKey) &&
      !event.shiftKey &&
      !event.altKey &&
      event.key.toLowerCase() === "s";
    if (!isSave) return;
    event.preventDefault();
    session.flush();
  }

  /** Closing or reloading the tab: the browser shows its own question */
  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (session.isDirty && !isLeaving) event.preventDefault();
  }

  /** Switching apps on a phone may end the page without another event */
  function onVisibilityChange() {
    if (document.visibilityState === "hidden") session.flush();
  }

  onMounted(() => {
    window.addEventListener("keydown", onKeydown);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("keydown", onKeydown);
    window.removeEventListener("beforeunload", onBeforeUnload);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  // Leaving the editor: save first, ask only if that fails

  const leaveOpen = ref(false);
  let resolveLeave: ((leave: boolean) => void) | null = null;
  /** Answered "Leave": the browser needn't ask again */
  let isLeaving = false;

  function answerLeave(leave: boolean) {
    leaveOpen.value = false;
    isLeaving = leave;
    resolveLeave?.(leave);
    resolveLeave = null;
  }
  watch(leaveOpen, (isOpen) => {
    if (!isOpen) answerLeave(isLeaving);
  });

  /** Save, and tell whether the editor may close */
  async function canLeave() {
    if (session.saveState !== "conflict" && (await session.close())) {
      return true;
    }
    resolveLeave?.(false);
    isLeaving = false;
    leaveOpen.value = true;
    return new Promise<boolean>((resolve) => {
      resolveLeave = resolve;
    });
  }

  const removeGuard = useRouter().beforeEach((to, from) => {
    // A link to a heading, or a new item that only got its address
    if (to.path === from.path) return true;
    if (session.id && to.params.id === session.id) return true;
    return canLeave();
  });
  onBeforeUnmount(removeGuard);

  return { saveStatus, justPublished, leaveOpen, answerLeave, canLeave };
}

/** Put the cursor in the field a check is about; false if it isn't here */
export async function goToField(field: string) {
  const element = document.getElementById(`field-${field}`);
  if (!element) return false;
  await nextTick();
  const target =
    element.querySelector<HTMLElement>(
      "[contenteditable='true'], input:not([hidden]), button",
    ) ?? element;
  target.focus();
  target.scrollIntoView({ block: "center" });
  return true;
}
