<script setup lang="ts">
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor } from "@tiptap/vue-3";

/**
 * Rich text for a project's detail page: paragraphs, h2/h3, lists, quotes,
 * code and links. Kept to what the public page styles (`.rr-prose`) and the
 * AI writer produce, unlike the blog editor's block layout.
 */
const props = defineProps<{
  modelValue: string;
  placeholder?: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  (event: "selection-change", hasSelection: boolean): void;
}>();

/** An empty document is stored as "" rather than "<p></p>" */
const toValue = (html: string) => (html === "<p></p>" ? "" : html);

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
  ],
  onUpdate: ({ editor: instance }) => {
    emit("update:modelValue", toValue(instance.getHTML()));
  },
  onSelectionUpdate: ({ editor: instance }) => {
    emit("selection-change", !instance.state.selection.empty);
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
]);

/** The selected text with some context around it (for "Rewrite selection") */
const getSelection = () => {
  const instance = editor.value;
  if (!instance || instance.state.selection.empty) return null;
  const { from, to } = instance.state.selection;
  const doc = instance.state.doc;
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
  top: 64px;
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

.is-disabled {
  opacity: 0.7;
}
</style>
