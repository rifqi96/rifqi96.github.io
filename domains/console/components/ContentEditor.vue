<script setup lang="ts">
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import { BubbleMenu, EditorContent, useEditor } from "@tiptap/vue-3";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { mediaService } from "@/domains/console/services/media.service";

/**
 * Rich text for a project's detail page or a blog post: paragraphs, h2/h3,
 * lists, quotes, code and links, plus images and code blocks for posts. Kept
 * to what the public pages style (`.rr-prose`) and the AI writer produces.
 */
const props = defineProps<{
  modelValue: string;
  placeholder?: string;
  disabled?: boolean;
  /** "post" adds images (uploaded as they're added) and code blocks */
  variant?: "project" | "post";
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  (event: "selection-change", hasSelection: boolean): void;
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
 * Upload images and insert them at a position (default: the cursor). The
 * cursor ends up below them: an image that stays selected would be replaced
 * by the next key press.
 */
async function addImages(files: File[], position?: number) {
  uploading.value = true;
  imageError.value = null;
  try {
    let target = position;
    for (const file of files) {
      const media = await mediaService.upload({ file, folder: IMAGE_FOLDER });
      const instance = editor.value;
      if (!instance) return;
      const { doc, selection } = instance.state;
      instance.commands.insertContentAt(
        Math.min(target ?? selection.to, doc.content.size),
        { type: "image", attrs: { src: mediaService.getPublicUrl(media) } },
      );

      const end = instance.state.selection.to;
      if (!instance.state.doc.resolve(end).nodeAfter) {
        instance.commands.insertContentAt(end, { type: "paragraph" });
      }
      instance.commands.setTextSelection(end + 1);
      target = end;
    }
  } catch (err) {
    console.error("Error uploading image:", err);
    imageError.value = "Failed to upload the image";
  } finally {
    uploading.value = false;
  }
}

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
  editable: !props.disabled,
  extensions: [
    StarterKit.configure({ heading: { levels: [2, 3] } }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
    }),
    Placeholder.configure({
      placeholder: props.placeholder ?? "Write about the project…",
    }),
    ...(isPost
      ? [Image.configure({ HTMLAttributes: { loading: "lazy" } })]
      : []),
  ],
  editorProps: {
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
  onSelectionUpdate: ({ editor: instance }) => {
    const { from, to, empty } = instance.state.selection;
    emit("selection-change", !empty && !hasImage(instance.state.doc, from, to));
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

watch(
  () => props.disabled,
  (disabled) => editor.value?.setEditable(!disabled),
);

onBeforeUnmount(() => editor.value?.destroy());

const isActive = (name: string, attributes?: Record<string, unknown>) =>
  editor.value?.isActive(name, attributes) ?? false;

const run = (command: (chain: any) => any) => {
  if (!editor.value) return;
  command(editor.value.chain().focus()).run();
};

const setLink = () => {
  if (!editor.value) return;
  const previous = editor.value.getAttributes("link").href as
    | string
    | undefined;
  const url = window.prompt(
    "Link URL (empty to remove)",
    previous ?? "https://",
  );
  if (url === null) return;
  if (!url.trim()) {
    run((chain) => chain.extendMarkRange("link").unsetLink());
    return;
  }
  run((chain) => chain.extendMarkRange("link").setLink({ href: url.trim() }));
};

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
    icon: "mdi-format-list-bulleted",
    label: "Bulleted list",
    active: isActive("bulletList"),
    action: () => run((chain) => chain.toggleBulletList()),
  },
  {
    icon: "mdi-format-list-numbered",
    label: "Numbered list",
    active: isActive("orderedList"),
    action: () => run((chain) => chain.toggleOrderedList()),
  },
  {
    icon: "mdi-format-quote-close",
    label: "Quote",
    active: isActive("blockquote"),
    action: () => run((chain) => chain.toggleBlockquote()),
  },
  {
    icon: "mdi-code-tags",
    label: "Code",
    active: isActive("code"),
    action: () => run((chain) => chain.toggleCode()),
  },
  {
    icon: "mdi-link-variant",
    label: "Link",
    active: isActive("link"),
    action: setLink,
  },
  ...(isPost
    ? [
        {
          icon: "mdi-code-braces",
          label: "Code block",
          active: isActive("codeBlock"),
          action: () => run((chain) => chain.toggleCodeBlock()),
        },
        {
          icon: "mdi-image-plus",
          label: "Image (select one to describe it)",
          active: isActive("image"),
          action: () => fileInput.value?.click(),
        },
      ]
    : []),
]);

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

defineExpose({ getSelection, replaceRange });
</script>

<template>
  <div class="content-editor" :class="{ 'is-disabled': disabled }">
    <div class="content-toolbar" role="toolbar" aria-label="Formatting">
      <v-btn
        v-for="tool in tools"
        :key="tool.label"
        :icon="tool.icon"
        :title="tool.label"
        :aria-label="tool.label"
        :aria-pressed="tool.active"
        :color="tool.active ? 'primary' : undefined"
        :variant="tool.active ? 'tonal' : 'text'"
        :disabled="disabled"
        size="small"
        density="comfortable"
        @click="tool.action"
      />
      <v-spacer />
      <v-btn
        icon="mdi-undo"
        title="Undo"
        aria-label="Undo"
        variant="text"
        size="small"
        density="comfortable"
        :disabled="disabled || !editor?.can().undo()"
        @click="run((chain) => chain.undo())"
      />
      <v-btn
        icon="mdi-redo"
        title="Redo"
        aria-label="Redo"
        variant="text"
        size="small"
        density="comfortable"
        :disabled="disabled || !editor?.can().redo()"
        @click="run((chain) => chain.redo())"
      />
    </div>
    <input
      v-if="isPost"
      ref="fileInput"
      type="file"
      accept="image/*"
      multiple
      hidden
      aria-label="Add images"
      @change="onFilesPicked"
    />
    <v-progress-linear v-if="uploading" indeterminate color="primary" />
    <v-alert
      v-if="imageError"
      type="error"
      variant="tonal"
      density="compact"
      class="ma-2"
      closable
      @click:close="imageError = null"
    >
      {{ imageError }}
    </v-alert>
    <!-- Opens at the selected image -->
    <BubbleMenu
      v-if="isPost && editor"
      :editor="editor"
      :should-show="({ editor: instance }) => instance.isActive('image')"
      :tippy-options="{ placement: 'bottom', maxWidth: 'none' }"
    >
      <v-card v-if="selectedImage" class="image-menu pa-2" elevation="4">
        <v-text-field
          :model-value="selectedImage.alt"
          label="Image description"
          hint="What it shows, for readers who can't see it"
          persistent-hint
          density="compact"
          :disabled="disabled"
          @update:model-value="updateAlt"
          @keydown.enter.prevent
        />
      </v-card>
    </BubbleMenu>
    <EditorContent :editor="editor" class="content-body rr-prose" />
  </div>
</template>

<style scoped>
.content-editor {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
}

.content-editor:focus-within {
  border-color: rgb(var(--v-theme-primary));
}

.content-toolbar {
  position: sticky;
  /* Below the app bar */
  top: var(--v-layout-top, 0px);
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}

.content-body {
  padding: 12px 16px;
  font-size: 1rem;
  color: rgb(var(--v-theme-on-surface));
}

.content-body :deep(.ProseMirror) {
  min-height: 280px;
  outline: none;
}

.content-body :deep(.ProseMirror > * + *) {
  margin-top: 0.9em;
}

.content-body :deep(p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
  color: rgba(var(--v-theme-on-surface), 0.4);
}

.content-body :deep(img.ProseMirror-selectednode) {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.image-menu {
  width: min(360px, 80vw);
}

.is-disabled {
  opacity: 0.7;
}
</style>
