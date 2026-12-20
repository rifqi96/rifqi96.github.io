<script setup lang="ts">
import BlogPostEditor from "@/domains/console/components/BlogPostEditor.vue";
import { useEditorRoute } from "@/domains/console/composables/useEditorRoute";

// "new" and an existing one: both routes open this page

const { id, editorKey, onCreated } = useEditorRoute("console-blog-edit");
</script>

<template>
  <div>
    <BlogPostEditor :id="id" :key="editorKey" @created="onCreated" />
  </div>
</template>
