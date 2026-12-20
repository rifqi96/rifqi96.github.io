import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref, watch } from "vue";
import { useAutoSlug } from "@/domains/console/composables/useAutoSlug";

beforeEach(() => {
  vi.stubGlobal("watch", watch);
  return () => vi.unstubAllGlobals();
});

describe("useAutoSlug", () => {
  it("follows the title until the address is edited by hand", async () => {
    const form = ref({ title: "", slug: "" });
    useAutoSlug(form, { isPublished: () => false });
    form.value.title = "Hello world";
    await nextTick();
    expect(form.value.slug).toBe("hello-world");

    form.value.slug = "mine";
    form.value.title = "Hello again";
    await nextTick();
    expect(form.value.slug).toBe("mine");
  });

  it("stays once it was published, also after unpublishing", async () => {
    const form = ref({ title: "Hello", slug: "hello" });
    const isPublished = ref(true);
    useAutoSlug(form, { isPublished: () => isPublished.value });
    isPublished.value = false;
    form.value.title = "Hello world";
    await nextTick();
    expect(form.value.slug).toBe("hello");
  });

  it("fills an empty one when a live project gets its own page", async () => {
    const form = ref({ title: "Shop", slug: "" });
    const hasPage = ref(false);
    useAutoSlug(form, {
      isPublished: () => true,
      hasPage: () => hasPage.value,
    });
    form.value.title = "Web shop";
    await nextTick();
    expect(form.value.slug).toBe("");
    hasPage.value = true;
    await nextTick();
    expect(form.value.slug).toBe("web-shop");
  });
});
