<script setup lang="ts">
// Contact CTA section component
</script>

<template>
  <section class="rr-section contact-section" data-spotlight="grid">
    <div class="contact-grid-bg" aria-hidden="true"></div>
    <div class="rr-container contact-inner">
      <h2 class="contact-title">Ready to bring your ideas to life?</h2>
      <p class="contact-text">
        Let's work together to build something amazing.
      </p>
      <div class="contact-actions">
        <v-btn
          href="mailto:mail@rifqi.dev"
          color="primary"
          variant="flat"
          size="x-large"
          append-icon="mdi-arrow-right"
          class="contact-btn"
          >Get in Touch</v-btn
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.contact-section {
  overflow: hidden;
}

.contact-grid-bg {
  position: absolute;
  inset: 0;
  background-image: linear-gradient(
      to right,
      var(--rr-grid) 1px,
      transparent 1px
    ),
    linear-gradient(to bottom, var(--rr-grid) 1px, transparent 1px);
  background-size: 72px 72px;
  /* Vuetify's reset sets no-repeat on every element */
  background-repeat: repeat;
  mask-image: linear-gradient(to bottom, transparent, #000 40%, transparent);
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent,
    #000 40%,
    transparent
  );
  pointer-events: none;
}

.contact-inner {
  position: relative;
}

.contact-title {
  max-width: 18ch;
  font-size: clamp(2.25rem, 5vw, 4rem);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.025em;
  color: var(--rr-text);
  margin-bottom: var(--rr-space-3);
}

.contact-text {
  font-size: 1.25rem;
  color: var(--rr-muted);
  margin-bottom: var(--rr-space-6);
}

.contact-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--rr-space-3);
}

.contact-btn {
  border-radius: var(--rr-radius);
}
</style>
