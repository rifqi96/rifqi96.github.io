<script setup lang="ts">
import { useAuth } from "@/domains/auth/composables/useAuth";

// Auth login page
definePageMeta({
  layout: "default",
});

// SEO metadata
useHead({
  title: "Sign In",
  meta: [
    {
      name: "description",
      content: "Sign in to access Rifqi Ruhyattamam's protected features",
    },
  ],
});

const route = useRoute();
const {
  loading,
  error,
  isAuthenticated,
  initAuth,
  signInWithGoogle,
  signInWithPassword,
  getPostLoginUrl,
} = useAuth();
const rememberMe = ref(true);

// Email/password form
const email = ref("");
const password = ref("");
const showPassword = ref(false);
const formError = ref<string | null>(null);
const canSubmitPassword = computed(
  () => email.value.trim().length > 0 && password.value.length > 0,
);

// Where to go after login (validated against our own domains later).
const requestedRedirect = computed(() =>
  typeof route.query.redirect === "string" ? route.query.redirect : undefined,
);

// Already signed in (shared cookie session): skip the login form.
onMounted(async () => {
  await initAuth();

  if (isAuthenticated.value) {
    window.location.replace(getPostLoginUrl(requestedRedirect.value));
  }
});

const handlePasswordLogin = async () => {
  if (!canSubmitPassword.value || loading.value) return;
  formError.value = null;
  formError.value = await signInWithPassword(
    { email: email.value, password: password.value },
    { redirectTo: requestedRedirect.value },
  );
};

const handleGoogleLogin = async () => {
  await signInWithGoogle({
    rememberMe: rememberMe.value,
    redirectTo: requestedRedirect.value,
  });
};
</script>

<template>
  <v-container class="fill-height">
    <v-row justify="center" align="center">
      <v-col cols="12" md="6" lg="4">
        <v-card class="auth-card">
          <v-card-item class="text-center pt-8">
            <v-img
              src="/logo.svg"
              alt="Rifqi Ruhyattamam"
              width="200"
              class="auth-logo mx-auto mb-4"
            />
            <h1 class="text-h5 mb-2">Sign In</h1>
            <p class="text-body-1 text-medium-emphasis mb-6">
              Authentication required to continue
            </p>
          </v-card-item>

          <v-card-text>
            <v-alert
              v-if="formError || error"
              type="error"
              class="mb-4"
              closable
              @click:close="formError = null"
            >
              {{ formError || error }}
            </v-alert>

            <v-form
              class="password-form"
              data-testid="password-login-form"
              @submit.prevent="handlePasswordLogin"
            >
              <v-text-field
                v-model="email"
                label="Email"
                type="email"
                autocomplete="username"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-email-outline"
                class="mb-2"
              ></v-text-field>
              <v-text-field
                v-model="password"
                label="Password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-lock-outline"
                :append-inner-icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
                @click:append-inner="showPassword = !showPassword"
              ></v-text-field>

              <v-btn
                block
                type="submit"
                color="primary"
                size="large"
                :disabled="!canSubmitPassword"
                :loading="loading"
              >
                Sign in
              </v-btn>
            </v-form>

            <div class="auth-divider text-caption text-medium-emphasis">
              <span>or</span>
            </div>

            <v-btn
              block
              variant="outlined"
              size="large"
              prepend-icon="mdi-google"
              :loading="loading"
              @click="handleGoogleLogin"
              class="mb-2"
            >
              Sign in with Google
            </v-btn>

            <v-checkbox
              :model-value="rememberMe ?? false"
              @update:model-value="(val) => (rememberMe = val ?? false)"
              label="Keep me signed in"
              color="primary"
              density="compact"
              hide-details
            ></v-checkbox>
          </v-card-text>

          <v-card-text
            class="text-center text-caption text-medium-emphasis pt-0"
          >
            By signing in, you agree to our Terms of Service and Privacy Policy.
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<style scoped>
.auth-card {
  border-radius: 12px;
  border: 1px solid var(--rr-rule);
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
}

.auth-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
}

.auth-divider::before,
.auth-divider::after {
  content: "";
  flex: 1;
  height: 1px;
  background: currentColor;
  opacity: 0.3;
}

/* Logo is dark artwork: invert it on the dark theme */
.auth-logo {
  filter: var(--rr-logo-filter);
}
</style>
