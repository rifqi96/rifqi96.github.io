<script setup lang="ts">
import CsvUploader from "@/domains/console/components/CsvUploader.vue";
import { CSV_IMPORTS } from "@/domains/console/utils/csvImports";

/** Add several items from a CSV file, as drafts */
const props = defineProps<{ type: keyof typeof CSV_IMPORTS }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{
  (event: "imported"): void;
}>();

const config = computed(() => CSV_IMPORTS[props.type]);
const parsed = ref<object[]>([]);
const preview = ref<string[][]>([]);
const error = ref<string | null>(null);
const importing = ref(false);

function reset() {
  parsed.value = [];
  preview.value = [];
  error.value = null;
}
watch(open, reset);

function onParsed(rows: Record<string, string>[]) {
  reset();
  try {
    parsed.value = rows.map((row, index) => {
      try {
        return config.value.parse(row);
      } catch (err) {
        throw new Error(`Row ${index + 1}: ${(err as Error).message}`);
      }
    });
    preview.value = rows.map(config.value.preview);
    if (!rows.length) error.value = "This file has no rows.";
  } catch (err) {
    error.value = (err as Error).message;
  }
}

async function save() {
  importing.value = true;
  error.value = null;
  try {
    await config.value.save(parsed.value);
    open.value = false;
    emit("imported");
  } catch (err) {
    console.error("Error importing:", err);
    error.value = "Couldn't import the file, so nothing was added.";
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <v-dialog v-model="open" max-width="800" :persistent="importing">
    <v-card>
      <v-card-title class="pt-4">{{ config.title }}</v-card-title>
      <v-card-text>
        <template v-if="!preview.length">
          <p class="mb-2">
            Choose a CSV file with these columns. Separate technologies with
            commas.
          </p>
          <p class="rr-mono mb-1 text-body-2">
            {{ config.required.join(", ") }}
          </p>
          <p class="mb-6 text-body-2 text-medium-emphasis">
            Optional: {{ config.optional.join(", ") }}
          </p>
          <CsvUploader
            :on-data-parsed="onParsed"
            :required-columns="config.required"
          />
        </template>
        <template v-else>
          <p class="mb-4">
            They're added as drafts. Publish each one when it's ready.
          </p>
          <v-table density="compact" fixed-header max-height="400">
            <thead>
              <tr>
                <th v-for="header in config.headers" :key="header">
                  {{ header }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(cells, index) in preview" :key="index">
                <td v-for="(cell, column) in cells" :key="column">
                  {{ cell }}
                </td>
              </tr>
            </tbody>
          </v-table>
        </template>
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          class="mt-4"
          role="alert"
        >
          {{ error }}
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn v-if="preview.length" variant="text" @click="reset">
          Choose another file
        </v-btn>
        <v-btn variant="text" :disabled="importing" @click="open = false">
          Cancel
        </v-btn>
        <v-btn
          v-if="preview.length"
          color="primary"
          variant="flat"
          :loading="importing"
          @click="save"
        >
          Import {{ preview.length }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
