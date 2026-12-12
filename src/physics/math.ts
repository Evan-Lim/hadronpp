import type { TaskFilter, TaskItem, TaskMaterial } from '../types/task.ts';

export const GRID_SIZE = 28;
export const MIN_BREAKABLE_SHARD_AREA = 520;
export const MAX_TOTAL_SHARDS = 72;
export const MAX_SUBTASKS = 32;

export interface MaterialPhysicsSpec {
  label: string;
  baryonSymbol: string;
  baryonName: string;
  subtitle: string;
  accentHex: string;
  density: number;
  friction: number;
  restitution: number;
  frictionAir: number;
  damageThreshold: number;
  shatterThreshold: number;
  crushMultiplier: number;
}

export interface QuarkSpec {
  symbol: string;
  name: string;
  charge: string;
}

export const QUARK_SPECS: QuarkSpec[] = [
  { symbol: 'u', name: 'up', charge: '+2/3' },
  { symbol: 'd', name: 'down', charge: '-1/3' },
  { symbol: 'c', name: 'charm', charge: '+2/3' },
  { symbol: 's', name: 'strange', charge: '-1/3' },
  { symbol: 't', name: 'top', charge: '+2/3' },
  { symbol: 'b', name: 'bottom', charge: '-1/3' },
];

export function getSubtaskQuark(index: number): QuarkSpec {
  const safe = Math.abs(Math.floor(index)) % QUARK_SPECS.length;
  return QUARK_SPECS[safe];
}

// Ordered from most common, familiar baryons (Proton, Neutron) to heavier resonances
export const MATERIAL_ORDER: TaskMaterial[] = [
  'steel',
  'wood',
  'terracotta',
  'ceramic',
  'glass',
  'stone',
];

export const MATERIAL_SPECS: Record<TaskMaterial, MaterialPhysicsSpec> = {
  steel: {
    label: 'Academic',
    baryonSymbol: 'p⁺',
    baryonName: 'Proton',
    subtitle: 'p⁺ Proton · Deep focus',
    accentHex: '#1A73E8',
    density: 0.01,
    friction: 0.78,
    restitution: 0.04,
    frictionAir: 0.015,
    damageThreshold: 26,
    shatterThreshold: Number.POSITIVE_INFINITY,
    crushMultiplier: 1.75,
  },
  terracotta: {
    label: 'Competitions',
    baryonSymbol: 'Δ⁺⁺',
    baryonName: 'Delta',
    subtitle: 'Δ⁺⁺ Delta · High priority',
    accentHex: '#D93025',
    density: 0.0032,
    friction: 0.72,
    restitution: 0.06,
    frictionAir: 0.016,
    damageThreshold: 7.5,
    shatterThreshold: 15,
    crushMultiplier: 0.88,
  },
  wood: {
    label: 'Personal',
    baryonSymbol: 'n⁰',
    baryonName: 'Neutron',
    subtitle: 'n⁰ Neutron · Balanced',
    accentHex: '#E37400',
    density: 0.0042,
    friction: 0.68,
    restitution: 0.09,
    frictionAir: 0.015,
    damageThreshold: 11,
    shatterThreshold: Number.POSITIVE_INFINITY,
    crushMultiplier: 1.0,
  },
  ceramic: {
    label: 'Projects',
    baryonSymbol: 'Λ⁰',
    baryonName: 'Lambda',
    subtitle: 'Λ⁰ Lambda · Structured',
    accentHex: '#137333',
    density: 0.005,
    friction: 0.62,
    restitution: 0.08,
    frictionAir: 0.015,
    damageThreshold: 9.5,
    shatterThreshold: 22,
    crushMultiplier: 1.1,
  },
  glass: {
    label: 'Admin',
    baryonSymbol: 'Σ⁺',
    baryonName: 'Sigma',
    subtitle: 'Σ⁺ Sigma · Quick',
    accentHex: '#1967D2',
    density: 0.0024,
    friction: 0.45,
    restitution: 0.08,
    frictionAir: 0.017,
    damageThreshold: 6.2,
    shatterThreshold: 12.5,
    crushMultiplier: 0.75,
  },
  stone: {
    label: 'Research',
    baryonSymbol: 'Ω⁻',
    baryonName: 'Omega',
    subtitle: 'Ω⁻ Omega · Grounded',
    accentHex: '#3C4043',
    density: 0.0082,
    friction: 0.82,
    restitution: 0.04,
    frictionAir: 0.014,
    damageThreshold: 18,
    shatterThreshold: Number.POSITIVE_INFINITY,
    crushMultiplier: 1.5,
  },
};

export interface Vector2 {
  x: number;
  y: number;
}

export interface BlockLayout {
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  totalWidth: number;
  totalHeight: number;
  cornerRadius: number;
}

/**
 * Computes crisp grid-aligned outer block dimensions scaled visibly by effortMinutes.
 * Quantizes widths and heights to GRID_SIZE (28px) multiples so blocks align cleanly.
 */
export function computeBlockGeometry(
  effortMinutes: number,
  activeSubtaskCount: number,
  viewportWidth = 1440,
): BlockLayout {
  const safeMinutes = Math.max(5, Math.min(1440, Math.round(effortMinutes || 60)));
  const maxAllowedWidth = Math.max(
    GRID_SIZE * 5,
    Math.floor((viewportWidth - (viewportWidth < 640 ? 40 : 120)) / GRID_SIZE) * GRID_SIZE,
  );

  let wUnits: number;
  let hUnits: number;

  if (safeMinutes < 30) {
    wUnits = 5; // 140px
    hUnits = 2; // 56px
  } else if (safeMinutes < 60) {
    wUnits = 6; // 168px
    hUnits = 2; // 56px
  } else if (safeMinutes < 120) {
    wUnits = 7; // 196px
    hUnits = 3; // 84px
  } else if (safeMinutes < 240) {
    wUnits = 8; // 224px
    hUnits = 3; // 84px
  } else if (safeMinutes < 360) {
    wUnits = 9; // 252px
    hUnits = 4; // 112px
  } else {
    wUnits = 10; // 280px
    hUnits = 4; // 112px
  }

  if (activeSubtaskCount >= 2) {
    const minW = activeSubtaskCount >= 14 ? 11 : activeSubtaskCount >= 8 ? 10 : activeSubtaskCount >= 4 ? 9 : 8;
    const minH = activeSubtaskCount >= 14 ? 6 : activeSubtaskCount >= 8 ? 5 : activeSubtaskCount >= 4 ? 4 : 3;
    wUnits = Math.min(12, Math.max(wUnits, minW));
    hUnits = Math.min(6, Math.max(hUnits, minH));
  }

  const totalWidth = Math.min(wUnits * GRID_SIZE, maxAllowedWidth);
  const totalHeight = hUnits * GRID_SIZE;

  const cols =
    activeSubtaskCount <= 1 ? 1 : viewportWidth < 460 ? 2 : activeSubtaskCount <= 4 ? 2 : 3;
  const rows = activeSubtaskCount <= 1 ? 1 : Math.ceil(activeSubtaskCount / cols);

  return {
    cols,
    rows,
    cellWidth: Math.round(totalWidth / cols),
    cellHeight: Math.round(totalHeight / rows),
    totalWidth,
    totalHeight,
    cornerRadius: 5,
  };
}

export interface IrregularPolygonPiece {
  /** Convex polygon vertices centered around the piece's own centroid (0, 0). */
  vertices: Vector2[];
  /** Piece centroid position relative to the parent block's center (0, 0). */
  offset: Vector2;
  /** Area in square pixels. */
  area: number;
  width: number;
  height: number;
}

export interface PolygonWeldLink {
  indexA: number;
  indexB: number;
  pointA1: Vector2;
  pointA2: Vector2;
  pointB1: Vector2;
  pointB2: Vector2;
}

export interface IrregularPartitionResult {
  pieces: IrregularPolygonPiece[];
  links: PolygonWeldLink[];
}

function createSeededRng(seed: number): () => number {
  let state = (Math.abs(Math.floor(seed)) * 1664525 + 1013904223) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function hashStringToSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) || 1337;
}

export function polygonAreaAndCentroid(pts: Vector2[]): { area: number; centroid: Vector2 } {
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % n];
    const cross = p0.x * p1.y - p1.x * p0.y;
    twiceArea += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }
  const area = Math.abs(twiceArea) / 2;
  if (Math.abs(twiceArea) < 1e-6) {
    const avgX = pts.reduce((s, p) => s + p.x, 0) / Math.max(1, n);
    const avgY = pts.reduce((s, p) => s + p.y, 0) / Math.max(1, n);
    return { area: 0, centroid: { x: avgX, y: avgY } };
  }
  return {
    area,
    centroid: {
      x: cx / (3 * twiceArea),
      y: cy / (3 * twiceArea),
    },
  };
}

function polygonBounds(pts: Vector2[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

function clipConvexByLine(
  pts: Vector2[],
  origin: Vector2,
  normal: Vector2,
): { pos: Vector2[]; neg: Vector2[] } {
  const pos: Vector2[] = [];
  const neg: Vector2[] = [];
  const eps = 1e-6;
  const n = pts.length;

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const da = (a.x - origin.x) * normal.x + (a.y - origin.y) * normal.y;
    const db = (b.x - origin.x) * normal.x + (b.y - origin.y) * normal.y;

    if (da >= -eps) pos.push(a);
    if (da <= eps) neg.push(a);

    if ((da > eps && db < -eps) || (da < -eps && db > eps)) {
      const t = da / (da - db);
      const hit: Vector2 = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
      pos.push(hit);
      neg.push(hit);
    }
  }

  return {
    pos: dedupePolygon(pos),
    neg: dedupePolygon(neg),
  };
}

function dedupePolygon(pts: Vector2[]): Vector2[] {
  const out: Vector2[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.35) {
      out.push(p);
    }
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 0.35) {
      out.pop();
    }
  }
  return out;
}

function ensureClockwise(pts: Vector2[]): Vector2[] {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum < 0 ? [...pts].reverse() : pts;
}

function insetPolygon(pts: Vector2[], centroid: Vector2, insetPx: number): Vector2[] {
  return pts.map((p) => {
    const dx = p.x - centroid.x;
    const dy = p.y - centroid.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= insetPx * 2.5) return p;
    const scale = (dist - insetPx) / dist;
    return {
      x: centroid.x + dx * scale,
      y: centroid.y + dy * scale,
    };
  });
}

function findSharedSegment(polyA: Vector2[], polyB: Vector2[]): [Vector2, Vector2] | null {
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    const vx = a2.x - a1.x;
    const vy = a2.y - a1.y;
    const lenA = Math.hypot(vx, vy);
    if (lenA < 4) continue;
    const ux = vx / lenA;
    const uy = vy / lenA;

    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      const bx = b2.x - b1.x;
      const by = b2.y - b1.y;
      const lenB = Math.hypot(bx, by);
      if (lenB < 4) continue;

      const dist1 = Math.abs((b1.x - a1.x) * -uy + (b1.y - a1.y) * ux);
      const dist2 = Math.abs((b2.x - a1.x) * -uy + (b2.y - a1.y) * ux);
      if (dist1 > 1.2 || dist2 > 1.2) continue;

      const t1 = (b1.x - a1.x) * ux + (b1.y - a1.y) * uy;
      const t2 = (b2.x - a1.x) * ux + (b2.y - a1.y) * uy;
      const lo = Math.max(0, Math.min(t1, t2));
      const hi = Math.min(lenA, Math.max(t1, t2));
      if (hi - lo >= 6) {
        return [
          { x: a1.x + ux * lo, y: a1.y + uy * lo },
          { x: a1.x + ux * hi, y: a1.y + uy * hi },
        ];
      }
    }
  }
  return null;
}

function partitionConvexPolygon(
  rootPoly: Vector2[],
  pieceCount: number,
  seed: number,
  insetPx = 0.7,
): IrregularPartitionResult {
  const safeCount = Math.max(1, Math.min(MAX_SUBTASKS, Math.round(pieceCount)));
  const rng = createSeededRng(seed);
  const rawPolys: Vector2[][] = [];

  const splitNode = (poly: Vector2[], count: number, depth: number) => {
    if (count <= 1) {
      rawPolys.push(ensureClockwise(poly));
      return;
    }

    const leftCount = Math.floor(count / 2);
    const rightCount = count - leftCount;
    const baseRatio = leftCount / count;
    // Stronger organic asymmetry so polygons look genuinely irregular, never uniform boxes
    const jitter = (rng() - 0.5) * 0.24;
    const targetRatio = Math.max(0.26, Math.min(0.74, baseRatio + jitter));

    const bounds = polygonBounds(poly);
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;

    // Wide oblique fracture angles (22°–48°) so edges form irregular wedges, pentagons & shards
    const preferVertical = bw >= bh * (0.82 + rng() * 0.28);
    const baseAngle = preferVertical ? 0 : Math.PI / 2;
    const tiltDeg = (22 + rng() * 26) * ((depth % 2 === 0 ? 1 : -1) * (rng() > 0.3 ? 1 : -1));
    const normalAngle = baseAngle + (tiltDeg * Math.PI) / 180;
    const normal: Vector2 = { x: Math.cos(normalAngle), y: Math.sin(normalAngle) };

    let minProj = Infinity;
    let maxProj = -Infinity;
    for (const p of poly) {
      const proj = p.x * normal.x + p.y * normal.y;
      if (proj < minProj) minProj = proj;
      if (proj > maxProj) maxProj = proj;
    }

    const { area: totalArea } = polygonAreaAndCentroid(poly);
    let lo = minProj + (maxProj - minProj) * 0.14;
    let hi = maxProj - (maxProj - minProj) * 0.14;
    let bestPos = poly;
    let bestNeg = poly;

    for (let iter = 0; iter < 11; iter++) {
      const mid = (lo + hi) / 2;
      const origin: Vector2 = { x: normal.x * mid, y: normal.y * mid };
      const { pos, neg } = clipConvexByLine(poly, origin, normal);
      const negArea = neg.length >= 3 ? polygonAreaAndCentroid(neg).area : 0;
      const ratio = totalArea > 0 ? negArea / totalArea : 0.5;
      bestPos = pos;
      bestNeg = neg;
      if (ratio < targetRatio) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    if (bestNeg.length < 3 || bestPos.length < 3) {
      rawPolys.push(ensureClockwise(poly));
      return;
    }

    splitNode(bestNeg, leftCount, depth + 1);
    splitNode(bestPos, rightCount, depth + 1);
  };

  splitNode(ensureClockwise(rootPoly), safeCount, 0);

  const centroids: Vector2[] = [];
  const pieces: IrregularPolygonPiece[] = rawPolys.map((poly) => {
    const { area, centroid } = polygonAreaAndCentroid(poly);
    centroids.push(centroid);
    const shrunk = insetPx > 0 ? insetPolygon(poly, centroid, insetPx) : poly;
    const localVerts = shrunk.map((p) => ({
      x: Number((p.x - centroid.x).toFixed(2)),
      y: Number((p.y - centroid.y).toFixed(2)),
    }));
    const bounds = polygonBounds(localVerts);
    return {
      vertices: localVerts,
      offset: {
        x: Number(centroid.x.toFixed(2)),
        y: Number(centroid.y.toFixed(2)),
      },
      area,
      width: bounds.maxX - bounds.minX,
      height: bounds.maxY - bounds.minY,
    };
  });

  const links: PolygonWeldLink[] = [];
  for (let i = 0; i < rawPolys.length; i++) {
    for (let j = i + 1; j < rawPolys.length; j++) {
      const seg = findSharedSegment(rawPolys[i], rawPolys[j]);
      if (!seg) continue;
      const [s1, s2] = seg;
      const p1: Vector2 = {
        x: s1.x + (s2.x - s1.x) * 0.25,
        y: s1.y + (s2.y - s1.y) * 0.25,
      };
      const p2: Vector2 = {
        x: s1.x + (s2.x - s1.x) * 0.75,
        y: s1.y + (s2.y - s1.y) * 0.75,
      };
      const cA = centroids[i];
      const cB = centroids[j];
      links.push({
        indexA: i,
        indexB: j,
        pointA1: { x: p1.x - cA.x, y: p1.y - cA.y },
        pointA2: { x: p2.x - cA.x, y: p2.y - cA.y },
        pointB1: { x: p1.x - cB.x, y: p1.y - cB.y },
        pointB2: { x: p2.x - cB.x, y: p2.y - cB.y },
      });
    }
  }

  return { pieces, links };
}

/**
 * Deterministically partitions a rectangle into N strictly convex highly irregular polygons
 * (oblique wedges, trapezoids, irregular pentagons) with shared-edge weld pins.
 */
export function computeIrregularSubtaskPolygons(
  totalWidth: number,
  totalHeight: number,
  pieceCount: number,
  seed: number,
  insetPx = 0.7,
): IrregularPartitionResult {
  const hw = totalWidth / 2;
  const hh = totalHeight / 2;
  const rootPoly: Vector2[] = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  return partitionConvexPolygon(rootPoly, pieceCount, seed, insetPx);
}

/**
 * Fractures an arbitrary convex polygon (such as a single completed subtask or an existing shard)
 * into `pieceCount` smaller convex irregular pieces. Returns empty if too small to split safely.
 */
export function fractureConvexPolygon(
  localVertices: Vector2[],
  pieceCount: number,
  seed: number,
  minPieceArea = 180,
): IrregularPolygonPiece[] {
  if (localVertices.length < 3) return [];
  const { area } = polygonAreaAndCentroid(localVertices);
  if (area < minPieceArea * 1.8) return [];

  const result = partitionConvexPolygon(localVertices, Math.max(2, pieceCount), seed, 0.55);
  return result.pieces.filter((p) => p.vertices.length >= 3 && p.area >= minPieceArea * 0.65);
}

export function snapToGrid(value: number, gridSize = GRID_SIZE): number {
  return Math.round(value / gridSize) * gridSize;
}

export function snapToOrthogonalAngle(angle: number): number {
  const step = Math.PI / 2;
  const snapped = Math.round(angle / step) * step;
  return Math.abs(snapped) < 1e-6 ? 0 : snapped;
}

export function calculateImpactMomentum(
  strikerMass: number,
  velA: Vector2,
  velB: Vector2,
): { relativeSpeed: number; momentum: number } {
  const dvx = velA.x - velB.x;
  const dvy = velA.y - velB.y;
  const relativeSpeed = Math.hypot(dvx, dvy);
  const clampedMass = Math.min(Math.max(strikerMass, 0.5), 45);
  const momentum = clampedMass * relativeSpeed * 0.28;
  return { relativeSpeed, momentum };
}

export interface CollisionOutcome {
  damageDelta: number;
  shouldShatter: boolean;
  shouldEmitDust: boolean;
  soundIntensity: number;
}

export function evaluateCollisionDamage(
  strikerMaterial: TaskMaterial | 'wall',
  targetMaterial: TaskMaterial,
  impactMomentum: number,
  relativeSpeed: number,
): CollisionOutcome {
  const targetSpec = MATERIAL_SPECS[targetMaterial];
  const strikerMult =
    strikerMaterial === 'wall' ? 1.15 : MATERIAL_SPECS[strikerMaterial].crushMultiplier;

  const effectiveMomentum = impactMomentum * strikerMult;
  const soundIntensity = Math.max(0, Math.min(1, (relativeSpeed - 1.5) / 14));

  const isHeavyStriker = strikerMaterial === 'steel' || strikerMaterial === 'stone';

  const shouldShatter =
    Number.isFinite(targetSpec.shatterThreshold) &&
    (effectiveMomentum >= targetSpec.shatterThreshold ||
      (targetMaterial === 'glass' && ((isHeavyStriker && relativeSpeed >= 5.5) || relativeSpeed >= 11)) ||
      (targetMaterial === 'terracotta' && isHeavyStriker && relativeSpeed >= 7.2));

  let damageDelta = 0;
  if (effectiveMomentum >= targetSpec.damageThreshold) {
    damageDelta = Math.min(0.45, (effectiveMomentum - targetSpec.damageThreshold) * 0.025 + 0.09);
  } else if (
    isHeavyStriker &&
    targetMaterial !== 'steel' &&
    targetMaterial !== 'stone' &&
    relativeSpeed >= 4.6
  ) {
    damageDelta = Math.min(0.32, relativeSpeed * 0.032);
  }

  const shouldEmitDust = damageDelta > 0 || shouldShatter || relativeSpeed >= 6.0;

  return {
    damageDelta,
    shouldShatter,
    shouldEmitDust,
    soundIntensity,
  };
}

export function getActiveWeightMinutes(tasks: TaskItem[]): number {
  let total = 0;
  for (const task of tasks) {
    if (task.status !== 'active') continue;
    const base = Math.max(5, task.effortMinutes || 60);
    if (task.subtasks.length === 0) {
      total += base;
    } else {
      const remaining = task.subtasks.filter((s) => !s.isDone).length;
      const ratio = remaining === 0 ? 0.15 : remaining / task.subtasks.length;
      total += Math.max(5, Math.round(base * ratio));
    }
  }
  return total;
}

export function formatWeightDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe <= 0) return '0m';
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function filterActiveTasks(tasks: TaskItem[], filter: TaskFilter): TaskItem[] {
  const active = tasks.filter((t) => t.status === 'active');
  if (filter === 'all') return active;
  return active.filter((t) => t.material === filter);
}

export interface RectZone {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getIncineratorZone(viewportWidth: number, viewportHeight: number): RectZone {
  const isCompact = viewportWidth < 640;
  if (isCompact) {
    const width = 196;
    const height = 52;
    return {
      x: Math.round((viewportWidth - width) / 2),
      y: viewportHeight - height - 72,
      width,
      height,
    };
  }
  const width = 184;
  const height = 72;
  return {
    x: viewportWidth - width - 16,
    y: viewportHeight - height - 16,
    width,
    height,
  };
}

export function getIncineratorProximity(point: Vector2, zone: RectZone): {
  inside: boolean;
  proximity: number;
} {
  const inside =
    point.x >= zone.x - 10 &&
    point.x <= zone.x + zone.width + 10 &&
    point.y >= zone.y - 10 &&
    point.y <= zone.y + zone.height + 10;

  if (inside) {
    return { inside: true, proximity: 1 };
  }

  const dx = Math.max(zone.x - point.x, 0, point.x - (zone.x + zone.width));
  const dy = Math.max(zone.y - point.y, 0, point.y - (zone.y + zone.height));
  const dist = Math.hypot(dx, dy);
  const maxDist = 190;
  const proximity = Math.max(0, Math.min(1, 1 - dist / maxDist));

  return { inside: false, proximity };
}

export interface CrackSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  depth: number;
}

export function generateCrackPaths(
  seed: number,
  damageLevel: number,
  width: number,
  height: number,
): CrackSegment[] {
  if (damageLevel < 0.08) return [];

  const segments: CrackSegment[] = [];
  const rng = createSeededRng(seed * 7919 + 31);
  const origins = Math.min(3, Math.max(1, Math.ceil(damageLevel * 3.1)));

  const hw = width * 0.47;
  const hh = height * 0.45;
  const clampX = (x: number) => Math.max(-hw, Math.min(hw, x));
  const clampY = (y: number) => Math.max(-hh, Math.min(hh, y));

  const growBranch = (
    startX: number,
    startY: number,
    initAngle: number,
    steps: number,
    stepLen: number,
    depth: number,
  ) => {
    let cx = startX;
    let cy = startY;
    let angle = initAngle;

    for (let s = 0; s < steps; s++) {
      const progress = s / Math.max(1, steps);
      const len = stepLen * (0.65 + rng() * 0.6) * (1 - progress * 0.25);
      const kink = (rng() - 0.5) * (depth === 0 ? 0.72 : 0.95);
      angle += kink;

      const nx = clampX(cx + Math.cos(angle) * len);
      const ny = clampY(cy + Math.sin(angle) * len);
      if (Math.hypot(nx - cx, ny - cy) < 1.5) break;

      const strokeW =
        depth === 0
          ? Number((1.45 - progress * 0.65).toFixed(2))
          : depth === 1
            ? Number((0.9 - progress * 0.35).toFixed(2))
            : 0.48;

      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, width: strokeW, depth });

      if (depth < 2 && s >= 1 && rng() < (depth === 0 ? 0.62 : 0.42)) {
        const side = rng() > 0.5 ? 1 : -1;
        const forkAngle = angle + side * (0.48 + rng() * 0.52);
        growBranch(nx, ny, forkAngle, Math.max(2, steps - s), stepLen * 0.62, depth + 1);
      }

      cx = nx;
      cy = ny;
    }
  };

  for (let o = 0; o < origins; o++) {
    const edge = (Math.floor(rng() * 4) + o) % 4;
    const ox =
      edge === 0 ? -hw : edge === 1 ? hw : (rng() * 2 - 1) * hw * 0.72;
    const oy =
      edge === 2 ? -hh : edge === 3 ? hh : (rng() * 2 - 1) * hh * 0.72;

    const inwardAngle = Math.atan2(-oy * 0.7, -ox * 0.7) + (rng() - 0.5) * 0.55;
    const mainSteps = 3 + Math.floor(damageLevel * 3.5);
    const baseLen = Math.min(width, height) * (0.14 + damageLevel * 0.1);

    growBranch(ox, oy, inwardAngle, mainSteps, baseLen, 0);
  }

  return segments;
}
