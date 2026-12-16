<script setup lang="ts">
import { useAuth } from "@/domains/auth/composables/useAuth";

const { signOut } = useAuth();
const config = useRuntimeConfig();

// The session cookie is shared by every subdomain, so one sign-out is enough.
onMounted(async () => {
  await signOut({ redirectTo: buildDomainUrl(config.public.mainDomain, "/") });
});
</script>

<template>
  <div class="d-flex align-center justify-center" style="height: 100vh">
    <v-progress-circular indeterminate color="primary" />
    <span class="ml-4">Logging out...</span>
  </div>
</template>
