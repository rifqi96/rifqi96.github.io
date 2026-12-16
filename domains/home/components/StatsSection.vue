<script setup lang="ts">
import type { Ref } from "vue";
import { skills } from "@/domains/home/data/skills";

// Stats data (values unchanged from the previous design)
const START_YEAR = 2016;
const currentYear = new Date().getFullYear();
const experienceYears = currentYear - START_YEAR; // Calculate years since 2016
const completedProjects = 35; // Adjust based on your portfolio

// Server and first paint show the final numbers. Below the fold, they count
// up once when the section scrolls into view.
const sectionRef = ref<HTMLElement | null>(null);
const { pending } = useRevealOnScroll(sectionRef);
const yearsCount = ref<number>(experienceYears);
const projectsCount = ref<number>(completedProjects);

const countTo = (target: Ref<number>, end: number, duration: number) => {
  const start = performance.now();
  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    target.value = Math.round(end * eased);
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

watch(pending, (isPending) => {
  if (isPending) {
    yearsCount.value = 0;
    projectsCount.value = 0;
    return;
  }
  countTo(yearsCount, experienceYears, 900);
  countTo(projectsCount, completedProjects, 1100);
});

// Mini graphics
const years = Array.from(
  { length: experienceYears + 1 },
  (_, index) => START_YEAR + index,
);
const projectUnits = Array.from({ length: completedProjects }, (_, i) => i);
</script>

<template>
  <section
    ref="sectionRef"
    class="stats-section"
    :class="{ 'is-pending': pending }"
  >
    <div class="rr-container">
      <dl class="stats-grid">
        <div class="stat-item">
          <dt class="stat-label">Years Experience</dt>
          <dd class="stat-number rr-mono">{{ yearsCount }}+</dd>
          <dd class="stat-graphic" aria-hidden="true">
            <div class="year-ruler">
              <span
                v-for="(year, index) in years"
                :key="year"
                class="year-tick"
                :class="{ 'is-now': year === currentYear }"
                :style="{ transitionDelay: `${index * 40}ms` }"
              ></span>
            </div>
            <div class="graphic-axis rr-mono">
              <span>{{ START_YEAR }}</span>
              <span>{{ currentYear }}</span>
            </div>
          </dd>
        </div>

        <div class="stat-item">
          <dt class="stat-label">Projects Completed</dt>
          <dd class="stat-number rr-mono">{{ projectsCount }}+</dd>
          <dd class="stat-graphic" aria-hidden="true">
            <div class="unit-grid">
              <span
                v-for="unit in projectUnits"
                :key="unit"
                class="unit"
                :style="{ transitionDelay: `${unit * 18}ms` }"
              ></span>
            </div>
          </dd>
        </div>

        <div class="stat-item">
          <dt class="stat-label">Technologies Mastered</dt>
          <dd class="stat-number rr-mono">12+</dd>
          <dd class="stat-graphic" aria-hidden="true">
            <div class="mini-bars">
              <span
                v-for="(skill, index) in skills"
                :key="skill.name"
                class="mini-bar"
                :title="`${skill.name} ${skill.level}%`"
                :style="{
                  height: `${skill.level}%`,
                  transitionDelay: `${index * 40}ms`,
                }"
              ></span>
            </div>
          </dd>
        </div>

        <div class="stat-item">
          <dt class="stat-label">Client Satisfaction</dt>
          <dd class="stat-number rr-mono">100%</dd>
          <dd class="stat-graphic" aria-hidden="true">
            <div class="meter"><span class="meter-fill"></span></div>
            <div class="graphic-axis rr-mono">
              <span>0</span>
              <span>100</span>
            </div>
          </dd>
        </div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.stats-section {
  border-top: 1px solid var(--rr-rule);
  border-bottom: 1px solid var(--rr-rule);
  background: var(--rr-surface);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 0;
}

.stat-item {
  display: flex;
  flex-direction: column;
  padding: var(--rr-space-6) var(--rr-space-3);
  border-left: 1px solid var(--rr-rule);
}

.stat-item:first-child {
  border-left: 0;
  padding-left: 0;
}

.stat-item dd {
  margin: 0;
}

.stat-label {
  order: 2;
  margin-top: 4px;
  font-size: 0.9375rem;
  color: var(--rr-muted);
}

.stat-number {
  order: 1;
  font-size: clamp(2.25rem, 4vw, 3.25rem);
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--rr-text);
}

.stat-graphic {
  order: 3;
  margin-top: var(--rr-space-3) !important;
  height: 44px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.graphic-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 0.6875rem;
  color: var(--rr-muted);
}

/* Years: one tick per year */
.year-ruler {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  height: 20px;
  border-bottom: 1px solid var(--rr-rule-strong);
}

.year-tick {
  width: 1px;
  height: 10px;
  background: var(--rr-muted);
  transition: transform 300ms var(--rr-ease);
  transform-origin: bottom;
}

.year-tick.is-now {
  width: 2px;
  height: 20px;
  background: var(--rr-accent);
}

/* Projects: one square per project */
.unit-grid {
  display: grid;
  grid-template-columns: repeat(18, 6px);
  gap: 3px;
}

.unit {
  width: 6px;
  height: 6px;
  border-radius: 1px;
  background: var(--rr-accent);
  opacity: 0.85;
  transition:
    opacity 200ms var(--rr-ease),
    transform 200ms var(--rr-ease);
}

/* Technologies: proficiency of each skill */
.mini-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 44px;
  border-bottom: 1px solid var(--rr-rule-strong);
}

.mini-bar {
  flex: 1;
  max-width: 10px;
  background: var(--rr-muted);
  opacity: 0.7;
  transform-origin: bottom;
  transition: transform 400ms var(--rr-ease);
}

.mini-bar:first-child {
  background: var(--rr-accent);
  opacity: 1;
}

/* Satisfaction: full meter */
.meter {
  height: 4px;
  background: var(--rr-cell-empty);
  border-radius: 2px;
  overflow: hidden;
}

.meter-fill {
  display: block;
  height: 100%;
  width: 100%;
  background: var(--rr-accent);
  transform-origin: left;
  transition: transform 900ms var(--rr-ease);
}

/* Start state while waiting to scroll into view */
.is-pending .year-tick,
.is-pending .mini-bar {
  transform: scaleY(0);
}

.is-pending .unit {
  opacity: 0;
  transform: scale(0.3);
}

.is-pending .meter-fill {
  transform: scaleX(0);
}

@media (max-width: 960px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat-item:nth-child(3) {
    border-left: 0;
    padding-left: 0;
  }

  .stat-item:nth-child(n + 3) {
    border-top: 1px solid var(--rr-rule);
  }
}

@media (max-width: 480px) {
  .stat-item {
    padding: var(--rr-space-4) var(--rr-space-2);
  }

  .unit-grid {
    grid-template-columns: repeat(12, 6px);
  }
}
</style>
