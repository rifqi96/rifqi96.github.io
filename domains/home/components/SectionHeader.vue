<script setup lang="ts">
defineProps<{
  /** Section number shown as a mono label, e.g. "02" */
  index: string;
  title: string;
  description?: string;
}>();
</script>

<template>
  <header class="section-header">
    <div class="section-meta rr-mono" aria-hidden="true">
      <span class="section-index">{{ index }}</span>
      <span class="section-rule"></span>
    </div>
    <div class="section-heading">
      <h2 class="section-title">{{ title }}</h2>
      <p v-if="description" class="section-description">
        {{ description }}
      </p>
    </div>
  </header>
</template>

<style scoped>
.section-header {
  display: grid;
  grid-template-columns: minmax(120px, 2fr) 10fr;
  gap: var(--rr-space-3);
  margin-bottom: var(--rr-space-8);
}

.section-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 2.5rem;
  font-size: 0.75rem;
  color: var(--rr-accent);
}

.section-rule {
  flex: 1;
  height: 1px;
  background: var(--rr-rule-strong);
}

.section-title {
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: var(--rr-text);
  margin: 0;
}

.section-description {
  margin-top: var(--rr-space-2);
  max-width: 52ch;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--rr-muted);
}

@media (max-width: 760px) {
  .section-header {
    grid-template-columns: 1fr;
    gap: var(--rr-space-2);
    margin-bottom: var(--rr-space-6);
  }

  .section-meta {
    height: auto;
    max-width: 160px;
  }
}
</style>
