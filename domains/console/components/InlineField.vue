<script setup lang="ts">
import type { StyleValue } from "vue";

/**
 * Text edited where it stands, in the size it has on the site. Grows with its
 * text. The label shows while it's in use; screen readers always get it.
 */
const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    placeholder?: string;
    hint?: string;
    /** Suggested length: shown as a count, not enforced */
    counter?: number;
    /** "page": as the page around it sets the text (on the live page) */
    look?: "title" | "lead" | "meta" | "page";
    /** Enter goes on to the next field instead of adding a line */
    singleLine?: boolean;
  }>(),
  { placeholder: undefined, hint: "", counter: undefined, look: "lead" },
);

const text = defineModel<string>({ required: true });
const emit = defineEmits<{
  (event: "enter"): void;
}>();

// A class is about the field's place on the page. On the textarea, a margin
// would make it shorter than its text.
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const textareaAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs;
  return rest;
});

const caption = computed(() => {
  return props.counter
    ? `${props.label}, ${text.value.length} of ${props.counter} characters`
    : props.label;
});

function onInput(event: Event) {
  const { value } = event.target as HTMLTextAreaElement;
  // A pasted line break doesn't belong in a title
  text.value = props.singleLine ? value.replace(/\s*\n\s*/g, " ") : value;
}

function onEnter(event: KeyboardEvent) {
  if (!props.singleLine || event.isComposing) return;
  event.preventDefault();
  emit("enter");
}
</script>

<template>
  <div
    class="inline-field"
    :class="[`is-${look}`, $attrs.class]"
    :style="$attrs.style as StyleValue"
  >
    <!-- The hidden copy of the text gives the textarea its height -->
    <div class="inline-grow" :data-text="`${text || placeholder || ''} `">
      <textarea
        :id="id"
        :value="text"
        rows="1"
        :placeholder="placeholder"
        :aria-label="label"
        :aria-describedby="`${id}-caption`"
        v-bind="textareaAttrs"
        @input="onInput"
        @keydown.enter="onEnter"
      ></textarea>
    </div>
    <p :id="`${id}-caption`" class="inline-caption">
      {{ caption }}<span v-if="hint" class="inline-hint">. {{ hint }}</span>
      <slot name="caption" />
    </p>
  </div>
</template>

<style scoped>
.inline-field {
  margin-left: -8px;
  margin-right: -8px;
}

.inline-grow {
  display: grid;
}

.inline-grow::after,
.inline-grow textarea {
  grid-area: 1 / 1;
  min-width: 0;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 4px;
  font: inherit;
  letter-spacing: inherit;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.inline-grow::after {
  content: attr(data-text);
  visibility: hidden;
}

.inline-grow textarea {
  resize: none;
  overflow: hidden;
  background: none;
  color: inherit;
  outline: none;
}

.inline-grow textarea::placeholder {
  color: rgba(var(--v-theme-on-surface), 0.6);
  opacity: 1;
}

.inline-grow textarea:hover {
  border-color: rgba(var(--v-theme-on-surface), 0.2);
}

.inline-grow textarea:focus {
  border-color: var(--rr-accent, #0b7a72);
}

.inline-caption {
  min-height: 24px;
  padding: 2px 8px 0;
  font-size: 0.875rem;
  opacity: 0;
  color: rgba(var(--v-theme-on-surface), 0.7);
  transition: opacity 150ms;
}

.inline-field:focus-within .inline-caption {
  opacity: 1;
}

.is-title {
  font-size: clamp(2rem, 6vw, 2.75rem);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.025em;
}

.is-title .inline-caption,
.is-lead .inline-caption,
.is-meta .inline-caption {
  font-weight: 400;
  line-height: 1.4;
  letter-spacing: normal;
}

.is-lead {
  font-size: 1.25rem;
  line-height: 1.5;
  color: var(--rr-muted, #50565c);
}

.is-meta {
  font-size: 1rem;
  line-height: 1.5;
  color: var(--rr-accent, #0b7a72);
}

/* The text stays exactly where it is without the field */
.is-page {
  position: relative;
  margin: -5px -9px;
}

.is-page .inline-grow textarea:not(:focus) {
  border-style: dashed;
  border-color: var(--live-line);
}

.is-page .inline-caption {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 2;
  width: max-content;
  max-width: 100%;
  visibility: hidden;
  background: var(--rr-bg);
  font-family: var(--rr-font-sans);
  font-weight: 400;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--rr-muted);
}

.is-page:focus-within .inline-caption {
  visibility: visible;
}

/* One line, so it doesn't cover what's below */
@media (max-width: 600px) {
  .is-page .inline-hint {
    display: none;
  }
}
</style>
