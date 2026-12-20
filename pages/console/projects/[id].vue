<script setup lang="ts">
import ProjectEditor from "@/domains/console/components/ProjectEditor.vue";
import { useEditorRoute } from "@/domains/console/composables/useEditorRoute";

// "new" and an existing one: both routes open this page

const { id, editorKey, onCreated } = useEditorRoute("console-projects-edit");
</script>

<template>
  <div>
    <ProjectEditor :id="id" :key="editorKey" @created="onCreated" />
  </div>
</template>
