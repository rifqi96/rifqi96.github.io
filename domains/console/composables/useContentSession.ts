import type { Ref, UnwrapNestedRefs } from "vue";
import {
  PublishError,
  type ContentAdapter,
} from "@/domains/console/adapters/contentAdapter";
import {
  DraftConflictError,
  draftService,
} from "@/domains/console/services/draft.service";
import { mediaService } from "@/domains/console/services/media.service";
import { getChanges } from "@/domains/console/utils/contentChanges";
import { mergeSaved, snapshot } from "@/domains/console/utils/formState";
import type {
  ContentRow,
  ContentStatus,
  ContentVersion,
  MediaById,
} from "@/types/Content";
import type { Media } from "@/types/Media";

/** Save this long after the last change… */
const SAVE_DELAY = 800;
/** …and at least this often while typing goes on */
const MAX_SAVE_DELAY = 5_000;
const RETRY_DELAY = 5_000;

type SaveState = "idle" | "saving" | "error" | "conflict";

/**
 * Editing one post, project or work experience. What is typed is saved to a
 * draft by itself; the site only changes with `publish`. A new item (no id)
 * gets its row with the first change, so opening and leaving adds nothing.
 */
export function useContentSession<
  Row extends ContentRow,
  Data extends object,
  Form extends object,
>(
  adapter: ContentAdapter<Row, Data, Form>,
  options: {
    id: string | null;
    /** A new item was saved for the first time */
    onCreated: (id: string) => void;
  },
) {
  const id = ref(options.id);
  const form = ref(adapter.toForm(null)) as Ref<Form>;
  /** The item as it's saved on the site; null until a new one has a row */
  const row = shallowRef<Row | null>(null);
  const media = ref<MediaById>({});
  const loading = ref(!!options.id);
  const loadError = ref<string | null>(null);

  const data = computed(() => adapter.toData(form.value));
  const current = computed(() => snapshot(data.value));
  /** What the draft holds, or the row when there's no draft */
  const saved = ref(current.value);
  const isDirty = computed(() => current.value !== saved.value);
  const revision = ref<number | null>(null);
  const saveState = ref<SaveState>("idle");
  const savedAt = ref<Date | null>(null);

  const publishedData = computed(() =>
    adapter.toData(adapter.toForm(row.value)),
  );
  const isPublished = computed(() => !!row.value?.is_published);
  const status = computed<ContentStatus>(() =>
    row.value ? adapter.getStatus(row.value) : "draft",
  );
  /** What publishing would change on the site */
  const changes = computed(() =>
    isPublished.value
      ? getChanges(publishedData.value, data.value, adapter.changeLabels)
      : [],
  );
  const checks = computed(() => adapter.check(data.value));
  const blockers = computed(() =>
    checks.value.filter((check) => check.required && !check.ok),
  );

  // Files

  /**
   * Covers, logos and gallery images added to this draft. The draft keeps the
   * list, so files that end up unused are deleted when it's published.
   */
  let uploads: string[] = [];
  function addUpload(item: Media) {
    uploads = [...uploads, item.id];
    addMedia([item]);
  }

  function addMedia(items: Media[]) {
    media.value = {
      ...media.value,
      ...Object.fromEntries(items.map((item) => [item.id, item])),
    };
  }

  /** The files a row, draft or version refers to */
  function getMediaIds(content: object) {
    const source = content as {
      media_id?: string | null;
      company_logo_media_id?: string | null;
      gallery?: { media_id: string }[];
    };
    const ids = [
      source.media_id,
      source.company_logo_media_id,
      ...(source.gallery ?? []).map((item) => item.media_id),
    ].filter((item): item is string => !!item);
    return [...new Set(ids)];
  }

  /** Load the files a draft or version refers to and the row doesn't */
  async function loadMedia(content: object) {
    const missing = getMediaIds(content).filter((item) => !media.value[item]);
    addMedia(await mediaService.getByIds(missing));
  }

  /**
   * The draft is gone, and so may be the files only it referred to: keep the
   * ones still in use, so removing the others can't be undone any more.
   */
  function forgetUnusedMedia() {
    const used = new Set([
      ...getMediaIds(publishedData.value),
      ...getMediaIds(data.value),
    ]);
    media.value = Object.fromEntries(
      Object.entries(media.value).filter(([mediaId]) => used.has(mediaId)),
    );
  }

  // Loading

  async function fetchItem(itemId: string) {
    const [item, draft] = await Promise.all([
      adapter.load(itemId),
      draftService.getDraft(adapter.type, itemId),
    ]);
    addMedia(item.media);
    if (draft) await loadMedia(draft.data);
    return { row: item.row, draft };
  }

  async function load() {
    if (!id.value) return;
    loading.value = true;
    loadError.value = null;
    try {
      const { row: loaded, draft } = await fetchItem(id.value);
      row.value = loaded;
      revision.value = draft?.revision ?? null;
      savedAt.value = draft ? new Date(draft.updated_at) : null;
      uploads = (draft?.data.uploads as string[] | undefined) ?? [];
      form.value = adapter.toForm((draft?.data as Partial<Row>) ?? loaded);
      saved.value = current.value;
      saveState.value = "idle";
      await dropEmptyDraft();
    } catch (err) {
      console.error("Error loading content:", err);
      loadError.value = "Couldn't load this. Check your connection.";
    } finally {
      loading.value = false;
    }
  }

  // Saving. One request at a time: a later save needs the revision of the
  // one before it.

  let queue: Promise<unknown> = Promise.resolve();
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let waitingSince = 0;
  function clearTimer() {
    clearTimeout(timer);
    timer = undefined;
    waitingSince = 0;
  }
  function schedule(delay = SAVE_DELAY) {
    const now = Date.now();
    waitingSince ||= now;
    const latest = waitingSince + MAX_SAVE_DELAY - now;
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        clearTimer();
        enqueue(saveDraft);
      },
      Math.max(0, Math.min(delay, latest)),
    );
  }

  let isAnnounced = !!options.id;

  /** Our own save whose answer got lost also looks like a conflict */
  async function adoptOwnDraft(itemId: string, content: string) {
    const draft = await draftService.getDraft(adapter.type, itemId);
    if (!draft) return false;
    const stored = adapter.toData(adapter.toForm(draft.data as Partial<Row>));
    if (snapshot(stored) !== content) return false;
    revision.value = draft.revision;
    return true;
  }

  /** A draft equal to what is published: nothing to keep */
  async function dropEmptyDraft() {
    if (!id.value || revision.value === null || !isPublished.value) return;
    if (current.value !== snapshot(publishedData.value)) return;
    try {
      await draftService.deleteDraft(adapter.type, id.value, revision.value);
      revision.value = null;
      savedAt.value = null;
      uploads = [];
      forgetUnusedMedia();
    } catch (err) {
      console.error("Error dropping an empty draft:", err);
    }
  }

  async function saveDraft() {
    if (!isDirty.value || saveState.value === "conflict") return;
    const values = data.value;
    const content = current.value;
    saveState.value = "saving";
    try {
      if (!row.value) {
        id.value ??= await adapter.create();
        row.value = (await adapter.load(id.value)).row;
      }
      const itemId = row.value.id;
      try {
        revision.value = await draftService.saveDraft(
          adapter.type,
          itemId,
          { ...values, uploads },
          revision.value,
        );
      } catch (err) {
        if (!(err instanceof DraftConflictError)) throw err;
        if (!(await adoptOwnDraft(itemId, content))) throw err;
      }
      saved.value = content;
      savedAt.value = new Date();
      saveState.value = "idle";
      if (!isAnnounced) options.onCreated(itemId);
      isAnnounced = true;
      if (isDirty.value) schedule();
    } catch (err) {
      if (err instanceof DraftConflictError) {
        saveState.value = "conflict";
        return;
      }
      console.error("Error saving the draft:", err);
      saveState.value = "error";
      schedule(RETRY_DELAY);
    }
  }

  /** Save now; tells whether everything is saved */
  async function flush() {
    clearTimer();
    do {
      await enqueue(saveDraft);
    } while (isDirty.value && saveState.value === "idle");
    return !isDirty.value;
  }

  /** Before leaving: save, and tell whether it's safe to go */
  async function close() {
    if (!(await flush())) return false;
    await enqueue(dropEmptyDraft);
    return true;
  }

  watch(current, () => {
    if (isDirty.value && saveState.value !== "conflict") schedule();
  });

  // The draft changed in another tab: choose one of the two

  async function keepMine() {
    await enqueue(async () => {
      if (!id.value) return;
      const draft = await draftService.getDraft(adapter.type, id.value);
      revision.value = draft?.revision ?? null;
      saveState.value = "idle";
      await saveDraft();
    });
  }

  // Publishing

  const publishing = ref(false);
  const publishError = ref<string | null>(null);
  watch(current, () => (publishError.value = null));

  async function reload(submitted: Form) {
    if (!id.value) return;
    const { row: loaded } = await fetchItem(id.value);
    row.value = loaded;
    revision.value = null;
    savedAt.value = null;
    uploads = [];
    const published = adapter.toForm(loaded);
    saved.value = snapshot(adapter.toData(published));
    // What was typed in the meantime stays, as the next draft
    form.value = mergeSaved(form.value, submitted, published);
    forgetUnusedMedia();
    if (isDirty.value) schedule();
  }

  /** Put the draft on the site; tells whether it worked */
  async function publish() {
    if (publishing.value || blockers.value.length) return false;
    let isOnSite = false;
    publishing.value = true;
    publishError.value = null;
    try {
      const submitted = JSON.parse(JSON.stringify(form.value)) as Form;
      let values = data.value;
      // Saves the draft first, so nothing is lost if publishing fails
      if (!(await flush()) || !id.value) {
        publishError.value =
          saveState.value === "conflict"
            ? "The draft was changed in another tab."
            : "Couldn't save the draft, so nothing was published.";
        return false;
      }
      const itemId = id.value;
      values = (await adapter.prepare?.(values, itemId)) ?? values;
      await enqueue(async () => {
        await draftService.publish(adapter.type, itemId, values);
        isOnSite = true;
        await reload(submitted);
      });
      await loadVersions();
      return true;
    } catch (err) {
      console.error("Error publishing:", err);
      publishError.value =
        err instanceof PublishError
          ? err.message
          : isOnSite
            ? "Published, but this page couldn't refresh. Reload it."
            : "Couldn't publish. Your draft is safe; try again.";
      return false;
    } finally {
      publishing.value = false;
    }
  }

  /** Drop the draft and go back to what is published */
  async function discard() {
    clearTimer();
    await enqueue(async () => {
      if (!id.value || !row.value) return;
      const draft = await draftService.getDraft(adapter.type, id.value);
      if (draft) {
        await draftService.deleteDraft(adapter.type, id.value, draft.revision);
      }
      revision.value = null;
      savedAt.value = null;
      uploads = [];
      form.value = adapter.toForm(row.value);
      saved.value = current.value;
      saveState.value = "idle";
      forgetUnusedMedia();
    });
  }

  /** Off the site; the text stays */
  async function unpublish() {
    await flush();
    if (!id.value || !row.value) return;
    await draftService.unpublish(adapter.type, id.value);
    row.value = { ...row.value, is_published: false };
  }

  async function remove() {
    clearTimer();
    await enqueue(async () => {
      if (id.value) await draftService.deleteItem(adapter.type, id.value);
      saved.value = current.value;
    });
  }

  // History

  const versions = ref<ContentVersion[]>([]);
  async function loadVersions() {
    if (!id.value) return;
    try {
      versions.value = await draftService.getVersions(adapter.type, id.value);
    } catch (err) {
      // The editor works without it
      console.error("Error loading the history:", err);
    }
  }

  /** Copy an older version into the draft; nothing is published */
  async function restore(version: ContentVersion) {
    await loadMedia(version.data);
    const kept = Object.fromEntries(
      adapter.keepOnRestore.map((key) => [key, data.value[key]]),
    );
    form.value = adapter.toForm({ ...version.data, ...kept } as Partial<Row>);
  }

  onMounted(async () => {
    await load();
    await loadVersions();
  });
  onBeforeUnmount(clearTimer);

  return {
    id,
    form,
    row,
    media,
    addUpload,
    data,
    loading,
    loadError,
    load,
    isDirty,
    hasDraft: computed(() => revision.value !== null),
    saveState,
    savedAt,
    flush,
    close,
    keepMine,
    status,
    isPublished,
    changes,
    checks,
    blockers,
    publishing,
    publishError,
    publish,
    discard,
    unpublish,
    remove,
    versions,
    restore,
  };
}

/** A `reactive` session without its types: what the editor's frame uses */
export type ContentSession = UnwrapNestedRefs<
  ReturnType<typeof useContentSession<any, any, any>>
>;
