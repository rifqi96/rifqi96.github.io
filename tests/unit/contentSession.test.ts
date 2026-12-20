import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as vue from "vue";
import type { ContentAdapter } from "@/domains/console/adapters/contentAdapter";
import { useContentSession } from "@/domains/console/composables/useContentSession";
import type { ContentDraft, ContentVersion } from "@/types/Content";
import type { Media } from "@/types/Media";

interface Row {
  id: string;
  is_published: boolean;
  updated_at: string;
  title: string;
  media_id?: string | null;
}

interface Values {
  title: string;
  media_id: string | null;
}

// An in-memory database with the rules of the real one
const { store, ConflictError } = vi.hoisted(() => {
  class ConflictError extends Error {}
  return {
    ConflictError,
    store: {
      rows: new Map<string, any>(),
      drafts: new Map<string, any>(),
      versions: [] as any[],
      failing: false,
      loseAnswer: false,
      saves: 0,
    },
  };
});

vi.mock("@/domains/console/services/media.service", () => ({
  mediaService: { getByIds: async () => [] },
}));
vi.mock("@/domains/console/services/draft.service", () => ({
  DraftConflictError: ConflictError,
  draftService: {
    getDraft: async (_type: string, id: string) =>
      (store.drafts.get(id) as ContentDraft) ?? null,
    saveDraft: async (
      _type: string,
      id: string,
      data: object,
      revision: number | null,
    ) => {
      if (store.failing) throw new Error("offline");
      if ((store.drafts.get(id)?.revision ?? null) !== revision) {
        throw new ConflictError();
      }
      const next = (revision ?? 0) + 1;
      store.saves++;
      store.drafts.set(id, {
        entity_id: id,
        data: JSON.parse(JSON.stringify(data)),
        revision: next,
        updated_at: "2026-12-20T10:00:00Z",
      });
      if (store.loseAnswer) {
        store.loseAnswer = false;
        throw new Error("connection reset");
      }
      return next;
    },
    deleteDraft: async (_type: string, id: string, revision: number) => {
      if (store.drafts.get(id)?.revision !== revision) {
        throw new ConflictError();
      }
      store.drafts.delete(id);
    },
    publish: async (_type: string, id: string, data: object) => {
      if (store.failing) throw new Error("offline");
      store.rows.set(id, {
        ...store.rows.get(id),
        ...data,
        is_published: true,
      });
      store.versions.unshift({ id: `v${store.versions.length}`, data });
      store.drafts.delete(id);
    },
    getVersions: async () => [...store.versions] as ContentVersion[],
  },
}));

const adapter: ContentAdapter<Row, Values, Values> = {
  type: "blog_post",
  load: async (id) => ({ row: { ...store.rows.get(id) } as Row, media: [] }),
  create: async () => {
    store.rows.set("new", {
      id: "new",
      is_published: false,
      updated_at: "",
      title: "Untitled",
    });
    return "new";
  },
  toForm: (data) => ({
    title: data?.title ?? "",
    media_id: data?.media_id ?? null,
  }),
  toData: (form) => ({ ...form, title: form.title.trim() }),
  getStatus: (row) => (row.is_published ? "live" : "draft"),
  check: (data) => [
    { label: "Title", ok: !!data.title, required: true, field: "title" },
  ],
  changeLabels: { title: { label: "Title" }, media_id: { label: "Cover" } },
  keepOnRestore: [],
};

const scopes: vue.EffectScope[] = [];
async function open(id: string | null) {
  const onCreated = vi.fn();
  const scope = vue.effectScope();
  scopes.push(scope);
  const session = scope.run(() =>
    useContentSession(adapter, { id, onCreated }),
  )!;
  await vi.advanceTimersByTimeAsync(0);
  return { session, onCreated };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  for (const name of ["ref", "shallowRef", "computed", "watch"] as const) {
    vi.stubGlobal(name, vue[name]);
  }
  vi.stubGlobal("onMounted", (hook: () => void) => hook());
  vi.stubGlobal("onBeforeUnmount", () => undefined);

  store.rows.clear();
  store.drafts.clear();
  store.versions = [];
  store.failing = false;
  store.loseAnswer = false;
  store.saves = 0;
  store.rows.set("1", {
    id: "1",
    is_published: true,
    updated_at: "",
    title: "Live",
  });
});

afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("useContentSession", () => {
  it("saves to the draft, never to the site", async () => {
    const { session } = await open("1");
    session.form.value.title = "Better";
    await vi.advanceTimersByTimeAsync(800);

    expect(store.drafts.get("1").data.title).toBe("Better");
    expect(store.rows.get("1").title).toBe("Live");
    expect(session.isDirty.value).toBe(false);
    expect(session.changes.value).toHaveLength(1);
  });

  it("waits for a pause, but not forever", async () => {
    const { session } = await open("1");
    for (let i = 0; i < 12; i++) {
      session.form.value.title += "x";
      await vi.advanceTimersByTimeAsync(500);
    }
    // 6 seconds of typing without a pause of 0.8 s
    expect(store.saves).toBe(1);
  });

  it("adds a new item with its first change only", async () => {
    const { session, onCreated } = await open(null);
    expect(await session.close()).toBe(true);
    expect(store.rows.has("new")).toBe(false);

    session.form.value.title = "First";
    await vi.advanceTimersByTimeAsync(800);
    session.form.value.title = "First post";
    await vi.advanceTimersByTimeAsync(800);
    expect(store.drafts.get("new").data.title).toBe("First post");
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(onCreated).toHaveBeenCalledWith("new");
  });

  it("opens with the draft instead of the published text", async () => {
    store.drafts.set("1", {
      entity_id: "1",
      data: { title: "Draft" },
      revision: 4,
      updated_at: "2026-12-20T10:00:00Z",
    });
    const { session } = await open("1");
    expect(session.form.value.title).toBe("Draft");
    expect(session.isDirty.value).toBe(false);
  });

  it("leaves no draft behind when the text is back as published", async () => {
    const { session } = await open("1");
    session.form.value.title = "Better";
    await session.flush();
    session.form.value.title = "Live";
    expect(await session.close()).toBe(true);
    expect(store.drafts.has("1")).toBe(false);
  });

  it("publishes the text of the click and keeps what is typed after", async () => {
    const { session } = await open("1");
    session.form.value.title = "Better";
    const publishing = session.publish();
    session.form.value.title = "Better still";
    expect(await publishing).toBe(true);

    expect(store.rows.get("1").title).toBe("Better");
    expect(session.form.value.title).toBe("Better still");
    await vi.advanceTimersByTimeAsync(800);
    expect(store.drafts.get("1").data.title).toBe("Better still");
    expect(store.rows.get("1").title).toBe("Better");
  });

  it("doesn't publish what isn't ready, nor what it couldn't save", async () => {
    const { session } = await open("1");
    session.form.value.title = " ";
    expect(await session.publish()).toBe(false);

    session.form.value.title = "Better";
    store.failing = true;
    expect(await session.publish()).toBe(false);
    expect(session.publishError.value).toContain("nothing was published");
    expect(store.rows.get("1").title).toBe("Live");
  });

  it("tries again after a failed save", async () => {
    const { session } = await open("1");
    store.failing = true;
    session.form.value.title = "Better";
    expect(await session.close()).toBe(false);
    expect(session.saveState.value).toBe("error");

    store.failing = false;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(store.drafts.get("1").data.title).toBe("Better");
    expect(session.saveState.value).toBe("idle");
  });

  it("stops at a newer draft from another tab, then keeps the chosen one", async () => {
    const { session: here } = await open("1");
    const { session: there } = await open("1");
    there.form.value.title = "From there";
    await there.flush();
    here.form.value.title = "From here";
    expect(await here.flush()).toBe(false);
    expect(here.saveState.value).toBe("conflict");
    expect(store.drafts.get("1").data.title).toBe("From there");

    await here.keepMine();
    expect(store.drafts.get("1").data.title).toBe("From here");
    expect(here.saveState.value).toBe("idle");
  });

  it("recognises its own save when the answer got lost", async () => {
    const { session } = await open("1");
    store.loseAnswer = true;
    session.form.value.title = "Better";
    await vi.advanceTimersByTimeAsync(800);
    expect(session.saveState.value).toBe("error");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(session.saveState.value).toBe("idle");
    expect(session.isDirty.value).toBe(false);
  });

  it("forgets files that go with the draft, so undo can't bring them back", async () => {
    const { session } = await open("1");
    const upload = (id: string) => {
      session.addUpload({ id } as Media);
      session.form.value.media_id = id;
    };
    upload("a");
    upload("b");
    await session.flush();
    expect(Object.keys(session.media.value)).toEqual(["a", "b"]);
    await session.publish();
    expect(Object.keys(session.media.value)).toEqual(["b"]);

    upload("c");
    await session.flush();
    await session.discard();
    expect(Object.keys(session.media.value)).toEqual(["b"]);
  });

  it("discards to the published text, and restores into the draft", async () => {
    const { session } = await open("1");
    session.form.value.title = "Better";
    await session.publish();
    session.form.value.title = "Worse";
    await session.flush();
    await session.discard();
    expect(session.form.value.title).toBe("Better");
    expect(store.drafts.has("1")).toBe(false);

    await session.restore({ id: "v", data: { title: "Old" }, created_at: "" });
    await session.flush();
    expect(store.drafts.get("1").data.title).toBe("Old");
    expect(store.rows.get("1").title).toBe("Better");
  });
});
