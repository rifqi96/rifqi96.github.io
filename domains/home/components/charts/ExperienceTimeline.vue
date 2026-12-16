<script setup lang="ts">
import { max, min } from "d3-array";
import { scaleTime } from "d3-scale";
import type { WorkExperience } from "@/types/WorkExperience";

/**
 * Roles as a Gantt-like timeline: one row per role, a bar from start to end
 * date on a shared year axis. Bars link to the role's details below the
 * chart; hovering either side highlights both.
 */
const props = defineProps<{
  jobs: WorkExperience[];
  /** Index of the highlighted role (shared with the details list) */
  active: number | null;
}>();

const emit = defineEmits<{
  (event: "update:active", value: number | null): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const { pending } = useRevealOnScroll(rootRef);

const now = new Date();
const { active: activeTech, isFaded } = useTechHighlight();

const spans = computed(() =>
  props.jobs.map((job) => {
    const start = new Date(job.start_date);
    const end = job.end_date ? new Date(job.end_date) : now;
    return { job, start, end, ongoing: !job.end_date };
  }),
);

const x = computed(() => {
  const first = min(spans.value, (span) => span.start) ?? now;
  const last = max(spans.value, (span) => span.end) ?? now;
  const domainStart = new Date(first.getFullYear(), 0, 1);
  // End at today (or the latest end date), not at the end of the year
  const domainEnd = last > now ? last : now;
  return scaleTime().domain([domainStart, domainEnd]).range([0, 100]);
});

const ticks = computed(() => {
  const [start, end] = x.value.domain();
  const years: { year: number; left: number }[] = [];
  for (let year = start.getFullYear(); year <= end.getFullYear(); year++) {
    years.push({ year, left: x.value(new Date(year, 0, 1)) });
  }
  // Keep labels readable when the range is long
  const step = years.length > 12 ? 2 : 1;
  return years.map((tick, index) => ({
    ...tick,
    labelled: index % step === 0 || index === years.length - 1,
  }));
});

const nowLeft = computed(() => x.value(now));

const bars = computed(() =>
  spans.value.map((span) => {
    const left = x.value(span.start);
    const right = x.value(span.end);
    return {
      ...span,
      left,
      width: Math.max(0.8, right - left),
    };
  }),
);

const formatMonth = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", year: "numeric" });

const setActive = (value: number | null) => emit("update:active", value);

/** The role uses the technology highlighted elsewhere on the page */
const isTechMatch = (job: WorkExperience) =>
  activeTech.value !== null && !isFaded(job.technologies);
</script>

<template>
  <div
    ref="rootRef"
    class="timeline-chart"
    :class="{ 'is-pending': pending }"
    @mouseleave="setActive(null)"
  >
    <!-- Year axis -->
    <div class="timeline-axis-row" aria-hidden="true">
      <span></span>
      <div class="timeline-axis rr-mono">
        <span
          v-for="tick in ticks"
          :key="tick.year"
          class="timeline-tick"
          :style="{ left: `${tick.left}%` }"
        >
          <span v-if="tick.labelled">{{ tick.year }}</span>
        </span>
      </div>
    </div>

    <ol class="timeline-rows" role="list">
      <li
        v-for="(bar, index) in bars"
        :key="bar.job.id ?? index"
        class="timeline-row"
        :class="{
          'is-active': active === index || isTechMatch(bar.job),
          'is-dimmed':
            (active !== null && active !== index) ||
            isFaded(bar.job.technologies),
        }"
        @mouseenter="setActive(index)"
      >
        <div class="timeline-label">
          <span class="timeline-position">{{ bar.job.position }}</span>
          <span class="timeline-company rr-mono">{{ bar.job.company }}</span>
        </div>

        <div class="timeline-track">
          <span
            v-for="tick in ticks"
            :key="tick.year"
            class="timeline-gridline"
            :style="{ left: `${tick.left}%` }"
            aria-hidden="true"
          ></span>
          <span
            class="timeline-now"
            :style="{ left: `${nowLeft}%` }"
            aria-hidden="true"
          ></span>
          <a
            :href="`#experience-${index}`"
            class="timeline-bar"
            :class="{ 'is-ongoing': bar.ongoing }"
            :style="{
              left: `${bar.left}%`,
              width: `${bar.width}%`,
              transitionDelay: `${index * 60}ms`,
            }"
            :aria-label="`${bar.job.position} at ${
              bar.job.company
            }, ${formatMonth(bar.start)} to ${
              bar.ongoing ? 'Present' : formatMonth(bar.end)
            }`"
            @focus="setActive(index)"
            @blur="setActive(null)"
          ></a>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.timeline-chart {
  --label-width: minmax(180px, 3fr);
  --track-width: 9fr;
}

.timeline-axis-row,
.timeline-row {
  display: grid;
  grid-template-columns: var(--label-width) var(--track-width);
  gap: var(--rr-space-3);
}

.timeline-axis {
  position: relative;
  height: 24px;
  font-size: 0.6875rem;
  color: var(--rr-muted);
}

.timeline-tick {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
}

.timeline-tick:first-child {
  transform: none;
}

.timeline-rows {
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 1px solid var(--rr-rule-strong);
}

.timeline-row {
  align-items: center;
  min-height: 52px;
  border-bottom: 1px solid var(--rr-rule);
  transition: opacity var(--rr-duration) var(--rr-ease);
}

.timeline-row.is-dimmed {
  opacity: 0.5;
}

.timeline-label {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 8px 0;
}

.timeline-position {
  font-size: 0.9375rem;
  color: var(--rr-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.timeline-company {
  font-size: 0.75rem;
  color: var(--rr-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.timeline-track {
  position: relative;
  height: 52px;
}

.timeline-gridline {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--rr-rule);
}

.timeline-now {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--rr-accent);
  opacity: 0.5;
}

.timeline-bar {
  position: absolute;
  top: 50%;
  height: 12px;
  margin-top: -6px;
  border-radius: 2px;
  background: var(--rr-muted);
  transform-origin: left;
  transition:
    transform 600ms var(--rr-ease),
    background-color var(--rr-duration) var(--rr-ease);
}

.timeline-bar.is-ongoing {
  background: linear-gradient(
    to right,
    var(--rr-accent) 70%,
    color-mix(in srgb, var(--rr-accent) 30%, transparent)
  );
}

.timeline-row.is-active .timeline-bar {
  background: var(--rr-accent);
}

.is-pending .timeline-bar {
  transform: scaleX(0);
}

@media (max-width: 760px) {
  .timeline-axis-row,
  .timeline-row {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .timeline-axis-row > span:first-child {
    display: none;
  }

  .timeline-label {
    padding: 12px 0 0;
  }

  .timeline-track {
    height: 28px;
  }
}
</style>
