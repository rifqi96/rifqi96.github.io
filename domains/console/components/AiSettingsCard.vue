<script setup lang="ts">
import { useConsoleApi } from "@/domains/console/composables/useConsoleApi";
import type { AiModelOption, AiSettings } from "@/types/Ai";

/**
 * AI writer settings: the OpenRouter API key (write-only: only its last four
 * characters come back), the model, and a connection test.
 */
const { request } = useConsoleApi();

const settings = ref<AiSettings | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const notice = ref<string | null>(null);

const apiKey = ref("");
const showKey = ref(false);
const savingKey = ref(false);

const models = ref<AiModelOption[]>([]);
const loadingModels = ref(false);
const model = ref("");
const savingModel = ref(false);

const testing = ref(false);

async function load() {
  loading.value = true;
  error.value = null;
  try {
    settings.value = await request<AiSettings>("/api/console/ai/settings");
    model.value = settings.value.openRouter.model;
    if (settings.value.openRouter.key.isSet) await loadModels();
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    loading.value = false;
  }
}

async function loadModels() {
  loadingModels.value = true;
  try {
    models.value = await request<AiModelOption[]>("/api/console/ai/models");
  } catch (err) {
    error.value = `Couldn't load models: ${(err as Error).message}`;
  } finally {
    loadingModels.value = false;
  }
}

onMounted(load);

async function saveKey() {
  if (!apiKey.value.trim()) return;
  savingKey.value = true;
  error.value = null;
  notice.value = null;
  try {
    await request("/api/console/ai/settings", {
      method: "PUT",
      body: { apiKey: apiKey.value.trim() },
    });
    apiKey.value = "";
    showKey.value = false;
    notice.value = "API key saved.";
    await load();
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    savingKey.value = false;
  }
}

async function removeKey() {
  if (
    !window.confirm(
      "Remove the OpenRouter API key? The AI writer stops working until a new one is saved.",
    )
  ) {
    return;
  }
  savingKey.value = true;
  error.value = null;
  try {
    await request("/api/console/ai/settings", {
      method: "PUT",
      body: { clearApiKey: true },
    });
    models.value = [];
    notice.value = "API key removed.";
    await load();
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    savingKey.value = false;
  }
}

async function saveModel(value: string | null) {
  if (!value || value === settings.value?.openRouter.model) return;
  savingModel.value = true;
  error.value = null;
  notice.value = null;
  try {
    await request("/api/console/ai/settings", {
      method: "PUT",
      body: { model: value },
    });
    if (settings.value) settings.value.openRouter.model = value;
    notice.value = `Model set to ${value}.`;
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    savingModel.value = false;
  }
}

async function test() {
  testing.value = true;
  error.value = null;
  notice.value = null;
  try {
    const result = await request<{ model: string; latencyMs: number }>(
      "/api/console/ai/test",
      { method: "POST" },
    );
    notice.value = `Connected: ${result.model} answered in ${result.latencyMs} ms.`;
    if (settings.value) settings.value.limit.usedLastHour++;
  } catch (err) {
    error.value = `Test failed: ${(err as Error).message}`;
  } finally {
    testing.value = false;
  }
}

const price = (value?: number) =>
  value === undefined ? "?" : value === 0 ? "free" : `$${value.toFixed(2)}`;

const modelItems = computed(() =>
  models.value.map((entry) => ({
    value: entry.id,
    title: entry.name,
    subtitle: `${entry.id} · in ${price(entry.promptPrice)} / out ${price(
      entry.completionPrice,
    )} per 1M tokens`,
  })),
);

const keyHint = computed(() => {
  const key = settings.value?.openRouter.key;
  if (!key?.isSet) return "Not set. Create one at openrouter.ai/keys.";
  const date = key.updatedAt
    ? new Date(key.updatedAt).toLocaleDateString()
    : "";
  return `Saved: ••••${key.last4 ?? ""}${
    date ? `, updated ${date}` : ""
  }. Enter a new key to replace it.`;
});
</script>

<template>
  <v-card class="mb-6">
    <v-card-title class="d-flex align-center pt-4 px-4">
      <v-icon icon="mdi-robot" class="mr-2" />
      AI writer
      <v-spacer />
      <v-chip
        v-if="settings"
        size="small"
        variant="tonal"
        :color="
          settings.openRouter.key.isSet && settings.openRouter.model
            ? 'success'
            : undefined
        "
      >
        {{
          settings.openRouter.key.isSet && settings.openRouter.model
            ? "Ready"
            : "Not set up"
        }}
      </v-chip>
    </v-card-title>
    <v-card-subtitle class="px-4">
      Drafts project descriptions and write-ups with OpenRouter. The key is
      stored encrypted and never sent back to the browser.
    </v-card-subtitle>

    <v-card-text class="pa-4">
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
        closable
        @click:close="error = null"
      >
        {{ error }}
      </v-alert>
      <v-alert
        v-if="notice"
        type="success"
        variant="tonal"
        density="compact"
        class="mb-4"
        closable
        @click:close="notice = null"
      >
        {{ notice }}
      </v-alert>

      <div v-if="loading" class="d-flex justify-center py-4">
        <v-progress-circular indeterminate color="primary" />
      </div>

      <template v-else-if="settings">
        <form class="d-flex ga-2 align-start" @submit.prevent="saveKey">
          <v-text-field
            v-model="apiKey"
            label="OpenRouter API key"
            :type="showKey ? 'text' : 'password'"
            autocomplete="off"
            :hint="keyHint"
            persistent-hint
            :append-inner-icon="showKey ? 'mdi-eye-off' : 'mdi-eye'"
            @click:append-inner="showKey = !showKey"
          />
          <v-btn
            type="submit"
            color="primary"
            class="mt-2"
            :loading="savingKey"
            :disabled="!apiKey.trim()"
          >
            Save key
          </v-btn>
          <v-btn
            v-if="settings.openRouter.key.isSet"
            variant="text"
            color="error"
            class="mt-2"
            :disabled="savingKey"
            @click="removeKey"
          >
            Remove
          </v-btn>
        </form>

        <v-autocomplete
          v-model="model"
          class="mt-4"
          label="Model"
          :items="modelItems"
          item-title="title"
          item-value="value"
          :loading="loadingModels || savingModel"
          :disabled="!settings.openRouter.key.isSet"
          hint="Only models that can return structured JSON are listed. Prices per million tokens."
          persistent-hint
          @update:model-value="saveModel"
        >
          <template #item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps" :subtitle="item.raw.subtitle" />
          </template>
        </v-autocomplete>

        <div class="d-flex align-center mt-4 ga-3">
          <v-btn
            variant="tonal"
            prepend-icon="mdi-connection"
            :loading="testing"
            :disabled="
              !settings.openRouter.key.isSet || !settings.openRouter.model
            "
            @click="test"
          >
            Test connection
          </v-btn>
          <span class="text-caption text-medium-emphasis">
            {{ settings.limit.usedLastHour }} of {{ settings.limit.perHour }}
            requests used in the last hour
          </span>
        </div>
      </template>
    </v-card-text>
  </v-card>
</template>
