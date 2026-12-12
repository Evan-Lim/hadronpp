import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_SIZE,
  MATERIAL_ORDER,
  MATERIAL_SPECS,
  MIN_BREAKABLE_SHARD_AREA,
  QUARK_SPECS,
  calculateImpactMomentum,
  computeBlockGeometry,
  computeIrregularSubtaskPolygons,
  evaluateCollisionDamage,
  filterActiveTasks,
  formatWeightDuration,
  fractureConvexPolygon,
  generateCrackPaths,
  getActiveWeightMinutes,
  getIncineratorProximity,
  getIncineratorZone,
  getSubtaskQuark,
  snapToGrid,
  snapToOrthogonalAngle,
} from './math.ts';
import type { TaskItem } from '../types/task.ts';

test('category specs preserve productivity labels while ordering common baryons first', () => {
  const baryons = MATERIAL_ORDER.map((m) => MATERIAL_SPECS[m].baryonName);
  assert.deepEqual(baryons, ['Proton', 'Neutron', 'Delta', 'Lambda', 'Sigma', 'Omega']);

  const labels = MATERIAL_ORDER.map((m) => MATERIAL_SPECS[m].label);
  assert.deepEqual(labels, ['Academic', 'Personal', 'Competitions', 'Projects', 'Admin', 'Research']);

  const symbols = MATERIAL_ORDER.map((m) => MATERIAL_SPECS[m].baryonSymbol);
  assert.deepEqual(symbols, ['p⁺', 'n⁰', 'Δ⁺⁺', 'Λ⁰', 'Σ⁺', 'Ω⁻']);

  assert.equal(QUARK_SPECS.length, 6);
  assert.equal(getSubtaskQuark(0).symbol, 'u');
  assert.equal(getSubtaskQuark(3).symbol, 's');
});

test('computeIrregularSubtaskPolygons produces highly irregular non-square convex polygons up to 24 subtasks', () => {
  for (const count of [2, 3, 5, 12, 24]) {
    const w = count >= 12 ? 308 : 224;
    const h = count >= 12 ? 168 : 112;
    const result = computeIrregularSubtaskPolygons(w, h, count, 7201 + count);
    assert.equal(result.pieces.length, count);
    assert.ok(result.links.length >= count - 1);

    let totalArea = 0;
    let hasDiagonalEdge = false;
    for (const piece of result.pieces) {
      assert.ok(piece.vertices.length >= 3);
      assert.ok(piece.area > 50);
      totalArea += piece.area;
      for (let i = 0; i < piece.vertices.length; i++) {
        const a = piece.vertices[i];
        const b = piece.vertices[(i + 1) % piece.vertices.length];
        if (Math.abs(a.x - b.x) > 4 && Math.abs(a.y - b.y) > 4) {
          hasDiagonalEdge = true;
        }
      }
    }

    assert.equal(hasDiagonalEdge, true, 'Subtask polygons should have irregular oblique edges');
    const rectArea = w * h;
    assert.ok(Math.abs(totalArea - rectArea) / rectArea < 0.04);
  }
});

test('fractureConvexPolygon splits larger shards and stops below minimum safe area', () => {
  const bigShard = [
    { x: -30, y: -24 },
    { x: 30, y: -20 },
    { x: 26, y: 24 },
    { x: -28, y: 22 },
  ];
  const split = fractureConvexPolygon(bigShard, 2, 1234, MIN_BREAKABLE_SHARD_AREA * 0.4);
  assert.equal(split.length, 2);

  const tinyPebble = [
    { x: -8, y: -8 },
    { x: 8, y: -8 },
    { x: 8, y: 8 },
    { x: -8, y: 8 },
  ];
  const noSplit = fractureConvexPolygon(tinyPebble, 2, 1234, MIN_BREAKABLE_SHARD_AREA);
  assert.equal(noSplit.length, 0);
});

test('computeBlockGeometry scales single blocks by custom effortMinutes in grid multiples', () => {
  const quick = computeBlockGeometry(15, 0, 1440);
  const medium = computeBlockGeometry(75, 0, 1440);
  const heavy = computeBlockGeometry(300, 0, 1440);

  assert.equal(quick.totalWidth % GRID_SIZE, 0);
  assert.equal(medium.totalWidth % GRID_SIZE, 0);
  assert.equal(heavy.totalWidth % GRID_SIZE, 0);
  assert.ok(quick.totalWidth < medium.totalWidth);
  assert.ok(medium.totalWidth < heavy.totalWidth);
  assert.ok(quick.totalHeight < heavy.totalHeight);
});

test('filterActiveTasks filters directly by category', () => {
  const sample: TaskItem[] = [
    {
      id: '1',
      title: 'Academic',
      material: 'steel',
      effortMinutes: 90,
      damageLevel: 0,
      status: 'active',
      posX: null,
      posY: null,
      angle: 0,
      createdAt: '',
      completedAt: null,
      subtasks: [],
    },
    {
      id: '2',
      title: 'Competitions',
      material: 'terracotta',
      effortMinutes: 30,
      damageLevel: 0,
      status: 'active',
      posX: null,
      posY: null,
      angle: 0,
      createdAt: '',
      completedAt: null,
      subtasks: [],
    },
    {
      id: '3',
      title: 'Projects',
      material: 'ceramic',
      effortMinutes: 180,
      damageLevel: 0,
      status: 'active',
      posX: null,
      posY: null,
      angle: 0,
      createdAt: '',
      completedAt: null,
      subtasks: [],
    },
  ];

  assert.equal(filterActiveTasks(sample, 'all').length, 3);
  assert.equal(filterActiveTasks(sample, 'steel').length, 1);
  assert.equal(filterActiveTasks(sample, 'terracotta').length, 1);
  assert.equal(filterActiveTasks(sample, 'ceramic').length, 1);
  assert.equal(filterActiveTasks(sample, 'wood').length, 0);
});

test('snapToGrid, snapToOrthogonalAngle, damage, weight, incinerator, and cracks behave cleanly', () => {
  assert.equal(snapToGrid(41, 28), 28);
  assert.equal(snapToOrthogonalAngle(0.18), 0);

  const crush = calculateImpactMomentum(24, { x: 0, y: 10 }, { x: 0, y: 0 });
  assert.equal(evaluateCollisionDamage('steel', 'glass', crush.momentum, crush.relativeSpeed).shouldShatter, true);

  assert.equal(formatWeightDuration(125), '2h 5m');
  assert.equal(getActiveWeightMinutes([]), 0);

  const zone = getIncineratorZone(1440, 900);
  assert.equal(getIncineratorProximity({ x: zone.x + 20, y: zone.y + 20 }, zone).inside, true);
  assert.ok(generateCrackPaths(7, 0.8, 200, 90).length > 4);
});
