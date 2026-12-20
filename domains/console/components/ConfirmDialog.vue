<script setup lang="ts">
/** A question before something that can't be undone */
defineProps<{
  title: string;
  text: string;
  /** What the confirming button does */
  action: string;
  cancel?: string;
  loading?: boolean;
}>();

const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{
  (event: "confirm"): void;
}>();
</script>

<template>
  <v-dialog v-model="open" max-width="440">
    <v-card>
      <v-card-title class="pt-4 text-wrap">{{ title }}</v-card-title>
      <v-card-text>{{ text }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="open = false">
          {{ cancel ?? "Cancel" }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          :loading="loading"
          @click="emit('confirm')"
        >
          {{ action }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
