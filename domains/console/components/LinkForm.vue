<script setup lang="ts">
import { toLinkHref } from "@/domains/console/utils/textEditor";

/** The address of a link, edited inside the text toolbar */
const props = defineProps<{ href: string }>();
const emit = defineEmits<{
  (event: "apply", href: string): void;
  (event: "remove"): void;
  (event: "cancel"): void;
}>();

const input = ref<HTMLInputElement | null>(null);
const value = ref(props.href);
const isInvalid = ref(false);
watch(value, () => (isInvalid.value = false));

onMounted(() => input.value?.select());

function apply() {
  if (!value.value.trim()) return emit("remove");
  const href = toLinkHref(value.value);
  if (href) return emit("apply", href);
  isInvalid.value = true;
}
</script>

<template>
  <form class="link-form" @submit.prevent="apply">
    <input
      ref="input"
      v-model="value"
      type="text"
      inputmode="url"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      placeholder="Paste or type an address"
      aria-label="Link address"
      :aria-invalid="isInvalid"
      class="link-input"
      @keydown.esc.stop.prevent="emit('cancel')"
    />
    <button type="submit">Apply</button>
    <button v-if="href" type="button" @click="emit('remove')">Remove</button>
    <p v-if="isInvalid" class="link-error" role="alert">
      That doesn't look like an address.
    </p>
  </form>
</template>

<style scoped>
/* Buttons are styled by the toolbar this sits in */
.link-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}

.link-input {
  flex: 1;
  width: 260px;
  min-width: 0;
  height: 44px;
  padding: 0 12px;
  font-size: 1rem;
  color: inherit;
  outline: none;
}

/* In the dark text menu and in light or dark menus alike */
.link-input::placeholder {
  color: currentColor;
  opacity: 0.55;
}

.link-error {
  width: 100%;
  padding: 0 12px 8px;
  font-size: 0.875rem;
}
</style>
