<script setup lang="ts">
import HeroChart from "./charts/HeroChart.vue";
import type { SiteStats } from "@/types/SiteStats";

// Hero section component for the home page. The chart is decoration drawn
// from real data; the hero must still render if the stats request fails.
const { data: stats } = useFetch<SiteStats>("/api/stats", {
  key: "site-stats",
});

const hasChart = computed(
  () =>
    !!stats.value &&
    stats.value.projects.length > 0 &&
    stats.value.technologies.length > 0,
);
</script>

<template>
  <section class="hero-section">
    <div class="hero-grid-bg" aria-hidden="true"></div>

    <div class="hero-inner rr-container">
      <div class="hero-content">
        <h1 class="hero-title">
          <img
            src="/logo.svg"
            alt="Rifqi Ruhyattamam"
            class="full-logo"
            width="450"
            height="120"
          />
        </h1>
        <p class="hero-description">
          Creating elegant solutions through clean code and modern technologies
        </p>
        <div class="hero-actions">
          <v-btn
            to="/projects"
            size="large"
            color="primary"
            variant="flat"
            class="hero-btn"
            append-icon="mdi-arrow-right"
            >View My Work</v-btn
          >
          <v-btn
            href="mailto:mail@rifqi.dev"
            size="large"
            variant="outlined"
            class="hero-btn hero-btn--ghost"
            >Get In Touch</v-btn
          >
        </div>
      </div>

      <div v-if="hasChart && stats" class="hero-visual">
        <HeroChart :stats="stats" />
      </div>
    </div>

    <div class="scroll-indicator rr-mono" aria-hidden="true">
      <span>Scroll to explore</span>
      <v-icon size="16">mdi-chevron-down</v-icon>
    </div>
  </section>
</template>

<style scoped>
.hero-section {
  position: relative;
  min-height: max(640px, 100vh);
  min-height: max(640px, 100svh);
  display: flex;
  align-items: center;
  padding: calc(64px + var(--rr-space-8)) 0 var(--rr-space-12);
  overflow: hidden;
}

/* 72px hairline grid, faded towards the edges */
.hero-grid-bg {
  position: absolute;
  inset: 0;
  background-image: linear-gradient(
      to right,
      var(--rr-grid) 1px,
      transparent 1px
    ),
    linear-gradient(to bottom, var(--rr-grid) 1px, transparent 1px);
  background-size: 72px 72px;
  background-position: center center;
  mask-image: radial-gradient(
    ellipse 80% 70% at 50% 45%,
    #000 30%,
    transparent 100%
  );
  -webkit-mask-image: radial-gradient(
    ellipse 80% 70% at 50% 45%,
    #000 30%,
    transparent 100%
  );
  pointer-events: none;
}

.hero-grid-bg::after {
  content: "";
  position: absolute;
  width: 640px;
  height: 640px;
  right: -120px;
  top: 10%;
  background: radial-gradient(
    circle,
    var(--rr-accent-soft) 0%,
    transparent 65%
  );
  filter: blur(20px);
}

.hero-inner {
  position: relative;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--rr-space-3);
  align-items: center;
}

/* No entrance animation on the text: it's the LCP element. */
.hero-content {
  grid-column: 1 / span 6;
}

.hero-visual {
  grid-column: 7 / span 6;
  padding: var(--rr-space-3);
  border: 1px solid var(--rr-rule);
  border-radius: var(--rr-radius);
  background: color-mix(in srgb, var(--rr-surface) 70%, transparent);
  backdrop-filter: blur(4px);
  animation: rr-rise 600ms 120ms var(--rr-ease) both;
}

.hero-title {
  margin: 0 0 var(--rr-space-3);
  line-height: 0;
}

.full-logo {
  display: block;
  width: min(100%, 480px);
  height: auto;
  /* The SVG has side bearing: line its first letter up with the text */
  transform: translateX(-4.4%);
  filter: var(--rr-logo-filter);
}

.hero-description {
  max-width: 34ch;
  font-size: clamp(1.125rem, 1.6vw, 1.375rem);
  line-height: 1.5;
  color: var(--rr-muted);
  margin-bottom: var(--rr-space-6);
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rr-space-2);
}

.hero-btn {
  min-width: 168px;
  border-radius: var(--rr-radius);
}

.hero-btn--ghost {
  color: var(--rr-text) !important;
  border-color: var(--rr-rule-strong) !important;
}

.hero-btn--ghost:hover {
  border-color: var(--rr-accent) !important;
}

.scroll-indicator {
  position: absolute;
  bottom: var(--rr-space-4);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--rr-muted);
}

.scroll-indicator .v-icon {
  animation: rr-nudge 2s ease-in-out infinite;
}

@keyframes rr-rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}

@keyframes rr-nudge {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(4px);
  }
}

@media (max-width: 900px) {
  .hero-section {
    align-items: flex-start;
  }

  .hero-content,
  .hero-visual {
    grid-column: 1 / -1;
  }

  .hero-visual {
    margin-top: var(--rr-space-8);
  }

  .scroll-indicator {
    display: none;
  }
}

@media (max-width: 600px) {
  .hero-actions {
    flex-direction: column;
  }

  .hero-btn {
    width: 100%;
  }

  .hero-visual {
    padding: var(--rr-space-2);
  }
}
</style>
