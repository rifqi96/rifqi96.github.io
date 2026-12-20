<script setup lang="ts">
import { addToList } from "@/domains/console/utils/chipList";

/** Tags or technologies where they stand on the page: remove and add */
const props = withDefaults(
  defineProps<{
    id: string;
    /** "Tags", "Technologies" */
    label: string;
    /** "tag", "technology" */
    noun: string;
    /** Ones used before, to spell them the same way */
    suggestions?: string[];
    /** How the site shows one */
    format?: (item: string) => string;
  }>(),
  { suggestions: () => [], format: (item: string) => item },
);

const items = defineModel<string[]>({ required: true });

const adding = ref(false);
const value = ref("");
const input = ref<HTMLInputElement | null>(null);
const addButton = ref<HTMLButtonElement | null>(null);

const unused = computed(() =>
  props.suggestions.filter((item) => !items.value.includes(item)),
);

async function open() {
  adding.value = true;
  await nextTick();
  input.value?.focus();
}

function add() {
  const next = addToList(items.value, value.value);
  if (next.length > items.value.length) items.value = next;
  value.value = "";
}

function onEnter(event: KeyboardEvent) {
  if (event.isComposing) return;
  event.preventDefault();
  add();
}

async function cancel() {
  value.value = "";
  adding.value = false;
  await nextTick();
  addButton.value?.focus();
}

function onBlur() {
  add();
  adding.value = false;
}

function remove(index: number) {
  items.value = items.value.filter((_item, position) => position !== index);
  addButton.value?.focus();
}
</script>

<template>
  <div :id="id" class="chips-field" role="group" :aria-label="label">
    <span
      v-for="(item, index) in items"
      :key="item"
      class="chip rr-tag rr-mono"
    >
      {{ format(item) }}
      <button
        type="button"
        class="chip-remove"
        :aria-label="`Remove ${format(item)}`"
        @click="remove(index)"
      >
        <v-icon icon="mdi-close" size="16" />
      </button>
    </span>

    <template v-if="adding">
      <input
        ref="input"
        v-model="value"
        type="text"
        :list="`${id}-known`"
        :aria-label="`Add a ${noun}`"
        autocomplete="off"
        autocapitalize="off"
        class="chip-input"
        @keydown.enter="onEnter"
        @keydown.esc.stop.prevent="cancel"
        @blur="onBlur"
      />
      <datalist :id="`${id}-known`">
        <option v-for="item in unused" :key="item" :value="item" />
      </datalist>
    </template>
    <button
      v-else
      ref="addButton"
      type="button"
      class="chip-add"
      :aria-label="`Add a ${noun}`"
      @click="open"
    >
      <v-icon icon="mdi-plus" size="16" />
      Add
    </button>
  </div>
</template>

<style scoped>
.chips-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  /* The button is taller than the chips, which stay where they are */
  margin: -10px 0;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.chip-remove {
  position: relative;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 3px;
}

/* Larger than it looks, for fingers */
.chip-remove::after {
  position: absolute;
  inset: -12px -10px -12px -8px;
  content: "";
}

.chip-remove:hover {
  color: var(--rr-text);
}

.chip-add,
.chip-input {
  min-height: 44px;
  padding: 0 12px;
  border: 1px dashed var(--rr-accent);
  border-radius: 4px;
  color: var(--rr-accent);
}

.chip-add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.chip-input {
  width: 200px;
  border-style: solid;
  background: none;
  /* Smaller, and iOS zooms in */
  font-size: 1rem;
  color: var(--rr-text);
  outline: none;
}

.chip-remove:focus-visible,
.chip-add:focus-visible {
  outline: 2px solid var(--rr-accent);
  outline-offset: 2px;
}
</style>
