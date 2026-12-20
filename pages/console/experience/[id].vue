<script setup lang="ts">
import ExperienceEditor from "@/domains/console/components/ExperienceEditor.vue";
import { useEditorRoute } from "@/domains/console/composables/useEditorRoute";

// "new" and an existing one: both routes open this page

const { id, editorKey, onCreated } = useEditorRoute("console-experience-edit");
</script>

<template>
  <div>
    <ExperienceEditor :id="id" :key="editorKey" @created="onCreated" />
  </div>
</template>
