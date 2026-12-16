<script setup lang="ts">
import { scaleLinear } from "d3-scale";
import type { Skill } from "@/domains/home/data/skills";

/**
 * Skills as a compact heat strip: ten cells per skill (10% each), shaded
 * darker towards the top of the scale, with the last cell filled in part.
 */
const props = defineProps<{
  skills: Skill[];
}>();

const CELLS = 10;
const { highlight, clear, isActive, isFaded } = useTechHighlight();
const rootRef = ref<HTMLElement | null>(null);
const { pending } = useRevealOnScroll(rootRef);

const intensity = scaleLinear()
  .domain([0, CELLS - 1])
  .range([0.35, 1]);

const rows = computed(() =>
  props.skills.map((skill) => ({
    ...skill,
    cells: Array.from({ length: CELLS }, (_, index) => ({
      fill: Math.min(1, Math.max(0, (skill.level - index * 10) / 10)),
      opacity: intensity(index),
    })),
  })),
);
</script>

<template>
  <div ref="rootRef" class="skill-heatmap" :class="{ 'is-pending': pending }">
    <ul class="skill-rows" role="list">
      <li
        v-for="(skill, rowIndex) in rows"
        :key="skill.name"
        class="skill-row"
        :class="{
          'is-active': isActive(skill.name),
          'is-faded': isFaded([skill.name]),
        }"
        @mouseenter="highlight(skill.name)"
        @mouseleave="clear()"
      >
        <v-icon :icon="skill.icon" size="18" class="skill-icon"></v-icon>
        <span class="skill-name">{{ skill.name }}</span>
        <span class="skill-strip" aria-hidden="true">
          <span
            v-for="(cell, cellIndex) in skill.cells"
            :key="cellIndex"
            class="skill-cell"
          >
            <span
              class="skill-cell-fill"
              :style="{
                width: `${cell.fill * 100}%`,
                opacity: cell.opacity,
                transitionDelay: `${rowIndex * 30 + cellIndex * 25}ms`,
              }"
            ></span>
          </span>
        </span>
        <span class="skill-level rr-mono">
          {{ skill.level }}<span class="skill-unit">%</span>
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.skill-rows {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: var(--rr-space-8);
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 1px solid var(--rr-rule);
}

.skill-row {
  display: grid;
  grid-template-columns: 24px minmax(96px, 1fr) minmax(120px, 2fr) 48px;
  align-items: center;
  gap: var(--rr-space-2);
  padding: 14px 0;
  border-bottom: 1px solid var(--rr-rule);
}

.skill-row {
  transition: opacity 300ms var(--rr-ease);
}

.skill-row.is-faded {
  opacity: 0.35;
}

.skill-row.is-active .skill-name,
.skill-row.is-active .skill-icon {
  color: var(--rr-accent);
}

.skill-icon {
  color: var(--rr-muted);
}

.skill-name {
  font-size: 0.9375rem;
  color: var(--rr-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.skill-strip {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 3px;
  height: 14px;
}

.skill-cell {
  position: relative;
  background: var(--rr-cell-empty);
  border-radius: 1px;
  overflow: hidden;
}

.skill-cell-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--rr-accent);
  transform-origin: left;
  transition: transform 300ms var(--rr-ease);
}

.skill-level {
  text-align: right;
  font-size: 0.875rem;
  color: var(--rr-text);
}

.skill-unit {
  color: var(--rr-muted);
}

.is-pending .skill-cell-fill {
  transform: scaleX(0);
}

@media (max-width: 960px) {
  .skill-rows {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 420px) {
  .skill-row {
    grid-template-columns: 20px minmax(80px, 1fr) minmax(90px, 1.4fr) 40px;
    gap: 10px;
  }
}
</style>
