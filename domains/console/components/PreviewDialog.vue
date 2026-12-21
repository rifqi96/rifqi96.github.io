<script setup lang="ts">
import { useTheme } from "vuetify";

/**
 * The draft as visitors would see it, in the site's own themes. It's rendered
 * here from what is typed: nobody else can open it.
 */
const open = defineModel<boolean>({ required: true });

// Starts in the console's theme; switching here changes only the preview
const theme = useTheme();
const isDark = ref(theme.current.value.dark);
watch(open, (isOpen) => {
  if (isOpen) isDark.value = theme.current.value.dark;
});

/** Links of the site would leave the editor */
function onClick(event: MouseEvent) {
  const link = (event.target as HTMLElement).closest("a");
  if (link && link.target !== "_blank") {
    event.preventDefault();
    event.stopPropagation();
  }
}
</script>

<template>
  <v-dialog v-model="open" fullscreen scrollable aria-label="Preview">
    <div class="preview">
      <header class="preview-bar">
        <strong>Preview</strong>
        <span class="preview-note">Only you can see this</span>
        <v-spacer />
        <v-btn
          variant="text"
          size="large"
          :prepend-icon="isDark ? 'mdi-weather-sunny' : 'mdi-weather-night'"
          @click="isDark = !isDark"
        >
          {{ isDark ? "Light" : "Dark" }}
        </v-btn>
        <v-btn variant="tonal" size="large" autofocus @click="open = false">
          Close
        </v-btn>
      </header>
      <v-theme-provider
        :theme="isDark ? 'siteDark' : 'siteLight'"
        with-background
        class="preview-page"
        @click.capture="onClick"
      >
        <slot />
      </v-theme-provider>
    </div>
  </v-dialog>
</template>

<style scoped>
.preview {
  display: flex;
  flex-direction: column;
  height: 100dvh;
}

.preview-bar {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  padding: 8px 16px;
  background: rgb(var(--v-theme-surface));
}

.preview-note {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

/* The site sets these on its app root, which isn't here */
.preview-page {
  flex: 1;
  overflow-y: auto;
  font-family: var(--rr-font-sans);
  background: var(--rr-bg);
  color: var(--rr-text);
}
</style>
