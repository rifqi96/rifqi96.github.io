<script setup lang="ts">
import type { Editor as CoreEditor } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import {
  BubbleMenu,
  EditorContent,
  FloatingMenu,
  useEditor,
  type Editor,
} from "@tiptap/vue-3";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { useDisplay } from "vuetify";
import LinkForm from "@/domains/console/components/LinkForm.vue";
import MediaPicker from "@/domains/console/components/MediaPicker.vue";
import { mediaService } from "@/domains/console/services/media.service";
import { findSlash, type SlashQuery } from "@/domains/console/utils/textEditor";
import type { Media } from "@/types/Media";

/**
 * Rich text for a project's detail page or a blog post: paragraphs, h2/h3,
 * lists, quotes, code and links, plus images and code blocks for posts. Kept
 * to what the public pages style (`.rr-prose`) and the AI writer produces.
 *
 * Looks like the page itself. Formatting opens at the selection, blocks are
 * added with "/" or the plus button; on a phone both sit above the keyboard.
 */
const props = defineProps<{
  modelValue: string;
  /** What the text is, for screen readers */
  label: string;
  /** "post" adds images (uploaded as they're added) and code blocks */
  variant?: "project" | "post";
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  /** "Rewrite with AI" on the selection: read it with getSelection */
  (event: "rewrite"): void;
  /** "Draft with AI" from the block menu */
  (event: "write"): void;
}>();

/** Whether a range has an image: "Rewrite selection" would drop it */
const hasImage = (doc: ProseMirrorNode, from: number, to: number) => {
  let found = false;
  doc.nodesBetween(from, to, (node) => {
    if (node.type.name === "image") found = true;
    return !found;
  });
  return found;
};

/** An empty document is stored as "" rather than "<p></p>" */
const toValue = (html: string) => (html === "<p></p>" ? "" : html);

const isPost = props.variant === "post";
const { smAndDown: isPhone } = useDisplay();

// Images (posts): added with the button, by pasting or by dropping a file
const IMAGE_FOLDER = "blog";
const fileInput = ref<HTMLInputElement | null>(null);
const uploading = ref(false);
const imageError = ref<string | null>(null);
/** The selected image, to edit its description */
const selectedImage = ref<{ pos: number; alt: string } | null>(null);

const imageFiles = (files?: FileList | null) =>
  Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));

/**
 * Insert an image at a position (default: the cursor) and return where it
 * ends. The cursor goes below it: an image that stays selected would be
 * replaced by the next key press.
 */
function insertImage(media: Media, position?: number) {
  const instance = editor.value;
  if (!instance) return position;
  const { doc, selection } = instance.state;
  instance.commands.insertContentAt(
    Math.min(position ?? selection.to, doc.content.size),
    { type: "image", attrs: { src: mediaService.getPublicUrl(media) } },
  );

  // Right after the image, or already at the start of the text below it
  const end = instance.state.selection.to;
  const after = instance.state.doc.resolve(end);
  if (!after.parent.inlineContent && !after.nodeAfter) {
    instance.commands.insertContentAt(end, { type: "paragraph" });
  }
  instance.commands.command(({ tr }) => {
    tr.setSelection(TextSelection.near(tr.doc.resolve(end)));
    return true;
  });
  return end;
}

/** Upload images and insert them at a position (default: the cursor) */
async function addImages(files: File[], position?: number) {
  uploading.value = true;
  imageError.value = null;
  try {
    let target = position;
    for (const file of files) {
      const media = await mediaService.upload({ file, folder: IMAGE_FOLDER });
      target = insertImage(media, target);
    }
  } catch (err) {
    console.error("Error uploading image:", err);
    imageError.value = "Couldn't upload the image. Try again.";
  } finally {
    uploading.value = false;
  }
}

/** Choosing an image that was uploaded before */
const picking = ref(false);
watch(picking, async (isOpen) => {
  if (isOpen) return;
  await nextTick();
  // Through the editor, which knows the cursor is below the new image now
  editor.value?.view.focus();
});

function onFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = imageFiles(input.files);
  input.value = "";
  if (files.length) addImages(files);
}

function updateAlt(alt: string) {
  const image = selectedImage.value;
  if (!image) return;
  // Changing a node drops its selection: select it again
  editor.value
    ?.chain()
    .setNodeSelection(image.pos)
    .updateAttributes("image", { alt: alt || null })
    .setNodeSelection(image.pos)
    .run();
}

const editor = useEditor({
  content: props.modelValue || "",
  extensions: [
    StarterKit.configure({ heading: { levels: [2, 3] } }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
    }),
    Placeholder.configure({
      placeholder: ({ node, editor: instance }) => {
        if (node.type.name !== "paragraph") return "";
        return instance.isEmpty
          ? "Start writing, or type / to add a heading, list or quote"
          : "Type / to add a block";
      },
    }),
    ...(isPost
      ? [Image.configure({ HTMLAttributes: { loading: "lazy" } })]
      : []),
  ],
  editorProps: {
    attributes: {
      role: "textbox",
      "aria-multiline": "true",
      "aria-label": props.label,
    },
    handleKeyDown: (_view, event) => onEditorKeydown(event),
    handlePaste: (_view, event) => {
      const files = isPost ? imageFiles(event.clipboardData?.files) : [];
      if (!files.length) return false;
      addImages(files);
      return true;
    },
    handleDrop: (view, event) => {
      const files = isPost ? imageFiles(event.dataTransfer?.files) : [];
      if (!files.length) return false;
      event.preventDefault();
      addImages(
        files,
        view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos,
      );
      return true;
    },
  },
  onUpdate: ({ editor: instance }) => {
    emit("update:modelValue", toValue(instance.getHTML()));
  },
  onTransaction: ({ editor: instance }) => updateSlash(instance as Editor),
  onSelectionUpdate: ({ editor: instance }) => {
    const { from } = instance.state.selection;
    linkOpen.value = false;
    const node = instance.state.doc.nodeAt(from);
    selectedImage.value =
      instance.isActive("image") && node?.type.name === "image"
        ? { pos: from, alt: node.attrs.alt ?? "" }
        : null;
  },
});

// Outside changes (loading the project, inserting an AI draft)
watch(
  () => props.modelValue,
  (value) => {
    const instance = editor.value;
    if (!instance || toValue(instance.getHTML()) === (value || "")) return;
    instance.commands.setContent(value || "", false);
  },
);

onBeforeUnmount(() => editor.value?.destroy());

const isActive = (name: string, attributes?: Record<string, unknown>) =>
  editor.value?.isActive(name, attributes) ?? false;

const run = (command: (chain: any) => any) => {
  if (!editor.value) return;
  command(editor.value.chain().focus()).run();
};

// Formatting of the selection

const linkOpen = ref(false);
const linkHref = computed(
  () => (editor.value?.getAttributes("link").href as string | undefined) ?? "",
);

function applyLink(href: string) {
  linkOpen.value = false;
  run((chain) => {
    const target = chain.extendMarkRange("link");
    // Nothing selected and no link here: the address is its own text
    return editor.value?.state.selection.empty && !linkHref.value
      ? target.insertContent({
          type: "text",
          text: href,
          marks: [{ type: "link", attrs: { href } }],
        })
      : target.setLink({ href });
  });
}

function removeLink() {
  linkOpen.value = false;
  run((chain) => chain.extendMarkRange("link").unsetLink());
}

function closeLink() {
  linkOpen.value = false;
  editor.value?.commands.focus();
}

const isRewritable = computed(() => {
  const selection = editor.value?.state.selection;
  const doc = editor.value?.state.doc;
  return (
    !!selection &&
    !!doc &&
    !selection.empty &&
    !hasImage(doc, selection.from, selection.to)
  );
});

const tools = computed(() => [
  {
    icon: "mdi-format-bold",
    label: "Bold",
    active: isActive("bold"),
    action: () => run((chain) => chain.toggleBold()),
  },
  {
    icon: "mdi-format-italic",
    label: "Italic",
    active: isActive("italic"),
    action: () => run((chain) => chain.toggleItalic()),
  },
  {
    icon: "mdi-code-tags",
    label: "Code",
    active: isActive("code"),
    action: () => run((chain) => chain.toggleCode()),
  },
  {
    icon: "mdi-format-header-2",
    label: "Heading",
    active: isActive("heading", { level: 2 }),
    action: () => run((chain) => chain.toggleHeading({ level: 2 })),
  },
  {
    icon: "mdi-format-header-3",
    label: "Subheading",
    active: isActive("heading", { level: 3 }),
    action: () => run((chain) => chain.toggleHeading({ level: 3 })),
  },
  {
    icon: "mdi-format-quote-close",
    label: "Quote",
    active: isActive("blockquote"),
    action: () => run((chain) => chain.toggleBlockquote()),
  },
  {
    icon: "mdi-link-variant",
    label: "Link",
    active: isActive("link"),
    action: () => (linkOpen.value = true),
  },
]);
/** A phone has no room for all of them */
const phoneTools = computed(() =>
  tools.value.filter((tool) =>
    ["Bold", "Heading", "Link"].includes(tool.label),
  ),
);

/** With text selected, or with the cursor in a link to change it */
const showTextMenu = ({ editor: instance }: { editor: CoreEditor }) =>
  !isPhone.value &&
  !instance.isActive("image") &&
  !instance.isActive("codeBlock") &&
  (!instance.state.selection.empty || instance.isActive("link"));

// Adding blocks: "/" and the plus button open the same menu

interface Block {
  icon: string;
  label: string;
  /** What it's for, or how to get it by typing */
  hint: string;
  keywords: string;
  insert: () => void;
}

const blocks: Block[] = [
  {
    icon: "mdi-format-header-2",
    label: "Heading",
    hint: "##",
    keywords: "h2 title section",
    insert: () => run((chain) => chain.setHeading({ level: 2 })),
  },
  {
    icon: "mdi-format-header-3",
    label: "Subheading",
    hint: "###",
    keywords: "h3 title",
    insert: () => run((chain) => chain.setHeading({ level: 3 })),
  },
  ...(isPost
    ? [
        {
          icon: "mdi-image-plus",
          label: "Image",
          hint: "Drop or paste one",
          keywords: "photo picture upload",
          insert: () => fileInput.value?.click(),
        },
        {
          icon: "mdi-image-multiple-outline",
          label: "Image from media",
          hint: "Uploaded before",
          keywords: "photo picture library",
          insert: () => (picking.value = true),
        },
        {
          icon: "mdi-code-braces",
          label: "Code block",
          hint: "```",
          keywords: "pre snippet",
          insert: () => run((chain) => chain.setCodeBlock()),
        },
      ]
    : []),
  {
    icon: "mdi-format-list-bulleted",
    label: "Bulleted list",
    hint: "-",
    keywords: "ul unordered points",
    insert: () => run((chain) => chain.toggleBulletList()),
  },
  {
    icon: "mdi-format-list-numbered",
    label: "Numbered list",
    hint: "1.",
    keywords: "ol ordered steps",
    insert: () => run((chain) => chain.toggleOrderedList()),
  },
  {
    icon: "mdi-format-quote-close",
    label: "Quote",
    hint: ">",
    keywords: "blockquote",
    insert: () => run((chain) => chain.setBlockquote()),
  },
  {
    icon: "mdi-creation",
    label: "Draft with AI",
    hint: "From your notes",
    keywords: "ai write generate",
    insert: () => emit("write"),
  },
];

const root = ref<HTMLElement | null>(null);
const slash = ref<SlashQuery | null>(null);
const slashPlace = ref<Record<string, string>>({});
const slashIndex = ref(0);
/** Closed with Escape: stays closed for this "/" */
let dismissedAt: number | null = null;

const matchingBlocks = computed(() => {
  const query = slash.value?.query.toLowerCase() ?? "";
  return blocks.filter((block) =>
    `${block.label} ${block.keywords}`
      .toLowerCase()
      .split(" ")
      .some((word) => word.startsWith(query)),
  );
});
const isSlashOpen = computed(
  () => !!slash.value && matchingBlocks.value.length > 0,
);
const activeBlock = computed(() =>
  isSlashOpen.value ? matchingBlocks.value[slashIndex.value] : undefined,
);

const SLASH_MENU_HEIGHT = 320;

function updateSlash(instance: Editor) {
  const found = instance.isFocused ? findSlash(instance.state) : null;
  if (!found) dismissedAt = null;
  const next = found && found.from !== dismissedAt ? found : null;
  if (next?.query !== slash.value?.query) slashIndex.value = 0;
  slash.value = next;
  if (!next || !root.value) return;

  const cursor = instance.view.coordsAtPos(next.from);
  const box = root.value.getBoundingClientRect();
  const isLow = cursor.bottom + SLASH_MENU_HEIGHT > window.innerHeight;
  slashPlace.value = {
    left: `${Math.max(0, Math.min(cursor.left - box.left, box.width - 300))}px`,
    ...(isLow && cursor.top > SLASH_MENU_HEIGHT
      ? { bottom: `${box.bottom - cursor.top + 6}px` }
      : { top: `${cursor.bottom - box.top + 6}px` }),
  };
}

function insertBlock(block: Block) {
  const range = slash.value;
  if (range) run((chain) => chain.deleteRange(range));
  slash.value = null;
  block.insert();
}

/** Same as typing "/" where the cursor is */
const openBlocks = () => {
  const { parent, parentOffset } = editor.value?.state.selection.$from ?? {};
  const needsSpace = !!parentOffset && !!parent?.textContent;
  run((chain) => chain.insertContent(needsSpace ? " /" : "/"));
};

function onEditorKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    // With nothing to link, ⌘K opens the console's search
    if (editor.value?.state.selection.empty && !linkHref.value) return false;
    event.preventDefault();
    linkOpen.value = true;
    return true;
  }
  if (!isSlashOpen.value || event.isComposing) return false;
  const count = matchingBlocks.value.length;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const step = event.key === "ArrowDown" ? 1 : -1;
    slashIndex.value = (slashIndex.value + step + count) % count;
    nextTick(
      () =>
        root.value
          ?.querySelector(".slash-item.is-current")
          ?.scrollIntoView({ block: "nearest" }),
    );
    return true;
  }
  if (event.key === "Enter" || event.key === "Tab") {
    if (activeBlock.value) insertBlock(activeBlock.value);
    return true;
  }
  if (event.key === "Escape") {
    dismissedAt = slash.value?.from ?? null;
    slash.value = null;
    return true;
  }
  return false;
}

// The phone's toolbar: shown while writing, right above the keyboard

const hasFocus = ref(false);
const keyboardHeight = ref(0);

function onFocusOut(event: FocusEvent) {
  hasFocus.value = !!root.value?.contains(event.relatedTarget as Node | null);
  if (!hasFocus.value) slash.value = null;
}

function updateKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  keyboardHeight.value = Math.max(
    0,
    window.innerHeight - viewport.height - viewport.offsetTop,
  );
}
onMounted(() => {
  window.visualViewport?.addEventListener("resize", updateKeyboard);
  window.visualViewport?.addEventListener("scroll", updateKeyboard);
  // Turning the phone changes both heights, one after the other
  window.addEventListener("resize", updateKeyboard);
});
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener("resize", updateKeyboard);
  window.visualViewport?.removeEventListener("scroll", updateKeyboard);
  window.removeEventListener("resize", updateKeyboard);
});

/** The selected text with some context around it (for "Rewrite selection") */
const getSelection = () => {
  const instance = editor.value;
  if (!instance || instance.state.selection.empty) return null;
  const { from, to } = instance.state.selection;
  const doc = instance.state.doc;
  if (hasImage(doc, from, to)) return null;
  return {
    from,
    to,
    text: doc.textBetween(from, to, "\n\n"),
    before: doc.textBetween(Math.max(0, from - 600), from, "\n\n"),
    after: doc.textBetween(to, Math.min(doc.content.size, to + 600), "\n\n"),
  };
};

/** Replace a range (from getSelection) with HTML */
const replaceRange = (from: number, to: number, html: string) => {
  editor.value
    ?.chain()
    .focus()
    .insertContentAt({ from, to }, html, {
      parseOptions: { preserveWhitespace: false },
    })
    .run();
};

defineExpose({
  getSelection,
  replaceRange,
  focus: () => {
    editor.value?.commands.focus("start");
    // The command waits for the next frame; keys typed until then would still
    // go to the field before
    editor.value?.view.focus();
  },
  undo: () => run((chain) => chain.undo()),
  redo: () => run((chain) => chain.redo()),
  canUndo: computed(() => editor.value?.can().undo() ?? false),
  canRedo: computed(() => editor.value?.can().redo() ?? false),
});
</script>

<template>
  <div
    id="field-content"
    ref="root"
    class="content-editor"
    @focusin="hasFocus = true"
    @focusout="onFocusOut"
  >
    <input
      v-if="isPost"
      ref="fileInput"
      type="file"
      accept="image/*"
      multiple
      hidden
      @change="onFilesPicked"
    />
    <MediaPicker
      v-if="isPost"
      v-model="picking"
      @pick="(media) => insertImage(media)"
    />

    <template v-if="editor">
      <!-- Opens at the selected text -->
      <BubbleMenu
        :editor="editor"
        plugin-key="textMenu"
        :update-delay="100"
        :should-show="showTextMenu"
        :tippy-options="{ maxWidth: 'none', duration: 100 }"
      >
        <div class="text-menu" role="toolbar" aria-label="Formatting">
          <LinkForm
            v-if="linkOpen"
            :href="linkHref"
            @apply="applyLink"
            @remove="removeLink"
            @cancel="closeLink"
          />
          <template v-else>
            <button
              v-for="tool in tools"
              :key="tool.label"
              type="button"
              :title="tool.label"
              :aria-label="tool.label"
              :aria-pressed="tool.active"
              @mousedown.prevent
              @click="tool.action"
            >
              <v-icon :icon="tool.icon" size="20" />
            </button>
            <button
              v-if="isRewritable"
              type="button"
              class="text-menu-ai"
              @mousedown.prevent
              @click="emit('rewrite')"
            >
              <v-icon icon="mdi-creation" size="18" />
              Rewrite with AI
            </button>
          </template>
        </div>
      </BubbleMenu>

      <!-- Opens at the selected image -->
      <BubbleMenu
        v-if="isPost"
        :editor="editor"
        plugin-key="imageMenu"
        :should-show="({ editor: instance }) => instance.isActive('image')"
        :tippy-options="{ placement: 'bottom', maxWidth: 'none' }"
      >
        <v-card v-if="selectedImage" class="image-menu pa-3" elevation="4">
          <v-text-field
            :model-value="selectedImage.alt"
            label="Image description"
            hint="What it shows, for readers who can't see it"
            persistent-hint
            density="compact"
            @update:model-value="updateAlt"
            @keydown.enter.prevent
          />
        </v-card>
      </BubbleMenu>

      <!-- Next to an empty line. The menu takes itself out of the page while
           it's hidden; the box around it stays, so it can be swapped out. -->
      <div v-if="!isPhone">
        <FloatingMenu
          :editor="editor"
          :tippy-options="{ placement: 'left', duration: 100 }"
        >
          <button
            type="button"
            class="add-block"
            title="Add a block"
            aria-label="Add a block"
            @mousedown.prevent
            @click="openBlocks"
          >
            <v-icon icon="mdi-plus" size="20" />
          </button>
        </FloatingMenu>
      </div>
    </template>

    <EditorContent :editor="editor" class="content-body rr-prose" />

    <div
      v-if="isSlashOpen"
      class="slash-menu"
      :style="slashPlace"
      role="listbox"
      aria-label="Add a block"
    >
      <div
        v-for="(block, index) in matchingBlocks"
        :key="block.label"
        class="slash-item"
        :class="{ 'is-current': index === slashIndex }"
        role="option"
        :aria-selected="index === slashIndex"
        @mousedown.prevent
        @mousemove="slashIndex = index"
        @click="insertBlock(block)"
      >
        <v-icon :icon="block.icon" size="20" />
        <span>{{ block.label }}</span>
        <span class="slash-hint">{{ block.hint }}</span>
      </div>
    </div>
    <!-- The focus stays in the text: say what Enter would add -->
    <p class="rr-visually-hidden" role="status">
      {{
        activeBlock
          ? `${activeBlock.label}, ${slashIndex + 1} of ${
              matchingBlocks.length
            }`
          : ""
      }}
    </p>

    <p v-if="uploading" class="content-note" role="status">
      <v-progress-circular indeterminate size="16" width="2" class="mr-2" />
      Uploading the image…
    </p>
    <v-alert
      v-if="imageError"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-3"
      closable
      role="alert"
      @click:close="imageError = null"
    >
      {{ imageError }}
    </v-alert>

    <div
      v-if="isPhone && hasFocus"
      class="phone-bar"
      role="toolbar"
      aria-label="Formatting"
      :style="{ bottom: `${keyboardHeight}px` }"
    >
      <LinkForm
        v-if="linkOpen"
        class="phone-link"
        :href="linkHref"
        @apply="applyLink"
        @remove="removeLink"
        @cancel="closeLink"
      />
      <template v-else>
        <button
          type="button"
          class="phone-add"
          aria-label="Add a block"
          @mousedown.prevent
          @click="openBlocks"
        >
          <v-icon icon="mdi-plus" size="22" />
        </button>
        <button
          v-for="tool in phoneTools"
          :key="tool.label"
          type="button"
          :aria-label="tool.label"
          :aria-pressed="tool.active"
          @mousedown.prevent
          @click="tool.action"
        >
          <v-icon :icon="tool.icon" size="22" />
        </button>
        <button
          v-if="isPost"
          type="button"
          aria-label="Image"
          @mousedown.prevent
          @click="fileInput?.click()"
        >
          <v-icon icon="mdi-image-plus" size="22" />
        </button>
        <button
          type="button"
          :aria-label="isRewritable ? 'Rewrite with AI' : 'Draft with AI'"
          @mousedown.prevent
          @click="isRewritable ? emit('rewrite') : emit('write')"
        >
          <v-icon icon="mdi-creation" size="22" />
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.content-editor {
  position: relative;
}

.content-body :deep(.ProseMirror) {
  min-height: 240px;
  outline: none;
}

/* The site spaces direct children of .rr-prose: here that's one level down */
.content-body :deep(.ProseMirror > * + *) {
  margin-top: 1em;
}

.content-body :deep(.ProseMirror > :is(h2, h3):not(:first-child)) {
  margin-top: 2em;
}

.content-body :deep(p.is-empty::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.content-body :deep(img.ProseMirror-selectednode) {
  outline: 2px solid var(--rr-accent, #0b7a72);
  outline-offset: 2px;
}

.text-menu {
  display: flex;
  overflow: hidden;
  /* An edge, for the site's dark theme */
  border: 1px solid #33383e;
  border-radius: 6px;
  background: #111418;
  color: #fff;
}

.text-menu :deep(button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  height: 44px;
  padding: 0 10px;
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;
}

.text-menu :deep(button:hover),
.text-menu :deep(button:focus-visible) {
  background: #2a3038;
}

.text-menu :deep(button[aria-pressed="true"]) {
  color: #4fd1c5;
}

.text-menu :deep(button:focus-visible) {
  outline: 2px solid #4fd1c5;
  outline-offset: -2px;
}

.text-menu-ai {
  border-left: 1px solid #33383e;
  color: #4fd1c5;
}

.image-menu {
  width: min(360px, 80vw);
}

.add-block {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
}

.add-block:hover,
.add-block:focus-visible {
  border-color: var(--rr-accent, #0b7a72);
  color: var(--rr-accent, #0b7a72);
}

.slash-menu {
  position: absolute;
  z-index: 4;
  width: 300px;
  max-width: 100%;
  max-height: 320px;
  padding: 6px;
  overflow-y: auto;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 8px 24px rgb(0 0 0 / 14%);
}

.slash-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 10px;
  border-radius: 4px;
  cursor: pointer;
}

.slash-item.is-current {
  background: rgba(var(--v-theme-on-surface), 0.08);
}

.slash-hint {
  margin-left: auto;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.content-note {
  display: flex;
  align-items: center;
  margin-top: 12px;
  font-size: 0.875rem;
}

.phone-bar {
  position: fixed;
  right: 0;
  left: 0;
  z-index: 6;
  display: flex;
  justify-content: space-between;
  padding: 6px 12px;
  padding-bottom: max(6px, env(safe-area-inset-bottom));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: var(--rr-raised, #f7f7f5);
}

.phone-bar :deep(button) {
  display: grid;
  place-items: center;
  min-width: 44px;
  height: 44px;
  padding: 0 8px;
  border-radius: 6px;
}

.phone-bar :deep(button[aria-pressed="true"]) {
  background: var(--rr-accent-soft, rgba(11, 122, 114, 0.14));
  color: var(--rr-accent, #0b7a72);
}

.phone-bar .phone-add {
  background: var(--rr-text, #111418);
  color: var(--rr-bg, #fff);
}

.phone-link {
  flex: 1;
}

.phone-link :deep(.link-input::placeholder) {
  color: var(--rr-muted, #50565c);
}
</style>
