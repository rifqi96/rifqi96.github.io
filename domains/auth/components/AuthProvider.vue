<script setup lang="ts">
import { useAuth } from "../composables/useAuth";
import LoginDialog from "./LoginDialog.vue";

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

const showLoginDialog = ref(false);
const { initAuth, isAuthenticated } = useAuth();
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

const requireAuth = async () => {
  // Wait for initialization
  if (!initialized.value) {
    await new Promise((resolve) => {
      const checkInit = () => {
        if (initialized.value) {
          resolve(true);
        } else {
          setTimeout(checkInit, 50);
        }
      };
      checkInit();
    });
  }
  return isAuthenticated.value;
};

defineExpose({
  requireAuth,
});
</script>

<template>
  <div v-if="initialized || !props.blocking" class="auth-provider">
    <!-- Authentication dialog -->
    <LoginDialog
      v-if="initialized"
      v-model:show="showLoginDialog"
      @login="initAuth"
    />

    <!-- Content slot for the rest of the app -->
    <slot></slot>
  </div>
</template>
