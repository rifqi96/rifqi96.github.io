<script setup lang="ts">
import type { Ref } from "vue";
import { scaleTime } from "d3-scale";
import { skills } from "@/domains/home/data/skills";
import type { SiteStats } from "@/types/SiteStats";

/*
 * Three stats, each with a small chart drawn from the portfolio data:
 * - Years: the career as one lane per role, with today pulsing
 * - Projects: one square per published project (hover for its name, click to
 *   jump to it), muted squares for the rest of the total
 * - Technologies: how many published projects use each technology
 * Everything is linked through the shared technology highlight.
 */

// Hand-kept totals: the published projects are only part of the work done
const START_YEAR = 2016;
const COMPLETED_PROJECTS = 35;
const FALLBACK_TECHNOLOGIES = 12;

const now = new Date();
const currentYear = now.getFullYear();
const experienceYears = currentYear - START_YEAR;

const { data: stats } = useFetch<SiteStats>("/api/stats", {
  key: "site-stats",
});
const { active, highlight, clear } = useTechHighlight();

const publishedProjects = computed(() => stats.value?.projects ?? []);
const totalProjects = computed(() =>
  Math.max(COMPLETED_PROJECTS, publishedProjects.value.length),
);
const technologyTotal = computed(() =>
  Math.max(stats.value?.technologyCount ?? 0, FALLBACK_TECHNOLOGIES),
);

// Numbers count up once, when the strip scrolls into view
const sectionRef = ref<HTMLElement | null>(null);
const { pending } = useRevealOnScroll(sectionRef);
const yearsCount = ref<number>(experienceYears);
const projectsCount = ref<number>(totalProjects.value);
const technologiesCount = ref<number>(technologyTotal.value);

const countTo = (target: Ref<number>, end: number, duration: number) => {
  const start = performance.now();
  const step = (time: number) => {
    const progress = Math.min(1, (time - start) / duration);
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
    technologiesCount.value = 0;
    return;
  }
  countTo(yearsCount, experienceYears, 900);
  countTo(projectsCount, totalProjects.value, 1100);
  countTo(technologiesCount, technologyTotal.value, 1000);
});

/* ---- Years: career lanes ---- */

const yearScale = scaleTime()
  .domain([new Date(START_YEAR, 0, 1), now])
  .range([0, 100])
  .clamp(true);

const years = Array.from(
  { length: experienceYears + 1 },
  (_, index) => START_YEAR + index,
);
const yearLines = years.map((year) => yearScale(new Date(year, 0, 1)));

const lanes = computed(() =>
  (stats.value?.roles ?? []).map((role) => {
    const start = yearScale(new Date(role.start));
    const end = yearScale(role.end ? new Date(role.end) : now);
    return {
      ...role,
      left: start,
      width: Math.max(1.5, end - start),
      current: !role.end,
    };
  }),
);
const laneHeight = computed(() =>
  Math.max(3, Math.min(6, Math.floor(28 / Math.max(1, lanes.value.length)))),
);
const hoveredRole = ref<number | null>(null);

/* ---- Projects: unit squares ---- */

const projectUnits = computed(() => {
  const published = publishedProjects.value.map((project) => ({
    key: project.id,
    project,
  }));
  const rest = Array.from(
    { length: totalProjects.value - published.length },
    (_, index) => ({ key: `other-${index}`, project: null }),
  );
  return [...published, ...rest];
});
const hoveredProject = ref<string | null>(null);

const openProject = (id: string) => {
  const card = document.getElementById(`project-${id}`);
  if (card) {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  navigateTo(`/projects#project-${id}`);
};

/* ---- Technologies: usage bars ---- */

const usageBars = computed(() => {
  const usage = stats.value?.usage ?? [];
  if (!usage.length) {
    // No data: fall back to the self-rated skill levels
    return skills.map((skill) => ({
      key: skill.name,
      name: skill.name,
      count: 0,
      height: skill.level,
    }));
  }
  const maxCount = Math.max(...usage.map((entry) => entry.count));
  return usage.map((entry) => ({
    ...entry,
    height: Math.max(8, (entry.count / maxCount) * 100),
  }));
});

const activeBar = computed(() =>
  usageBars.value.find((bar) => bar.key === active.value),
);

/* ---- Captions under each chart ---- */

const yearsCaption = computed(() => {
  const role =
    hoveredRole.value === null ? null : lanes.value[hoveredRole.value];
  return role
    ? { left: role.position, right: role.company }
    : { left: String(START_YEAR), right: String(currentYear) };
});

const projectsCaption = computed(() => {
  const project = publishedProjects.value.find(
    (entry) => entry.id === hoveredProject.value,
  );
  if (project) return { left: project.title, right: "" };
  if (active.value !== null && publishedProjects.value.length) {
    const key = active.value;
    const using = publishedProjects.value.filter((entry) =>
      entry.technologies.includes(key),
    ).length;
    const name =
      stats.value?.usage.find((entry) => entry.key === key)?.name ?? key;
    return {
      left: name,
      right: `${using}/${publishedProjects.value.length} published`,
    };
  }
  return {
    left: `${publishedProjects.value.length} published`,
    right: `${totalProjects.value} total`,
  };
});

const technologiesCaption = computed(() => {
  const bar = activeBar.value ?? usageBars.value[0];
  if (!bar) return { left: "", right: "" };
  return {
    left: bar.name,
    right: bar.count ? `${bar.count} project${bar.count === 1 ? "" : "s"}` : "",
  };
});
</script>

<template>
  <section
    ref="sectionRef"
    class="stats-section"
    data-spotlight="glow"
    :class="{ 'is-pending': pending }"
  >
    <div class="rr-container">
      <dl class="stats-grid">
        <!-- Years -->
        <div class="stat-item">
          <dt class="stat-label">Years Experience</dt>
          <dd class="stat-number rr-mono">{{ yearsCount }}+</dd>
          <dd class="stat-graphic">
            <div
              v-if="lanes.length"
              class="career"
              aria-hidden="true"
              @mouseleave="hoveredRole = null"
            >
              <span
                v-for="(line, index) in yearLines"
                :key="index"
                class="career-gridline"
                :style="{ left: `${line}%` }"
              ></span>
              <div
                v-for="(lane, index) in lanes"
                :key="`${lane.company}-${lane.start}`"
                class="career-lane"
                :style="{ height: `${laneHeight}px` }"
                @mouseenter="hoveredRole = index"
              >
                <span
                  class="career-bar"
                  :class="{
                    'is-current': lane.current,
                    'is-active': hoveredRole === index,
                  }"
                  :style="{
                    left: `${lane.left}%`,
                    width: `${lane.width}%`,
                    transitionDelay: `${index * 80}ms`,
                  }"
                ></span>
              </div>
              <span class="career-now">
                <span class="career-pulse"></span>
              </span>
            </div>
            <div v-else class="year-ruler" aria-hidden="true">
              <span
                v-for="(year, index) in years"
                :key="year"
                class="year-tick"
                :class="{ 'is-now': year === currentYear }"
                :style="{ transitionDelay: `${index * 40}ms` }"
              ></span>
            </div>
            <div class="stat-caption rr-mono" aria-hidden="true">
              <span>{{ yearsCaption.left }}</span>
              <span>{{ yearsCaption.right }}</span>
            </div>
          </dd>
        </div>

        <!-- Projects -->
        <div class="stat-item">
          <dt class="stat-label">Projects Completed</dt>
          <dd class="stat-number rr-mono">{{ projectsCount }}+</dd>
          <dd class="stat-graphic">
            <div
              class="unit-grid"
              aria-hidden="true"
              @mouseleave="hoveredProject = null"
            >
              <span
                v-for="(unit, index) in projectUnits"
                :key="unit.key"
                class="unit"
                :class="{
                  'is-published': !!unit.project,
                  'is-hovered': unit.project?.id === hoveredProject,
                  'is-lit':
                    !!unit.project &&
                    active !== null &&
                    unit.project.technologies.includes(active),
                  'is-faded':
                    active !== null &&
                    !unit.project?.technologies.includes(active),
                }"
                :style="{ transitionDelay: `${index * 18}ms` }"
                @mouseenter="hoveredProject = unit.project?.id ?? null"
                @click="unit.project && openProject(unit.project.id)"
              ></span>
            </div>
            <div class="stat-caption rr-mono" aria-hidden="true">
              <span>{{ projectsCaption.left }}</span>
              <span>{{ projectsCaption.right }}</span>
            </div>
          </dd>
        </div>

        <!-- Technologies -->
        <div class="stat-item">
          <dt class="stat-label">Technologies Mastered</dt>
          <dd class="stat-number rr-mono">{{ technologiesCount }}+</dd>
          <dd class="stat-graphic">
            <div class="mini-bars" aria-hidden="true">
              <span
                v-for="(bar, index) in usageBars"
                :key="bar.key"
                class="mini-bar-slot"
                @mouseenter="highlight(bar.name)"
                @mouseleave="clear()"
              >
                <span
                  class="mini-bar"
                  :class="{
                    'is-top': index === 0 && active === null,
                    'is-active': activeBar?.key === bar.key,
                    'is-faded': active !== null && activeBar?.key !== bar.key,
                  }"
                  :style="{
                    height: `${bar.height}%`,
                    transitionDelay: `${index * 40}ms`,
                  }"
                ></span>
              </span>
            </div>
            <div class="stat-caption rr-mono" aria-hidden="true">
              <span>{{ technologiesCaption.left }}</span>
              <span>{{ technologiesCaption.right }}</span>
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
}

.stat-item {
  display: flex;
  flex-direction: column;
  min-width: 0;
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
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 60px;
}

.stat-caption {
  display: flex;
  justify-content: space-between;
  gap: var(--rr-space-2);
  margin-top: 6px;
  min-height: 1.4em;
  font-size: 0.6875rem;
  color: var(--rr-muted);
}

.stat-caption span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-caption span:first-child {
  color: var(--rr-text);
}

/* Years: one lane per role on a 2016 → today axis */
.career {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 3px;
  height: 36px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--rr-rule-strong);
}

.career-gridline {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--rr-rule);
}

.career-lane {
  position: relative;
  cursor: default;
}

.career-bar {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 1px;
  background: var(--rr-muted);
  opacity: 0.7;
  transform-origin: left;
  transition:
    transform 500ms var(--rr-ease),
    background-color var(--rr-duration) var(--rr-ease),
    opacity var(--rr-duration) var(--rr-ease);
}

.career-bar.is-current {
  background: var(--rr-accent);
  opacity: 1;
}

.career-bar.is-active {
  background: var(--rr-text);
  opacity: 1;
}

.career-now {
  position: absolute;
  right: 0;
  top: 0;
  bottom: -1px;
  width: 1px;
  background: var(--rr-accent);
}

.career-pulse {
  position: absolute;
  top: -3px;
  left: -3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--rr-accent);
}

.career-pulse::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--rr-accent);
  animation: rr-pulse 2.4s var(--rr-ease) infinite;
}

/* Fallback without role data: one tick per year */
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
  grid-template-columns: repeat(18, 8px);
  gap: 3px;
}

.unit {
  width: 8px;
  height: 8px;
  border-radius: 1px;
  background: var(--rr-cell-empty);
  transition:
    opacity 200ms var(--rr-ease),
    transform 200ms var(--rr-ease),
    background-color 200ms var(--rr-ease);
}

.unit.is-published {
  background: var(--rr-accent);
  opacity: 0.85;
  cursor: pointer;
}

.unit.is-published:hover,
.unit.is-hovered {
  opacity: 1;
  transform: scale(1.5);
}

.unit.is-lit {
  opacity: 1;
  transform: scale(1.25);
}

.unit.is-faded {
  opacity: 0.25;
}

/* Technologies: projects per technology */
.mini-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 36px;
  border-bottom: 1px solid var(--rr-rule-strong);
}

.mini-bar-slot {
  display: flex;
  align-items: flex-end;
  flex: 1;
  max-width: 14px;
  height: 100%;
  cursor: default;
}

.mini-bar {
  width: 100%;
  background: var(--rr-muted);
  opacity: 0.7;
  transform-origin: bottom;
  transition:
    transform 400ms var(--rr-ease),
    opacity var(--rr-duration) var(--rr-ease),
    background-color var(--rr-duration) var(--rr-ease);
}

.mini-bar.is-top,
.mini-bar.is-active {
  background: var(--rr-accent);
  opacity: 1;
}

.mini-bar.is-faded {
  opacity: 0.3;
}

/* Start state while waiting to scroll into view */
.is-pending .year-tick,
.is-pending .mini-bar {
  transform: scaleY(0);
}

.is-pending .career-bar {
  transform: scaleX(0);
}

.is-pending .unit {
  opacity: 0;
  transform: scale(0.3);
}

@keyframes rr-pulse {
  0% {
    transform: scale(1);
    opacity: 0.6;
  }
  80%,
  100% {
    transform: scale(3);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .career-pulse::after {
    animation: none;
  }
}

@media (max-width: 640px) {
  .stats-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .stat-item {
    border-left: 0;
    padding-left: 0;
  }

  .stat-item + .stat-item {
    border-top: 1px solid var(--rr-rule);
  }
}

@media (max-width: 480px) {
  .stat-item {
    padding: var(--rr-space-4) var(--rr-space-2);
  }

  .unit-grid {
    grid-template-columns: repeat(14, 8px);
  }
}
</style>
