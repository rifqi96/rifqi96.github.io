<script setup lang="ts">
import { scaleBand, scaleLinear } from "d3-scale";
import type { SiteStats } from "@/types/SiteStats";

/**
 * Technology × project matrix of the published projects: one row per
 * technology (most used first), one column per project, a filled dot where
 * the project uses the technology, and a bar with the row total.
 *
 * Drawn as an SVG with a fixed viewBox so the server renders it in its final
 * state and it scales with its container. Dots fade in with a CSS animation
 * on first paint (no JavaScript needed).
 */
const props = defineProps<{
  stats: SiteStats;
}>();

// The viewBox follows the container width (between these bounds), so text
// stays legible on phones instead of shrinking with the drawing. The server
// renders the widest layout.
const MAX_WIDTH = 560;
const MIN_WIDTH = 360;
const ROW_HEIGHT = 34;
const AXIS_HEIGHT = 28;
const GAP = 16;

const figureRef = ref<HTMLElement | null>(null);
const chartWidth = ref(MAX_WIDTH);
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  if (!figureRef.value || typeof ResizeObserver === "undefined") return;
  resizeObserver = new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    chartWidth.value = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
  });
  resizeObserver.observe(figureRef.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});

// Narrow layouts give the matrix more of the width
const isCompact = computed(() => chartWidth.value < 460);
const LABEL_WIDTH = computed(() => (isCompact.value ? 72 : 104));
const TOTAL_WIDTH = computed(() => (isCompact.value ? 48 : 92));

const rows = computed(() => props.stats.technologies);
const hoveredColumn = ref<number | null>(null);

// Rows follow the technology highlighted anywhere on the page. -1: the
// highlighted technology isn't one of the rows, so every row fades.
const { active, highlight, clear } = useTechHighlight();
const activeRow = computed<number | null>(() =>
  active.value === null
    ? null
    : rows.value.findIndex((row) => row.key === active.value),
);

const columns = computed(() => props.stats.projects);
const height = computed(() => rows.value.length * ROW_HEIGHT + AXIS_HEIGHT);

const x = computed(() =>
  scaleBand<number>()
    .domain(columns.value.map((_, index) => index))
    .range([LABEL_WIDTH.value, chartWidth.value - TOTAL_WIDTH.value - GAP])
    .paddingInner(0.1),
);

const y = computed(() =>
  scaleBand<number>()
    .domain(rows.value.map((_, index) => index))
    .range([0, rows.value.length * ROW_HEIGHT]),
);

const totalScale = computed(() =>
  scaleLinear()
    .domain([0, Math.max(1, ...rows.value.map((row) => row.count))])
    .range([0, TOTAL_WIDTH.value - 28]),
);

const radius = computed(() =>
  Math.max(3, Math.min(x.value.bandwidth(), ROW_HEIGHT) * 0.28),
);

const cells = computed(() =>
  rows.value.flatMap((row, rowIndex) => {
    const used = new Set(row.projects);
    return columns.value.map((_, columnIndex) => ({
      key: `${row.key}-${columnIndex}`,
      row: rowIndex,
      column: columnIndex,
      used: used.has(columnIndex),
      cx: (x.value(columnIndex) ?? 0) + x.value.bandwidth() / 2,
      cy: (y.value(rowIndex) ?? 0) + ROW_HEIGHT / 2,
    }));
  }),
);

const caption = computed(() => {
  if (hoveredColumn.value !== null) {
    const project = columns.value[hoveredColumn.value];
    const technologies = rows.value
      .filter((row) => row.projects.includes(hoveredColumn.value as number))
      .map((row) => row.name);
    return technologies.length
      ? `${project.title} · ${technologies.join(", ")}`
      : project.title;
  }
  if (active.value !== null) {
    const key = active.value;
    const count = columns.value.filter((project) =>
      project.technologies.includes(key),
    ).length;
    const name =
      props.stats.usage.find((entry) => entry.key === key)?.name ??
      rows.value.find((row) => row.key === key)?.name ??
      key;
    return `${name} · ${count}/${columns.value.length}`;
  }
  return "";
});

const isDimmed = (row: number, column: number) =>
  (hoveredColumn.value !== null && hoveredColumn.value !== column) ||
  (activeRow.value !== null && activeRow.value !== row);

/** Column of a project that uses the highlighted technology */
const isColumnLit = (column: number) =>
  hoveredColumn.value === column ||
  (active.value !== null &&
    !!columns.value[column]?.technologies.includes(active.value));

/*
 * Lens: dots near the pointer grow, like a magnifier passed over the matrix.
 * The pointer position is read once per animation frame.
 */
const LENS_RADIUS = 56;
const svgRef = ref<SVGSVGElement | null>(null);
const lens = ref<{ x: number; y: number } | null>(null);
let lensFrame = 0;
let nextLens: { x: number; y: number } | null = null;

const onPointerMove = (event: PointerEvent) => {
  const svg = svgRef.value;
  if (!svg || event.pointerType === "touch") return;
  const rect = svg.getBoundingClientRect();
  const scale = chartWidth.value / rect.width;
  nextLens = {
    x: (event.clientX - rect.left) * scale,
    y: (event.clientY - rect.top) * scale,
  };
  if (!lensFrame) {
    lensFrame = requestAnimationFrame(() => {
      lensFrame = 0;
      lens.value = nextLens;
    });
  }
};

const cellRadius = (cell: { used: boolean; cx: number; cy: number }) => {
  const base = cell.used ? radius.value : radius.value * 0.45;
  if (!lens.value) return base;
  const distance = Math.hypot(cell.cx - lens.value.x, cell.cy - lens.value.y);
  const strength = Math.max(0, 1 - distance / LENS_RADIUS);
  return base * (1 + 0.7 * strength * strength);
};

const pad = (value: number) => String(value + 1).padStart(2, "0");

// Label every column when there's room, otherwise every other one
const tickStep = computed(() => (x.value.bandwidth() < 18 ? 2 : 1));

const clearHover = () => {
  hoveredColumn.value = null;
  clear();
  if (lensFrame) cancelAnimationFrame(lensFrame);
  lensFrame = 0;
  lens.value = null;
};

onBeforeUnmount(() => {
  if (lensFrame) cancelAnimationFrame(lensFrame);
});
</script>

<template>
  <figure
    ref="figureRef"
    class="hero-chart"
    @mouseleave="clearHover"
    @pointermove="onPointerMove"
  >
    <svg
      ref="svgRef"
      :viewBox="`0 0 ${chartWidth} ${height}`"
      role="img"
      aria-labelledby="hero-chart-title hero-chart-desc"
      class="hero-chart__svg"
    >
      <title id="hero-chart-title">
        Technologies across published projects
      </title>
      <desc id="hero-chart-desc">
        A matrix of the {{ rows.length }} most used technologies (rows) across
        {{ columns.length }} published projects (columns).
      </desc>

      <!-- Column guides -->
      <g aria-hidden="true">
        <rect
          v-for="(project, column) in columns"
          :key="`col-${column}`"
          :x="x(column)"
          y="0"
          :width="x.bandwidth()"
          :height="rows.length * ROW_HEIGHT"
          class="hero-chart__column"
          :class="{ 'is-active': isColumnLit(column) }"
          @mouseenter="
            hoveredColumn = column;
            clear();
          "
        />
      </g>

      <!-- Row labels, rules and totals -->
      <g
        v-for="(row, rowIndex) in rows"
        :key="row.key"
        class="hero-chart__row"
        :class="{
          'is-dimmed': activeRow !== null && activeRow !== rowIndex,
          'is-active': activeRow === rowIndex,
        }"
        aria-hidden="true"
        @mouseenter="
          highlight(row.name);
          hoveredColumn = null;
        "
      >
        <!-- Hover areas for the label and the total (the matrix itself
             belongs to the project columns) -->
        <rect
          x="0"
          :y="y(rowIndex)"
          :width="LABEL_WIDTH"
          :height="ROW_HEIGHT"
          class="hero-chart__hit"
        />
        <rect
          :x="chartWidth - TOTAL_WIDTH - GAP / 2"
          :y="y(rowIndex)"
          :width="TOTAL_WIDTH + GAP / 2"
          :height="ROW_HEIGHT"
          class="hero-chart__hit"
        />
        <line
          :x1="0"
          :x2="chartWidth"
          :y1="(y(rowIndex) ?? 0) + ROW_HEIGHT"
          :y2="(y(rowIndex) ?? 0) + ROW_HEIGHT"
          class="hero-chart__rule"
        />
        <text
          x="0"
          :y="(y(rowIndex) ?? 0) + ROW_HEIGHT / 2"
          dominant-baseline="central"
          class="hero-chart__label"
          :class="{ 'is-top': rowIndex === 0 }"
        >
          {{ row.name }}
        </text>
        <rect
          :x="chartWidth - TOTAL_WIDTH"
          :y="(y(rowIndex) ?? 0) + ROW_HEIGHT / 2 - 2"
          :width="totalScale(row.count)"
          height="4"
          class="hero-chart__total-bar"
          :class="{ 'is-top': rowIndex === 0 }"
          :style="{ animationDelay: `${300 + rowIndex * 60}ms` }"
        />
        <text
          :x="chartWidth"
          :y="(y(rowIndex) ?? 0) + ROW_HEIGHT / 2"
          dominant-baseline="central"
          text-anchor="end"
          class="hero-chart__count"
        >
          {{ row.count }}
        </text>
      </g>

      <!-- Cells -->
      <g aria-hidden="true" pointer-events="none">
        <circle
          v-for="cell in cells"
          :key="cell.key"
          :cx="cell.cx"
          :cy="cell.cy"
          :r="cellRadius(cell)"
          class="hero-chart__cell"
          :class="{
            'is-used': cell.used,
            'is-top': cell.row === 0,
            'is-dimmed': isDimmed(cell.row, cell.column),
          }"
          :style="{ animationDelay: `${cell.column * 45 + cell.row * 20}ms` }"
        />
      </g>

      <!-- Lens outline -->
      <circle
        v-if="lens"
        :cx="lens.x"
        :cy="lens.y"
        :r="LENS_RADIUS"
        class="hero-chart__lens"
        aria-hidden="true"
        pointer-events="none"
      />

      <!-- Column axis -->
      <g aria-hidden="true">
        <template v-for="(project, column) in columns" :key="`tick-${column}`">
          <text
            v-if="column % tickStep === 0"
            :x="(x(column) ?? 0) + x.bandwidth() / 2"
            :y="rows.length * ROW_HEIGHT + 20"
            text-anchor="middle"
            class="hero-chart__tick"
            :class="{ 'is-active': isColumnLit(column) }"
          >
            {{ pad(column) }}
          </text>
        </template>
      </g>
    </svg>

    <figcaption class="hero-chart__caption rr-mono" aria-live="polite">
      {{ caption }}&nbsp;
    </figcaption>

    <table class="rr-visually-hidden">
      <caption>
        Technologies across published projects
      </caption>
      <thead>
        <tr>
          <th scope="col">Technology</th>
          <th scope="col">Projects</th>
          <th scope="col">Used in</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="`table-${row.key}`">
          <th scope="row">{{ row.name }}</th>
          <td>{{ row.count }}</td>
          <td>
            {{ row.projects.map((index) => columns[index]?.title).join(", ") }}
          </td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<style scoped>
.hero-chart {
  margin: 0;
  width: 100%;
}

.hero-chart__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  font-family: var(--rr-font-mono);
}

.hero-chart__column {
  fill: transparent;
  transition: fill var(--rr-duration) var(--rr-ease);
}

.hero-chart__column.is-active {
  fill: var(--rr-accent-soft);
}

.hero-chart__hit {
  fill: transparent;
}

.hero-chart__rule {
  stroke: var(--rr-rule);
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.hero-chart__label {
  font-size: 12px;
  fill: var(--rr-muted);
}

.hero-chart__label.is-top {
  fill: var(--rr-text);
}

.hero-chart__count {
  font-size: 12px;
  fill: var(--rr-text);
  font-variant-numeric: tabular-nums;
}

.hero-chart__total-bar {
  fill: var(--rr-faint);
  transform-box: fill-box;
  transform-origin: left center;
  animation: rr-grow-x 700ms var(--rr-ease) both;
}

.hero-chart__total-bar.is-top {
  fill: var(--rr-accent);
}

.hero-chart__row {
  transition: opacity var(--rr-duration) var(--rr-ease);
}

.hero-chart__row.is-dimmed {
  opacity: 0.45;
}

.hero-chart__row.is-active .hero-chart__label {
  fill: var(--rr-accent);
}

.hero-chart__lens {
  fill: none;
  stroke: var(--rr-rule-strong);
  stroke-dasharray: 2 4;
}

.hero-chart__cell {
  fill: var(--rr-cell-empty);
  transform-box: fill-box;
  transform-origin: center;
  transition:
    opacity var(--rr-duration) var(--rr-ease),
    fill var(--rr-duration) var(--rr-ease);
  animation: rr-dot-in 500ms var(--rr-ease) both;
}

.hero-chart__cell.is-used {
  fill: var(--rr-text);
  opacity: 0.78;
}

.hero-chart__cell.is-used.is-top {
  fill: var(--rr-accent);
  opacity: 1;
}

.hero-chart__cell.is-dimmed,
.hero-chart__cell.is-used.is-top.is-dimmed {
  opacity: 0.18;
}

.hero-chart__tick {
  font-size: 10px;
  fill: var(--rr-faint);
}

.hero-chart__tick.is-active {
  fill: var(--rr-accent);
}

.hero-chart__caption {
  min-height: 1.5em;
  margin-top: 4px;
  font-size: 0.75rem;
  color: var(--rr-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@keyframes rr-dot-in {
  from {
    opacity: 0;
    transform: scale(0.2);
  }
}

@keyframes rr-grow-x {
  from {
    transform: scaleX(0);
  }
}
</style>
