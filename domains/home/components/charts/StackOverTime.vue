<script setup lang="ts">
import { max, min, sum } from "d3-array";
import { scaleLinear } from "d3-scale";
import {
  area,
  curveMonotoneX,
  stack,
  stackOffsetWiggle,
  stackOrderInsideOut,
} from "d3-shape";
import type { SeriesPoint } from "d3-shape";
import type { WorkExperience } from "@/types/WorkExperience";

/**
 * The technologies of each year, as a streamgraph: for every year, each role
 * active that year adds the share of the year it ran to each of its
 * technologies. The most used ones get their own band, the rest are grouped
 * as "Other". Bands are linked to the page-wide technology highlight.
 */
const props = defineProps<{
  jobs: WorkExperience[];
  /** Technology keys, most used first (for the colour of each band) */
  rankedKeys: string[];
}>();

/** Layout box: wide, and a taller, narrower one for phones */
const WIDE = { width: 960, height: 200 };
const NARROW = { width: 420, height: 220 };
const AXIS = 22;
const MAX_BANDS = 7;
const OTHER = "__other";

const { active, highlight, clear } = useTechHighlight();
const rootRef = ref<HTMLElement | null>(null);
const size = ref(WIDE);
const { pending } = useRevealOnScroll(rootRef);

const now = new Date();
const currentYear = now.getFullYear();

/** Share of `year` (0–1) that a role between `start` and `end` covers */
const coverage = (start: Date, end: Date, year: number) => {
  const from = Math.max(start.getTime(), new Date(year, 0, 1).getTime());
  const to = Math.min(end.getTime(), new Date(year + 1, 0, 1).getTime());
  if (to <= from) return 0;
  const yearLength =
    new Date(year + 1, 0, 1).getTime() - new Date(year, 0, 1).getTime();
  return (to - from) / yearLength;
};

const model = computed(() => {
  const { width: WIDTH, height: HEIGHT } = size.value;
  const roles = props.jobs
    .filter((job) => job.start_date)
    .map((job) => ({
      start: new Date(job.start_date),
      end: job.end_date ? new Date(job.end_date) : now,
      keys: [
        ...new Map(
          (job.technologies ?? [])
            .map((name) => [technologyKey(name), name] as const)
            .filter(([key]) => key),
        ).entries(),
      ],
    }));
  if (!roles.length) return null;

  const firstYear = min(roles, (role) => role.start.getFullYear())!;
  const lastYear = Math.max(
    currentYear,
    max(roles, (role) => role.end.getFullYear())!,
  );
  const years = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, index) => firstYear + index,
  );

  // Technology → year → weight
  const names = new Map<string, string>();
  const weights = new Map<string, Map<number, number>>();
  for (const role of roles) {
    for (const year of years) {
      const share = coverage(role.start, role.end, year);
      if (!share) continue;
      for (const [key, raw] of role.keys) {
        if (!names.has(key)) names.set(key, technologyLabel(key, raw));
        const byYear = weights.get(key) ?? new Map<number, number>();
        byYear.set(year, (byYear.get(year) ?? 0) + share);
        weights.set(key, byYear);
      }
    }
  }

  const totals = [...weights.entries()]
    .map(([key, byYear]) => ({ key, total: sum(byYear.values()) }))
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
  if (!totals.length) return null;

  const bandKeys = totals.slice(0, MAX_BANDS).map((entry) => entry.key);
  const otherKeys = totals.slice(MAX_BANDS).map((entry) => entry.key);
  const keys = otherKeys.length ? [...bandKeys, OTHER] : bandKeys;

  const rows = years.map((year) => {
    const row: Record<string, number> = { year };
    for (const key of bandKeys) row[key] = weights.get(key)?.get(year) ?? 0;
    if (otherKeys.length) {
      row[OTHER] = sum(otherKeys, (key) => weights.get(key)?.get(year) ?? 0);
    }
    return row;
  });

  const series = stack<Record<string, number>>()
    .keys(keys)
    .offset(stackOffsetWiggle)
    .order(stackOrderInsideOut)(rows);

  const x = scaleLinear()
    .domain([firstYear, lastYear])
    .range([12, WIDTH - 12]);
  const low = min(series, (band) => min(band, (point) => point[0])) ?? 0;
  const high = max(series, (band) => max(band, (point) => point[1])) ?? 1;
  const y = scaleLinear()
    .domain([low, high])
    .range([HEIGHT - AXIS - 6, 6]);

  const shape = area<SeriesPoint<Record<string, number>>>()
    .x((point) => x(point.data.year))
    .y0((point) => y(point[0]))
    .y1((point) => y(point[1]))
    .curve(curveMonotoneX);

  // Each band its own palette colour where possible (preferring the
  // technology's usual colour); repeats beyond five are drawn lighter
  const usedSlots = new Set<number>();
  const slotOf = (key: string) => {
    const preferred = technologyColorSlot(key, props.rankedKeys);
    if (!usedSlots.has(preferred)) {
      usedSlots.add(preferred);
      return { slot: preferred, repeat: false };
    }
    for (let slot = 1; slot <= 5; slot++) {
      if (!usedSlots.has(slot)) {
        usedSlots.add(slot);
        return { slot, repeat: false };
      }
    }
    return { slot: preferred, repeat: true };
  };
  const bandOrder = [...series].sort(
    (a, b) => keys.indexOf(a.key) - keys.indexOf(b.key),
  );
  const colors = new Map(
    bandOrder
      .filter((band) => band.key !== OTHER)
      .map((band) => [band.key, slotOf(band.key)] as const),
  );

  const bands = series.map((band) => {
    // Label where the band is thickest, if it is thick enough to hold it
    let widest = band[0];
    for (const point of band) {
      if (point[1] - point[0] > widest[1] - widest[0]) widest = point;
    }
    const thickness = y(widest[0]) - y(widest[1]);
    const name = band.key === OTHER ? "Other" : names.get(band.key)!;
    return {
      key: band.key,
      name,
      path: shape(band) ?? "",
      label:
        thickness >= 13
          ? {
              x: Math.min(WIDTH - 40, Math.max(40, x(widest.data.year))),
              y: (y(widest[0]) + y(widest[1])) / 2,
            }
          : null,
      members: band.key === OTHER ? otherKeys : [band.key],
      color:
        band.key === OTHER
          ? "var(--rr-muted)"
          : `var(--rr-data-${colors.get(band.key)!.slot})`,
      repeat: band.key === OTHER || colors.get(band.key)!.repeat,
    };
  });

  const maxTicks = size.value === NARROW ? 5 : 10;
  const step = Math.ceil(years.length / maxTicks);
  const ticks = years
    .filter((year, index) => index % step === 0 || year === lastYear)
    .map((year) => ({ year, x: x(year) }));

  return { bands, ticks, names, otherKeys };
});

const isBandActive = (members: string[]) =>
  active.value !== null && members.includes(active.value);

const isBandFaded = (members: string[]) =>
  active.value !== null && !members.includes(active.value);

const onEnter = (band: { key: string; name: string }) => {
  if (band.key !== OTHER) highlight(band.name);
};

let narrowQuery: MediaQueryList | null = null;
const onNarrowChange = () => {
  size.value = narrowQuery?.matches ? NARROW : WIDE;
};

onMounted(() => {
  narrowQuery = window.matchMedia("(max-width: 640px)");
  narrowQuery.addEventListener("change", onNarrowChange);
  onNarrowChange();
});

onBeforeUnmount(() => {
  narrowQuery?.removeEventListener("change", onNarrowChange);
});

/** Caption for the highlighted technology: the years it was used */
const caption = computed(() => {
  const key = active.value;
  if (!key || !model.value) return null;
  const used = props.jobs.filter((job) =>
    (job.technologies ?? []).some((name) => technologyKey(name) === key),
  );
  if (!used.length) return null;
  const from = min(used, (job) => new Date(job.start_date).getFullYear());
  const to = used.some((job) => !job.end_date)
    ? "now"
    : String(max(used, (job) => new Date(job.end_date!).getFullYear()));
  const name =
    model.value.names.get(key) ??
    technologyLabel(key, used[0].technologies?.[0] ?? key);
  const roles = `${used.length} ${used.length === 1 ? "role" : "roles"}`;
  return `${name} · ${roles} · ${from}–${to}`;
});
</script>

<template>
  <figure
    v-if="model"
    ref="rootRef"
    class="stack-chart"
    :class="{ 'is-pending': pending }"
  >
    <svg
      :viewBox="`0 0 ${size.width} ${size.height}`"
      role="img"
      :aria-label="`Technologies used per year across roles: ${model.bands
        .map((band) => band.name)
        .join(', ')}`"
    >
      <g class="stack-axis rr-mono" aria-hidden="true">
        <g
          v-for="tick in model.ticks"
          :key="tick.year"
          :transform="`translate(${tick.x} 0)`"
        >
          <line class="stack-gridline" :y1="0" :y2="size.height - AXIS" />
          <text :y="size.height - 6" text-anchor="middle">
            {{ tick.year }}
          </text>
        </g>
      </g>

      <g class="stack-bands">
        <path
          v-for="band in model.bands"
          :key="band.key"
          class="stack-band"
          :class="{
            'is-active': isBandActive(band.members),
            'is-faded': isBandFaded(band.members),
            'is-repeat': band.repeat,
          }"
          :d="band.path"
          :style="{ '--band-color': band.color }"
          @mouseenter="onEnter(band)"
          @mouseleave="clear()"
        >
          <title>{{ band.name }}</title>
        </path>
        <text
          v-for="band in model.bands.filter((entry) => entry.label)"
          :key="`label-${band.key}`"
          class="stack-label"
          :class="{
            'is-faded': isBandFaded(band.members),
            'is-active': isBandActive(band.members),
          }"
          :x="band.label!.x"
          :y="band.label!.y"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ band.name }}
        </text>
      </g>
    </svg>

    <figcaption class="stack-caption rr-mono">
      <span>{{ caption ?? "Technologies used per year, across roles" }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.stack-chart {
  margin: 0 0 var(--rr-space-6);
}

svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.stack-axis text {
  font-size: 11px;
  fill: var(--rr-muted);
}

.stack-gridline {
  stroke: var(--rr-rule);
}

.stack-bands {
  clip-path: inset(0 0 0 0);
  transition: clip-path 1200ms var(--rr-ease);
}

.is-pending .stack-bands {
  clip-path: inset(0 100% 0 0);
}

.stack-band {
  fill: color-mix(in srgb, var(--band-color) 45%, transparent);
  stroke: var(--rr-bg);
  stroke-width: 1;
  transition:
    fill 200ms var(--rr-ease),
    opacity 200ms var(--rr-ease);
}

.stack-band.is-repeat {
  fill: color-mix(in srgb, var(--band-color) 22%, transparent);
}

.stack-band.is-active {
  fill: var(--band-color);
}

.stack-band.is-faded {
  opacity: 0.25;
}

.stack-label {
  font-family: var(--rr-font-mono, monospace);
  font-size: 11px;
  fill: var(--rr-text);
  pointer-events: none;
  transition: opacity 200ms var(--rr-ease);
}

.stack-label.is-active {
  fill: var(--rr-bg);
}

.stack-label.is-faded {
  opacity: 0.2;
}

.stack-caption {
  min-height: 1.5em;
  padding-top: 8px;
  font-size: 0.75rem;
  color: var(--rr-muted);
}
</style>
