<script setup lang="ts">
import { useAuth } from "../composables/useAuth";

const props = withDefaults(
  defineProps<{
    /**
     * Hold back the content until auth is initialised. Needed for pages that
     * depend on the session; public pages pass `false` so the server renders
     * them in full (SEO, first paint).
     */
    blocking?: boolean;
  }>(),
  { blocking: true },
);

const { initAuth } = useAuth();
const initialized = ref(false);

onMounted(async () => {
  try {
    // Initialize auth state first
    await initAuth();
  } catch (error) {
    console.error("Error initializing auth:", error);
  } finally {
    initialized.value = true;
  }
});
</script>

<template>
  <div v-if="initialized || !props.blocking" class="auth-provider">
    <slot></slot>
  </div>
</template>
