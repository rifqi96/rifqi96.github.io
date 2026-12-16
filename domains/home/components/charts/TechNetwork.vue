<script setup lang="ts">
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
} from "d3-force";
import type { Simulation, SimulationLinkDatum } from "d3-force";
import { scaleSqrt } from "d3-scale";
import type { SiteStatsNetwork } from "@/types/SiteStats";

/**
 * Technologies as a force-directed network: a circle per technology, sized
 * by how many projects and roles use it, joined to the technologies it was
 * used with. The layout is computed the same way on the server and in the
 * browser (d3-force is deterministic), so the SVG arrives in its final shape.
 * In the browser, circles can be dragged and settle back when released.
 */
const props = defineProps<{
  network: SiteStatsNetwork;
  /** Technology keys, most used first (for the colour of each circle) */
  rankedKeys: string[];
}>();

interface LayoutNode {
  key: string;
  name: string;
  projects: number;
  roles: number;
  r: number;
  x: number;
  y: number;
  fx?: number | null;
  fy?: number | null;
}

interface LayoutLink extends SimulationLinkDatum<LayoutNode> {
  source: LayoutNode | string;
  target: LayoutNode | string;
  weight: number;
}

/**
 * Layout box and forces. Wide: weak horizontal pull so the network spreads
 * across the section; narrow (phones): a taller box. Tuned on the live data
 * (~26 technologies) and the local seed (~13).
 */
const WIDE = {
  width: 960,
  height: 520,
  charge: -380,
  distance: 90,
  pullX: 0.03,
  pullY: 0.12,
};
const NARROW = {
  width: 420,
  height: 620,
  charge: -220,
  distance: 64,
  pullX: 0.07,
  pullY: 0.1,
};
const PADDING = 28;
const LABEL_SIZE = 12;

const { active, highlight, clear } = useTechHighlight();
const rootRef = ref<HTMLElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const { pending } = useRevealOnScroll(rootRef);

const size = ref(WIDE);
/** Visible vertical band of the layout box (cropped to the content) */
const view = ref({ top: 0, height: WIDE.height });
const nodes = shallowRef<LayoutNode[]>([]);
const links = shallowRef<LayoutLink[]>([]);
/** Bumped on every simulation tick while dragging, to re-render */
const frame = ref(0);
let simulation: Simulation<LayoutNode, LayoutLink> | null = null;

const radius = computed(() => {
  const most = Math.max(
    1,
    ...props.network.nodes.map((node) => node.projects + node.roles),
  );
  return scaleSqrt().domain([1, most]).range([6, 26]).clamp(true);
});

/** Rough label width in SVG units, so labels don't overlap their neighbours */
const labelHalfWidth = (name: string) => name.length * LABEL_SIZE * 0.3;

const nodeById = (link: LayoutLink, end: "source" | "target") =>
  link[end] as LayoutNode;

function layout() {
  const { width, height, charge, distance, pullX, pullY } = size.value;
  // No x/y: d3 places the nodes itself (a deterministic phyllotaxis start)
  const layoutNodes = props.network.nodes.map((node) => ({
    ...node,
    r: radius.value(node.projects + node.roles),
  })) as LayoutNode[];
  const layoutLinks: LayoutLink[] = props.network.links.map((link) => ({
    ...link,
  }));

  simulation?.stop();
  simulation = forceSimulation<LayoutNode, LayoutLink>(layoutNodes)
    .force(
      "link",
      forceLink<LayoutNode, LayoutLink>(layoutLinks)
        .id((node) => node.key)
        .distance((link) => distance + 36 / link.weight)
        .strength((link) => Math.min(0.9, 0.12 + link.weight * 0.08)),
    )
    .force("charge", forceManyBody<LayoutNode>().strength(charge))
    .force(
      "collide",
      forceCollide<LayoutNode>((node) =>
        Math.max(node.r + 6, labelHalfWidth(node.name) + 4),
      ),
    )
    .force("x", forceX<LayoutNode>(width / 2).strength(pullX))
    .force("y", forceY<LayoutNode>(height / 2).strength(pullY))
    .stop();

  for (let i = 0; i < 320; i++) simulation.tick();
  view.value = { top: 0, height };
  keepInside(layoutNodes);

  // Crop empty space above and below small networks
  const top = Math.min(...layoutNodes.map((node) => node.y - node.r));
  const bottom = Math.max(
    ...layoutNodes.map((node) => node.y + node.r + LABEL_SIZE + 4),
  );
  const cropTop = Math.max(0, top - PADDING);
  view.value = {
    top: cropTop,
    height: Math.min(height, bottom + PADDING) - cropTop,
  };

  nodes.value = layoutNodes;
  links.value = layoutLinks;
}

function keepInside(list: LayoutNode[]) {
  const { width } = size.value;
  const { top, height } = view.value;
  for (const node of list) {
    node.x = Math.max(
      PADDING + node.r,
      Math.min(width - PADDING - node.r, node.x),
    );
    node.y = Math.max(
      top + PADDING / 2 + node.r,
      Math.min(top + height - PADDING / 2 - node.r - LABEL_SIZE, node.y),
    );
  }
}

layout();
watch(() => props.network, layout);

/* ---------- Highlighting (shared with the rest of the page) ---------- */

const neighbours = computed(() => {
  const map = new Map<string, Set<string>>();
  for (const link of props.network.links) {
    if (!map.has(link.source)) map.set(link.source, new Set());
    if (!map.has(link.target)) map.set(link.target, new Set());
    map.get(link.source)!.add(link.target);
    map.get(link.target)!.add(link.source);
  }
  return map;
});

const isLit = (key: string) =>
  active.value !== null &&
  (key === active.value || !!neighbours.value.get(active.value)?.has(key));

const isNodeFaded = (key: string) => active.value !== null && !isLit(key);

const isLinkLit = (link: LayoutLink) =>
  active.value !== null &&
  (nodeById(link, "source").key === active.value ||
    nodeById(link, "target").key === active.value);

const colorOf = (key: string) =>
  `var(--rr-data-${technologyColorSlot(key, props.rankedKeys)})`;

const strokeWidth = computed(() => {
  const heaviest = Math.max(1, ...props.network.links.map((l) => l.weight));
  return (weight: number) => 0.75 + (weight / heaviest) * 2.25;
});

/* ---------- Dragging (browser only) ---------- */

const dragging = ref<string | null>(null);

function toSvgPoint(event: PointerEvent) {
  const svg = svgRef.value;
  const matrix = svg?.getScreenCTM();
  if (!svg || !matrix) return null;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  return { x: point.x, y: point.y };
}

function startDrag(event: PointerEvent, node: LayoutNode) {
  if (!simulation) return;
  event.preventDefault();
  (event.currentTarget as Element).setPointerCapture(event.pointerId);
  dragging.value = node.key;
  highlight(node.name);
  node.fx = node.x;
  node.fy = node.y;
  simulation
    .on("tick", () => {
      keepInside(nodes.value);
      frame.value++;
    })
    .alphaTarget(0.3)
    .restart();
}

function moveDrag(event: PointerEvent, node: LayoutNode) {
  if (dragging.value !== node.key) return;
  const point = toSvgPoint(event);
  if (!point) return;
  node.fx = point.x;
  node.fy = point.y;
}

function endDrag(node: LayoutNode) {
  if (dragging.value !== node.key || !simulation) return;
  dragging.value = null;
  node.fx = null;
  node.fy = null;
  // Let it settle back, then stop the timer
  simulation.alphaTarget(0);
  clear();
}

/* ---------- Narrow screens get a taller layout ---------- */

let narrowQuery: MediaQueryList | null = null;
const onNarrowChange = () => {
  const next = narrowQuery?.matches ? NARROW : WIDE;
  if (next === size.value) return;
  size.value = next;
  layout();
};

onMounted(() => {
  narrowQuery = window.matchMedia("(max-width: 640px)");
  narrowQuery.addEventListener("change", onNarrowChange);
  onNarrowChange();
});

onBeforeUnmount(() => {
  narrowQuery?.removeEventListener("change", onNarrowChange);
  simulation?.stop();
});

const summary = computed(() =>
  props.network.nodes
    .slice(0, 8)
    .map((node) => node.name)
    .join(", "),
);
</script>

<template>
  <figure
    ref="rootRef"
    class="tech-network"
    :class="{ 'is-pending': pending, 'is-dragging': dragging }"
  >
    <svg
      ref="svgRef"
      :viewBox="`0 ${view.top} ${size.width} ${view.height}`"
      role="img"
      :aria-label="`Network of the technologies used across projects and roles, most used: ${summary}`"
      :data-frame="frame"
    >
      <g class="tech-links">
        <line
          v-for="(link, index) in links"
          :key="`${nodeById(link, 'source').key}-${
            nodeById(link, 'target').key
          }`"
          class="tech-link"
          :class="{
            'is-lit': isLinkLit(link),
            'is-faded': active !== null && !isLinkLit(link),
          }"
          :x1="nodeById(link, 'source').x"
          :y1="nodeById(link, 'source').y"
          :x2="nodeById(link, 'target').x"
          :y2="nodeById(link, 'target').y"
          :stroke-width="strokeWidth(link.weight)"
          :style="{ transitionDelay: `${200 + index * 12}ms` }"
          pathLength="1"
        />
      </g>

      <g
        v-for="(node, index) in nodes"
        :key="node.key"
        class="tech-node"
        :class="{
          'is-lit': isLit(node.key),
          'is-active': active === node.key,
          'is-faded': isNodeFaded(node.key),
        }"
        :transform="`translate(${node.x} ${node.y})`"
        :style="{ '--node-color': colorOf(node.key) }"
        @pointerenter="dragging || highlight(node.name)"
        @pointerleave="dragging || clear()"
        @pointerdown="startDrag($event, node)"
        @pointermove="moveDrag($event, node)"
        @pointerup="endDrag(node)"
        @pointercancel="endDrag(node)"
      >
        <g
          class="tech-node-body"
          :style="{ transitionDelay: `${index * 25}ms` }"
        >
          <circle class="tech-node-halo" :r="node.r + 6" />
          <circle class="tech-node-dot" :r="node.r" />
          <text
            class="tech-node-label"
            :y="node.r + LABEL_SIZE + 2"
            text-anchor="middle"
            :font-size="LABEL_SIZE"
          >
            {{ node.name }}
          </text>
        </g>
      </g>
    </svg>

    <figcaption class="tech-network-caption rr-mono">
      <span>Circle size: projects + roles using it</span>
      <span>Line: used together</span>
      <span class="tech-network-hint">Drag a circle</span>
    </figcaption>

    <table class="rr-visually-hidden">
      <caption>
        Technologies by number of projects and roles
      </caption>
      <thead>
        <tr>
          <th scope="col">Technology</th>
          <th scope="col">Projects</th>
          <th scope="col">Roles</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="node in network.nodes" :key="node.key">
          <th scope="row">{{ node.name }}</th>
          <td>{{ node.projects }}</td>
          <td>{{ node.roles }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<style scoped>
.tech-network {
  margin: 0;
  border-top: 1px solid var(--rr-rule);
  border-bottom: 1px solid var(--rr-rule);
}

svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  touch-action: pan-y;
  user-select: none;
}

.tech-link {
  stroke: var(--rr-rule-strong);
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  transition:
    stroke 200ms var(--rr-ease),
    opacity 200ms var(--rr-ease),
    stroke-dashoffset 700ms var(--rr-ease);
}

.tech-link.is-lit {
  stroke: var(--rr-accent);
}

.tech-link.is-faded {
  opacity: 0.25;
}

.tech-node {
  cursor: grab;
  transition: opacity 200ms var(--rr-ease);
}

.is-dragging .tech-node {
  cursor: grabbing;
}

.tech-node.is-faded {
  opacity: 0.25;
}

.tech-node-body {
  transition: transform 500ms var(--rr-ease);
}

.tech-node-halo {
  fill: var(--node-color);
  opacity: 0;
  transition: opacity 200ms var(--rr-ease);
}

.tech-node-dot {
  fill: color-mix(in srgb, var(--node-color) 30%, transparent);
  stroke: var(--node-color);
  stroke-width: 1.5;
  transition: fill 200ms var(--rr-ease);
}

.tech-node.is-lit .tech-node-dot {
  fill: color-mix(in srgb, var(--node-color) 55%, transparent);
}

.tech-node.is-active .tech-node-halo {
  opacity: 0.18;
}

.tech-node.is-active .tech-node-dot {
  fill: var(--node-color);
}

.tech-node-label {
  fill: var(--rr-muted);
  font-family: var(--rr-font-mono, monospace);
  pointer-events: none;
  transition: fill 200ms var(--rr-ease);
}

.tech-node.is-lit .tech-node-label {
  fill: var(--rr-text);
}

/* Entrance: circles pop in, then the lines draw between them */
.is-pending .tech-node-body {
  transform: scale(0);
}

.is-pending .tech-link {
  stroke-dashoffset: 1;
}

.tech-network-caption {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rr-space-1) var(--rr-space-3);
  padding: 12px 0;
  font-size: 0.6875rem;
  color: var(--rr-muted);
}

.tech-network-hint {
  margin-left: auto;
}

@media (hover: none) {
  .tech-network-hint {
    display: none;
  }
}
</style>
