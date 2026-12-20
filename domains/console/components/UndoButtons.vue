<script setup lang="ts">
import type ContentEditor from "@/domains/console/components/ContentEditor.vue";

/** Undo and redo of the long text, for the editor's bar */
defineProps<{ editor: InstanceType<typeof ContentEditor> | null }>();
</script>

<template>
  <v-btn
    icon="mdi-undo"
    variant="text"
    title="Undo in the text"
    aria-label="Undo in the text"
    :disabled="!editor?.canUndo"
    @click="editor?.undo()"
  />
  <v-btn
    icon="mdi-redo"
    variant="text"
    title="Redo in the text"
    aria-label="Redo in the text"
    :disabled="!editor?.canRedo"
    @click="editor?.redo()"
  />
</template>
