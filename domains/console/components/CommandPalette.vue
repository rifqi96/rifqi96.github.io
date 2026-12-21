<script setup lang="ts">
import { useContentItems } from "@/domains/console/composables/useContentItems";
import { useReturnFocus } from "@/domains/console/composables/useReturnFocus";
import { searchCommands, type Command } from "@/domains/console/utils/commands";
import {
  CONTENT_TYPES,
  getEditRoute,
  getNewRoute,
} from "@/domains/console/utils/contentTypes";
import type { ContentStatus, ContentType } from "@/types/Content";

/** "Find or create": opens anything in the console, with ⌘K or the button */
const props = defineProps<{ pages: Command[] }>();
const open = defineModel<boolean>({ required: true });

useReturnFocus(open);

const { items, load, loadError } = useContentItems();
const router = useRouter();

const query = ref("");
const active = ref(0);
const input = ref<HTMLInputElement | null>(null);
const list = ref<HTMLElement | null>(null);

const STATUS: Record<ContentStatus, string> = {
  draft: "draft",
  scheduled: "scheduled",
  coming_soon: "coming soon",
  live: "live",
};

const commands = computed<Command[]>(() => [
  ...(Object.keys(CONTENT_TYPES) as ContentType[]).map(
    (type): Command => ({
      id: `new-${type}`,
      title: `New ${CONTENT_TYPES[type].noun}`,
      icon: "mdi-plus",
      group: "Create",
      keywords: "add create write",
      to: getNewRoute(type),
    }),
  ),
  ...[...items.value]
    .sort((a, b) => b.editedAt.localeCompare(a.editedAt))
    .map(
      (item): Command => ({
        id: item.id,
        title: item.title,
        detail: `${CONTENT_TYPES[item.type].name}, ${STATUS[item.status]}`,
        icon: CONTENT_TYPES[item.type].icon,
        group: "Content",
        keywords: `${item.keywords} ${CONTENT_TYPES[item.type].noun} ${
          STATUS[item.status]
        }`,
        to: getEditRoute(item),
      }),
    ),
  ...props.pages,
]);
const results = computed(() => searchCommands(commands.value, query.value));

/** Without a search the results are in groups: a heading at each first one */
const headingAt = (index: number) => {
  if (query.value.trim()) return null;
  const { group } = results.value[index];
  return results.value[index - 1]?.group === group ? null : group;
};

watch(open, async (isOpen) => {
  if (!isOpen) return;
  query.value = "";
  active.value = 0;
  load();
  // Right away, so nothing that's typed is lost while the dialog appears
  await nextTick();
  input.value?.focus();
});
watch(query, () => (active.value = 0));

function step(delta: number) {
  const count = results.value.length;
  if (!count) return;
  active.value = (active.value + delta + count) % count;
  nextTick(
    () =>
      list.value
        ?.querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: "nearest" }),
  );
}

function run(command?: Command) {
  if (!command) return;
  open.value = false;
  if (command.run) command.run();
  else if (command.href) window.open(command.href, "_blank", "noopener");
  else if (command.to) router.push(command.to);
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === "ArrowDown") step(1);
  else if (event.key === "ArrowUp") step(-1);
  else if (event.key === "Enter") run(results.value[active.value]);
  else return;
  event.preventDefault();
}

// ⌘K anywhere; in a text it's for links, which the text editor handles
function onShortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.shiftKey || event.altKey) return;
  if (!(event.metaKey || event.ctrlKey)) return;
  if (event.key.toLowerCase() !== "k") return;
  event.preventDefault();
  open.value = !open.value;
}
onMounted(() => window.addEventListener("keydown", onShortcut));
onBeforeUnmount(() => window.removeEventListener("keydown", onShortcut));
</script>

<template>
  <v-dialog
    v-model="open"
    max-width="600"
    class="palette-dialog"
    aria-label="Find or create"
  >
    <v-card class="palette">
      <div class="palette-search">
        <v-icon icon="mdi-magnify" aria-hidden="true" />
        <input
          ref="input"
          v-model="query"
          type="text"
          role="combobox"
          aria-label="Find or create"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-autocomplete="list"
          :aria-activedescendant="
            results.length ? `palette-${active}` : undefined
          "
          placeholder="Find or create"
          autocomplete="off"
          spellcheck="false"
          @keydown="onKeydown"
        />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="44"
          aria-label="Close"
          @click="open = false"
        />
      </div>

      <p v-if="loadError" class="palette-note" role="alert">{{ loadError }}</p>
      <div
        id="palette-results"
        ref="list"
        class="palette-results"
        role="listbox"
        aria-label="Results"
      >
        <template v-for="(command, index) in results" :key="command.id">
          <p
            v-if="headingAt(index)"
            class="palette-heading"
            role="presentation"
          >
            {{ headingAt(index) }}
          </p>
          <div
            :id="`palette-${index}`"
            role="option"
            class="palette-item"
            :aria-selected="index === active"
            @mousemove="active = index"
            @mousedown.prevent
            @click="run(command)"
          >
            <v-icon :icon="command.icon" size="20" aria-hidden="true" />
            <span class="palette-title">{{ command.title }}</span>
            <span v-if="command.detail" class="palette-detail">
              {{ command.detail }}
            </span>
          </div>
        </template>
      </div>
      <p v-if="!results.length" class="palette-note" role="status">
        Nothing matches “{{ query }}”.
      </p>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* Near the top, so the field stays put while the results change */
.palette-dialog :deep(.v-overlay__content) {
  align-self: flex-start;
  margin-top: min(12vh, 96px);
}

.palette-search {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 8px 8px 16px;
  border-bottom: 1px solid var(--rr-rule);
}

.palette-search input {
  flex: 1;
  min-width: 0;
  height: 44px;
  font-size: 1.0625rem;
  outline: none;
}

.palette-search input::placeholder {
  color: var(--rr-muted);
}

.palette-results {
  max-height: min(60vh, 480px);
  padding: 8px;
  overflow-y: auto;
}

.palette-heading {
  padding: 12px 12px 4px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--rr-muted);
}

.palette-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 4px 12px;
  border-radius: 6px;
  cursor: pointer;
}

.palette-item[aria-selected="true"] {
  background: var(--rr-raised);
}

.palette-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.palette-detail {
  flex: none;
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.palette-note {
  padding: 16px 20px;
  color: var(--rr-muted);
}
</style>
