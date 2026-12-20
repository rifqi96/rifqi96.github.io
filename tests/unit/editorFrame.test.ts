import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as vue from "vue";
import type { ContentSession } from "@/domains/console/composables/useContentSession";
import { useEditorFrame } from "@/domains/console/composables/useEditorFrame";

type Guard = (to: object, from: object) => boolean | Promise<boolean>;
let guard: Guard;

beforeEach(() => {
  for (const name of ["ref", "computed", "watch"] as const) {
    vi.stubGlobal(name, vue[name]);
  }
  vi.stubGlobal("onMounted", () => undefined);
  vi.stubGlobal("onBeforeUnmount", () => undefined);
  vi.stubGlobal("useRouter", () => ({
    beforeEach: (added: Guard) => {
      guard = added;
      return () => undefined;
    },
  }));
});
afterEach(() => vi.unstubAllGlobals());

/** A session that saves, or doesn't */
function makeSession(values: object = {}, saves = true) {
  const close = vi.fn(async () => saves);
  const session = vue.reactive({
    id: "1",
    isDirty: false,
    saveState: "idle",
    savedAt: null,
    hasDraft: false,
    status: "live",
    close,
    ...values,
  }) as unknown as ContentSession;
  return { session, close };
}

const page = (path: string, id?: string) => ({ path, params: { id } });

describe("leaving the editor", () => {
  it("saves and goes, without a question", async () => {
    const { session, close } = makeSession();
    const frame = useEditorFrame(session);
    expect(await guard(page("/blog"), page("/blog/post"))).toBe(true);
    expect(close).toHaveBeenCalledOnce();
    expect(frame.leaveOpen.value).toBe(false);
  });

  it("asks when saving fails, and does what is answered", async () => {
    const { session } = makeSession({}, false);
    const frame = useEditorFrame(session);

    const stay = frame.canLeave();
    await vi.waitFor(() => expect(frame.leaveOpen.value).toBe(true));
    frame.leaveOpen.value = false;
    expect(await stay).toBe(false);

    const leave = frame.canLeave();
    await vi.waitFor(() => expect(frame.leaveOpen.value).toBe(true));
    frame.answerLeave(true);
    expect(await leave).toBe(true);
  });

  it("asks about a conflict instead of overwriting the other draft", async () => {
    const { session, close } = makeSession({ saveState: "conflict" });
    const frame = useEditorFrame(session);
    frame.canLeave();
    await vi.waitFor(() => expect(frame.leaveOpen.value).toBe(true));
    expect(close).not.toHaveBeenCalled();
  });

  it("isn't leaving: a heading on the page, or a new item's address", () => {
    const { session, close } = makeSession();
    useEditorFrame(session);
    expect(guard(page("/blog/post"), page("/blog/post"))).toBe(true);
    expect(guard(page("/blog/1", "1"), page("/blog/new"))).toBe(true);
    expect(close).not.toHaveBeenCalled();
  });
});

describe("the state shown next to the buttons", () => {
  it("never says saved while it isn't", () => {
    const savedAt = new Date("2026-12-20T10:00:00Z");
    const { session } = makeSession({ hasDraft: true, savedAt });
    const { saveStatus } = useEditorFrame(session);
    expect(saveStatus.value).toMatch(/^Draft saved /);
    session.isDirty = true;
    expect(saveStatus.value).toBe("Saving…");
    session.saveState = "error";
    expect(saveStatus.value).toBe("Not saved yet. Trying again…");
    session.saveState = "conflict";
    expect(saveStatus.value).toBe("Not saved");
  });
});
