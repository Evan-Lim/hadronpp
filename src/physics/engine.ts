import Matter from 'matter-js';
import type { TaskFilter, TaskItem, TaskMaterial } from '../types/task.ts';
import {
  GRID_SIZE,
  MATERIAL_SPECS,
  MAX_TOTAL_SHARDS,
  MIN_BREAKABLE_SHARD_AREA,
  calculateImpactMomentum,
  computeBlockGeometry,
  computeIrregularSubtaskPolygons,
  evaluateCollisionDamage,
  fractureConvexPolygon,
  getIncineratorProximity,
  getIncineratorZone,
  getSubtaskQuark,
  hashStringToSeed,
  polygonAreaAndCentroid,
  snapToGrid,
  snapToOrthogonalAngle,
  type RectZone,
  type Vector2,
} from './math.ts';
import { audioEngine } from '../lib/audio.ts';

export interface BodyMeta {
  kind: 'task-block' | 'completed-shard' | 'boundary';
  taskId: string;
  shardGroupId?: string;
  subtaskId: string | null;
  subtaskLabel: string | null;
  quarkSymbol: string | null;
  title: string;
  material: TaskMaterial;
  effortMinutes: number;
  width: number;
  height: number;
  cornerRadius: number;
  isPolygon: boolean;
  seed: number;
  isDetached: boolean;
  detachedAt: number | null;
  isShattered: boolean;
  damageLevel: number;
  isPrimaryLabelHolder: boolean;
  shardArea: number;
  createdAt: number;
}

export interface PhysicsParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
  vRot: number;
  shape: 'square' | 'shard' | 'circle';
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface TaskClusterHandle {
  taskId: string;
  composite: Matter.Composite;
  bodies: Matter.Body[];
  constraints: Matter.Constraint[];
  material: TaskMaterial;
  effortMinutes: number;
  title: string;
  damageLevel: number;
  shattered: boolean;
  subtaskCount: number;
  remainingSubtasks: number;
  spawnedAt: number;
  totalWidth: number;
  totalHeight: number;
  lastSavedX: number | null;
  lastSavedY: number | null;
  lastSavedAngle: number | null;
  lastSettledAt: number;
  hasLanded: boolean;
}

export interface CompletedShardGroup {
  groupId: string;
  taskId: string;
  isSubtaskShard: boolean;
  title: string;
  material: TaskMaterial;
  composite: Matter.Composite;
  bodies: Matter.Body[];
}

export interface CanvasContextTarget {
  kind: 'task' | 'completed-shard';
  taskId: string;
  groupId?: string;
  isSubtaskShard?: boolean;
  title: string;
  clientX: number;
  clientY: number;
}

export interface PhysicsCallbacks {
  onTaskClick: (taskId: string) => void;
  onContextMenu: (target: CanvasContextTarget) => void;
  onTaskIncinerated: (taskId: string) => void;
  onShardCountChange?: (groupCount: number) => void;
  onDamageChange: (taskId: string, damageLevel: number) => void;
  onLayoutChange: (taskId: string, posX: number, posY: number, angle: number) => void;
  onIncineratorProximity: (proximity: number, inside: boolean, isDragging: boolean) => void;
  onHoverChange: (
    hovered: { taskId: string; subtaskLabel: string | null; isShard: boolean } | null,
  ) => void;
}

interface ActiveDragState {
  body: Matter.Body;
  taskId: string;
  isShard: boolean;
  grabOffset: Vector2;
  targetX: number;
  targetY: number;
  smoothVx: number;
  smoothVy: number;
}

const FIXED_SUBSTEP_MS = 1000 / 120;

export class KineticPhysicsWorld {
  public readonly engine: Matter.Engine;
  public readonly world: Matter.World;
  public readonly clusters = new Map<string, TaskClusterHandle>();
  public readonly completedShards = new Map<string, CompletedShardGroup>();
  public readonly bodyMeta = new Map<number, BodyMeta>();
  public readonly particles: PhysicsParticle[] = [];
  public readonly shockwaves: ShockwaveRing[] = [];

  public width: number;
  public height: number;
  public activeFilter: TaskFilter = 'all';
  public selectedTaskId: string | null = null;
  public hoveredBodyId: number | null = null;
  public draggedTaskId: string | null = null;
  public incineratorZone: RectZone;

  private boundaries: Matter.Body[] = [];
  private callbacks: PhysicsCallbacks;
  private dragState: ActiveDragState | null = null;
  private pointerDownPos: { x: number; y: number; time: number; bodyId: number | null } | null =
    null;
  private accumulatorMs = 0;
  private pendingShardSplits = new Set<number>();
  private lastDamagePersist = new Map<string, number>();
  private seedCounter = 1;
  private cleanupListeners: Array<() => void> = [];

  constructor(width: number, height: number, callbacks: PhysicsCallbacks) {
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    this.callbacks = callbacks;
    this.incineratorZone = getIncineratorZone(this.width, this.height);

    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.15, scale: 0.001 },
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 6,
    });
    this.world = this.engine.world;

    this.rebuildBoundaries();
    this.bindCollisionEvents();
  }

  public getFloorTopY(): number {
    return this.height - (this.width < 640 ? 72 : 68);
  }

  public getTotalShardBodyCount(): number {
    let total = 0;
    for (const g of this.completedShards.values()) {
      total += g.bodies.length;
    }
    return total;
  }

  public getAllSolidPlatformBodies(): Matter.Body[] {
    const list: Matter.Body[] = [];
    for (const cluster of this.clusters.values()) {
      for (const b of cluster.bodies) {
        const m = this.bodyMeta.get(b.id);
        if (m && !m.isDetached) list.push(b);
      }
    }
    for (const group of this.completedShards.values()) {
      for (const b of group.bodies) {
        list.push(b);
      }
    }
    return list;
  }

  /**
   * Lets external interactions (like the ++ particle platformer stomping on rubble)
   * fracture a breakable completed shard body cleanly.
   */
  public queueShardSplit(bodyId: number) {
    const meta = this.bodyMeta.get(bodyId);
    if (!meta || meta.kind !== 'completed-shard') return;
    if (meta.shardArea < MIN_BREAKABLE_SHARD_AREA) return;
    if (this.getTotalShardBodyCount() >= MAX_TOTAL_SHARDS) return;
    if (performance.now() - meta.createdAt < 280) return;
    this.pendingShardSplits.add(bodyId);
  }

  public attachCanvas(canvas: HTMLCanvasElement) {
    this.detachCanvas();

    const getCanvasPoint = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      audioEngine.unlock();
      const pt = getCanvasPoint(e.clientX, e.clientY);
      const hit = this.queryInteractiveBodyAt(pt);
      this.pointerDownPos = {
        x: pt.x,
        y: pt.y,
        time: performance.now(),
        bodyId: hit ? hit.id : null,
      };
      if (hit) {
        const meta = this.bodyMeta.get(hit.id);
        if (meta && !meta.isDetached) {
          const isShard = meta.kind === 'completed-shard';
          const cluster = !isShard ? this.clusters.get(meta.taskId) : null;
          const anchor =
            cluster && !cluster.shattered ? this.getClusterCentroid(cluster) : hit.position;
          this.dragState = {
            body: hit,
            taskId: meta.taskId,
            isShard,
            grabOffset: { x: pt.x - anchor.x, y: pt.y - anchor.y },
            targetX: pt.x,
            targetY: pt.y,
            smoothVx: 0,
            smoothVy: 0,
          };
          if (!isShard) {
            this.draggedTaskId = meta.taskId;
            if (cluster) {
              cluster.hasLanded = true;
            }
          }
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic events
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = getCanvasPoint(e.clientX, e.clientY);

      if (this.dragState) {
        const prevX = this.dragState.targetX;
        const prevY = this.dragState.targetY;
        this.dragState.targetX = pt.x;
        this.dragState.targetY = pt.y;
        this.dragState.smoothVx = this.dragState.smoothVx * 0.55 + (pt.x - prevX) * 0.45;
        this.dragState.smoothVy = this.dragState.smoothVy * 0.55 + (pt.y - prevY) * 0.45;

        if (!this.dragState.isShard) {
          const { inside, proximity } = getIncineratorProximity(pt, this.incineratorZone);
          this.callbacks.onIncineratorProximity(proximity, inside, true);
        }
        return;
      }

      const hit = this.queryInteractiveBodyAt(pt);
      const nextHoverId = hit ? hit.id : null;

      if (nextHoverId !== this.hoveredBodyId) {
        this.hoveredBodyId = nextHoverId;
        if (nextHoverId !== null) {
          const meta = this.bodyMeta.get(nextHoverId);
          this.callbacks.onHoverChange(
            meta
              ? {
                  taskId: meta.taskId,
                  subtaskLabel: meta.subtaskLabel,
                  isShard: meta.kind === 'completed-shard',
                }
              : null,
          );
        } else {
          this.callbacks.onHoverChange(null);
        }
      }
    };

    const finishDrag = (pt: Vector2, checkClick: boolean) => {
      const down = this.pointerDownPos;
      const activeDrag = this.dragState;

      this.pointerDownPos = null;
      this.dragState = null;
      this.draggedTaskId = null;
      this.callbacks.onIncineratorProximity(0, false, false);

      if (activeDrag) {
        if (!activeDrag.isShard) {
          const { inside } = getIncineratorProximity(pt, this.incineratorZone);
          if (inside) {
            this.completeAndShatterTask(activeDrag.taskId);
            return;
          }

          const cluster = this.clusters.get(activeDrag.taskId);
          if (cluster) {
            const throwVx = Math.max(-14, Math.min(14, activeDrag.smoothVx * 0.55));
            const throwVy = Math.max(-14, Math.min(14, activeDrag.smoothVy * 0.55));
            const throwSpeed = Math.hypot(throwVx, throwVy);
            const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);

            if (throwSpeed > 2.8) {
              for (const b of intact) {
                Matter.Body.setVelocity(b, { x: throwVx, y: throwVy });
              }
            } else if (!cluster.shattered) {
              this.alignClusterToGrid(cluster, true);
            }
            this.persistClusterLayout(cluster, true);
          }
        } else {
          const throwVx = Math.max(-15, Math.min(15, activeDrag.smoothVx * 0.65));
          const throwVy = Math.max(-15, Math.min(15, activeDrag.smoothVy * 0.65));
          Matter.Body.setVelocity(activeDrag.body, { x: throwVx, y: throwVy });
        }
      }

      if (checkClick && down && down.bodyId !== null) {
        const dist = Math.hypot(pt.x - down.x, pt.y - down.y);
        const elapsed = performance.now() - down.time;
        if (dist < 8 && elapsed < 340) {
          const meta = this.bodyMeta.get(down.bodyId);
          if (meta && meta.kind === 'task-block' && !meta.isDetached) {
            this.callbacks.onTaskClick(meta.taskId);
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const pt = getCanvasPoint(e.clientX, e.clientY);
      finishDrag(pt, true);
    };

    const onPointerCancel = (e: PointerEvent) => {
      const pt = getCanvasPoint(e.clientX, e.clientY);
      finishDrag(pt, false);
    };

    const onContextMenu = (e: MouseEvent) => {
      const pt = getCanvasPoint(e.clientX, e.clientY);
      const hit = this.queryInteractiveBodyAt(pt);
      if (!hit) return;
      const meta = this.bodyMeta.get(hit.id);
      if (!meta || meta.isDetached || meta.kind === 'boundary') return;

      e.preventDefault();
      this.dragState = null;
      this.draggedTaskId = null;
      this.pointerDownPos = null;
      this.callbacks.onIncineratorProximity(0, false, false);

      const group = meta.shardGroupId ? this.completedShards.get(meta.shardGroupId) : null;
      this.callbacks.onContextMenu({
        kind: meta.kind === 'completed-shard' ? 'completed-shard' : 'task',
        taskId: meta.taskId,
        groupId: meta.shardGroupId,
        isSubtaskShard: group?.isSubtaskShard ?? false,
        title: group ? group.title : meta.title,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('contextmenu', onContextMenu);

    this.cleanupListeners = [
      () => canvas.removeEventListener('pointerdown', onPointerDown),
      () => window.removeEventListener('pointermove', onPointerMove),
      () => window.removeEventListener('pointerup', onPointerUp),
      () => window.removeEventListener('pointercancel', onPointerCancel),
      () => canvas.removeEventListener('contextmenu', onContextMenu),
    ];
  }

  public detachCanvas() {
    for (const fn of this.cleanupListeners) fn();
    this.cleanupListeners = [];
    this.dragState = null;
  }

  public resize(width: number, height: number) {
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    this.incineratorZone = getIncineratorZone(this.width, this.height);
    this.rebuildBoundaries();

    const floorLimit = this.getFloorTopY();
    for (const cluster of this.clusters.values()) {
      const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
      if (intact.length === 0) continue;

      const centroid = this.getClusterCentroid(cluster);
      const halfW = Math.min(cluster.totalWidth / 2, Math.max(24, this.width / 2 - 10));
      const halfH = Math.min(cluster.totalHeight / 2, Math.max(20, (floorLimit - 64) / 2));

      const minX = halfW + 8;
      const maxX = Math.max(minX, this.width - halfW - 8);
      const maxY = floorLimit - halfH - 2;

      const clampedX = Math.max(minX, Math.min(maxX, centroid.x));
      const clampedY = Math.min(maxY, centroid.y);
      const dx = clampedX - centroid.x;
      const dy = clampedY - centroid.y;

      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        for (const body of intact) {
          Matter.Body.setPosition(body, { x: body.position.x + dx, y: body.position.y + dy });
          Matter.Body.setVelocity(body, { x: 0, y: 0 });
        }
      }
    }

    for (const group of this.completedShards.values()) {
      for (const body of group.bodies) {
        const clampedX = Math.max(16, Math.min(this.width - 16, body.position.x));
        const clampedY = Math.min(floorLimit - 8, body.position.y);
        if (
          Math.abs(clampedX - body.position.x) > 0.5 ||
          Math.abs(clampedY - body.position.y) > 0.5
        ) {
          Matter.Body.setPosition(body, { x: clampedX, y: clampedY });
          Matter.Body.setVelocity(body, { x: 0, y: 0 });
        }
      }
    }
  }

  private rebuildBoundaries() {
    for (const b of this.boundaries) {
      Matter.Composite.remove(this.world, b);
    }

    const wallThickness = 140;
    const floorY = this.getFloorTopY() + wallThickness / 2;
    const ceilingY = -360;

    const opts: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      restitution: 0.05,
      friction: 0.88,
      label: 'boundary',
    };

    const floor = Matter.Bodies.rectangle(
      this.width / 2,
      floorY,
      this.width + wallThickness * 4,
      wallThickness,
      opts,
    );
    const leftWall = Matter.Bodies.rectangle(
      -wallThickness / 2,
      this.height / 2,
      wallThickness,
      this.height * 3,
      opts,
    );
    const rightWall = Matter.Bodies.rectangle(
      this.width + wallThickness / 2,
      this.height / 2,
      wallThickness,
      this.height * 3,
      opts,
    );
    const ceiling = Matter.Bodies.rectangle(
      this.width / 2,
      ceilingY,
      this.width + wallThickness * 4,
      wallThickness,
      opts,
    );

    this.boundaries = [floor, leftWall, rightWall, ceiling];
    Matter.Composite.add(this.world, this.boundaries);
  }

  private getClusterSpeed(cluster: TaskClusterHandle): number {
    const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
    if (intact.length === 0) return 0;
    let sum = 0;
    for (const b of intact) {
      sum += Math.hypot(b.velocity.x, b.velocity.y);
    }
    return sum / intact.length;
  }

  private getClusterAverageAngle(cluster: TaskClusterHandle): number {
    const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
    if (intact.length === 0) return 0;
    let sinSum = 0;
    let cosSum = 0;
    for (const b of intact) {
      sinSum += Math.sin(b.angle);
      cosSum += Math.cos(b.angle);
    }
    return Math.atan2(sinSum, cosSum);
  }

  private alignClusterToGrid(cluster: TaskClusterHandle, snapHorizontal: boolean) {
    const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
    if (intact.length === 0) return;

    const centroid = this.getClusterCentroid(cluster);
    const avgAngle = this.getClusterAverageAngle(cluster);
    const targetAngle = snapToOrthogonalAngle(avgAngle);
    const angleDiff = targetAngle - avgAngle;

    let dx = 0;
    if (snapHorizontal) {
      const snappedX = Math.max(
        cluster.totalWidth / 2 + 12,
        Math.min(this.width - cluster.totalWidth / 2 - 12, snapToGrid(centroid.x, GRID_SIZE)),
      );
      dx = snappedX - centroid.x;
    }

    const cos = Math.cos(angleDiff);
    const sin = Math.sin(angleDiff);

    for (const body of intact) {
      const rx = body.position.x - centroid.x;
      const ry = body.position.y - centroid.y;
      const nx = centroid.x + rx * cos - ry * sin + dx;
      const ny = centroid.y + rx * sin + ry * cos;
      Matter.Body.setPosition(body, { x: nx, y: ny });
      Matter.Body.setAngle(body, targetAngle);
      Matter.Body.setAngularVelocity(body, 0);
      if (snapHorizontal) {
        Matter.Body.setVelocity(body, { x: body.velocity.x * 0.15, y: body.velocity.y * 0.4 });
      }
    }
  }

  private persistClusterLayout(cluster: TaskClusterHandle, force = false) {
    const now = performance.now();
    if (!force && now - cluster.lastSettledAt < 650) return;

    const centroid = this.getClusterCentroid(cluster);
    const avgAngle = snapToOrthogonalAngle(this.getClusterAverageAngle(cluster));

    const movedEnough =
      cluster.lastSavedX === null ||
      cluster.lastSavedY === null ||
      cluster.lastSavedAngle === null ||
      Math.hypot(centroid.x - cluster.lastSavedX, centroid.y - cluster.lastSavedY) > 4 ||
      Math.abs(avgAngle - cluster.lastSavedAngle) > 0.05;

    if (!movedEnough) return;

    cluster.lastSavedX = centroid.x;
    cluster.lastSavedY = centroid.y;
    cluster.lastSavedAngle = avgAngle;
    cluster.lastSettledAt = now;

    this.callbacks.onLayoutChange(cluster.taskId, centroid.x, centroid.y, avgAngle);
  }

  private applyDragForce() {
    const drag = this.dragState;
    if (!drag) return;

    const floorLimit = this.getFloorTopY();

    if (drag.isShard) {
      const clampedX = Math.max(14, Math.min(this.width - 14, drag.targetX - drag.grabOffset.x));
      const clampedY = Math.max(54, Math.min(floorLimit - 8, drag.targetY - drag.grabOffset.y));
      const vx = Math.max(-18, Math.min(18, (clampedX - drag.body.position.x) * 0.36));
      const vy = Math.max(-18, Math.min(18, (clampedY - drag.body.position.y) * 0.36));
      Matter.Body.setVelocity(drag.body, { x: vx, y: vy });
      Matter.Body.setAngularVelocity(drag.body, drag.body.angularVelocity * 0.8);
      return;
    }

    const cluster = this.clusters.get(drag.taskId);
    if (!cluster) return;

    const halfW = Math.min(cluster.totalWidth / 2, this.width / 2 - 12);
    const halfH = Math.min(cluster.totalHeight / 2, (floorLimit - 60) / 2);

    const desiredCenterX = Math.max(
      halfW + 8,
      Math.min(this.width - halfW - 8, drag.targetX - drag.grabOffset.x),
    );
    const desiredCenterY = Math.max(
      56 + halfH,
      Math.min(floorLimit - halfH + 34, drag.targetY - drag.grabOffset.y),
    );

    if (cluster.shattered) {
      const vx = Math.max(-18, Math.min(18, (drag.targetX - drag.body.position.x) * 0.35));
      const vy = Math.max(-18, Math.min(18, (drag.targetY - drag.body.position.y) * 0.35));
      Matter.Body.setVelocity(drag.body, { x: vx, y: vy });
      Matter.Body.setAngularVelocity(drag.body, drag.body.angularVelocity * 0.8);
      return;
    }

    const centroid = this.getClusterCentroid(cluster);
    const vx = Math.max(-18, Math.min(18, (desiredCenterX - centroid.x) * 0.34));
    const vy = Math.max(-18, Math.min(18, (desiredCenterY - centroid.y) * 0.34));
    const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
    const avgAngle = this.getClusterAverageAngle(cluster);
    const targetAngle = snapToOrthogonalAngle(avgAngle);
    const angleCorrection = (targetAngle - avgAngle) * 0.14;

    for (const body of intact) {
      Matter.Body.setVelocity(body, { x: vx, y: vy });
      Matter.Body.setAngularVelocity(body, body.angularVelocity * 0.68 + angleCorrection);
    }
  }

  private processPendingShardSplits() {
    if (this.pendingShardSplits.size === 0) return;

    const toSplit = Array.from(this.pendingShardSplits);
    this.pendingShardSplits.clear();

    for (const bodyId of toSplit) {
      if (this.getTotalShardBodyCount() >= MAX_TOTAL_SHARDS) break;

      const meta = this.bodyMeta.get(bodyId);
      if (!meta || meta.kind !== 'completed-shard' || !meta.shardGroupId) continue;
      if (meta.shardArea < MIN_BREAKABLE_SHARD_AREA) continue;

      const group = this.completedShards.get(meta.shardGroupId);
      if (!group) continue;

      const bodyIdx = group.bodies.findIndex((b) => b.id === bodyId);
      if (bodyIdx === -1) continue;

      const body = group.bodies[bodyIdx];
      // Extract local unrotated polygon vertices around body.position
      const cos = Math.cos(-body.angle);
      const sin = Math.sin(-body.angle);
      const localVerts: Vector2[] = body.vertices.map((v) => {
        const dx = v.x - body.position.x;
        const dy = v.y - body.position.y;
        return {
          x: dx * cos - dy * sin,
          y: dx * sin + dy * cos,
        };
      });

      const pieces = fractureConvexPolygon(
        localVerts,
        2,
        meta.seed * 31 + Math.floor(performance.now()),
        MIN_BREAKABLE_SHARD_AREA * 0.42,
      );
      if (pieces.length < 2) continue;

      // Remove parent shard cleanly
      if (this.dragState?.body.id === bodyId) {
        this.dragState = null;
      }
      Matter.Composite.remove(group.composite, body);
      this.bodyMeta.delete(bodyId);
      group.bodies.splice(bodyIdx, 1);

      const cosFwd = Math.cos(body.angle);
      const sinFwd = Math.sin(body.angle);
      const now = performance.now();

      for (const piece of pieces) {
        const wx = body.position.x + piece.offset.x * cosFwd - piece.offset.y * sinFwd;
        const wy = body.position.y + piece.offset.x * sinFwd + piece.offset.y * cosFwd;

        const child = Matter.Bodies.fromVertices(
          wx,
          wy,
          [piece.vertices],
          {
            density: 0.0022,
            friction: 0.78,
            restitution: 0.2,
            frictionAir: 0.02,
            label: `completed-shard:${group.groupId}`,
          },
          false,
        );
        Matter.Body.setAngle(child, body.angle);
        const popLen = Math.hypot(piece.offset.x, piece.offset.y) || 1;
        Matter.Body.setVelocity(child, {
          x: body.velocity.x * 0.45 + (piece.offset.x / popLen) * 1.8 + (Math.random() - 0.5) * 1.2,
          y: body.velocity.y * 0.45 + (piece.offset.y / popLen) * 1.4 - 1.2,
        });
        Matter.Body.setAngularVelocity(child, (Math.random() - 0.5) * 0.28);

        const childMeta: BodyMeta = {
          kind: 'completed-shard',
          taskId: group.taskId,
          shardGroupId: group.groupId,
          subtaskId: null,
          subtaskLabel: null,
          quarkSymbol: null,
          title: group.title,
          material: group.material,
          effortMinutes: meta.effortMinutes,
          width: piece.width,
          height: piece.height,
          cornerRadius: 2,
          isPolygon: true,
          seed: this.seedCounter++,
          isDetached: false,
          detachedAt: null,
          isShattered: true,
          damageLevel: 0.55,
          isPrimaryLabelHolder: false,
          shardArea: piece.area,
          createdAt: now,
        };

        this.bodyMeta.set(child.id, childMeta);
        group.bodies.push(child);
        Matter.Composite.add(group.composite, child);
      }

      this.spawnParticles(body.position.x, body.position.y, group.material, 5, 'dust');
      audioEngine.playWeldSnap(group.material);
    }
  }

  public step(deltaMs: number) {
    const clampedFrame = Math.min(Math.max(deltaMs, 0), 33.34);
    this.accumulatorMs += clampedFrame;

    let steps = 0;
    while (this.accumulatorMs >= FIXED_SUBSTEP_MS && steps < 4) {
      this.applyDragForce();
      Matter.Engine.update(this.engine, FIXED_SUBSTEP_MS);
      this.processPendingShardSplits();
      this.accumulatorMs -= FIXED_SUBSTEP_MS;
      steps++;
    }

    const now = performance.now();

    for (const cluster of this.clusters.values()) {
      const isDragged = this.draggedTaskId === cluster.taskId;

      if (!isDragged && !cluster.shattered) {
        const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
        if (intact.length > 0) {
          const avgSpeed = this.getClusterSpeed(cluster);
          const avgAngVel =
            intact.reduce((acc, b) => acc + Math.abs(b.angularVelocity), 0) / intact.length;

          if (avgSpeed < 2.2) {
            for (const body of intact) {
              const target = snapToOrthogonalAngle(body.angle);
              const err = target - body.angle;
              if (Math.abs(err) > 0.003 && Math.abs(err) < 0.72) {
                Matter.Body.setAngularVelocity(body, body.angularVelocity * 0.72 + err * 0.16);
              }
            }
          }

          if (avgSpeed < 0.14 && avgAngVel < 0.015) {
            for (const body of intact) {
              Matter.Body.setVelocity(body, {
                x: body.velocity.x * 0.5,
                y: body.velocity.y * 0.5,
              });
              Matter.Body.setAngularVelocity(body, body.angularVelocity * 0.5);
            }
          }

          if (avgSpeed < 0.35 && avgAngVel < 0.025) {
            if (!cluster.hasLanded && now - cluster.spawnedAt > 320) {
              cluster.hasLanded = true;
            }
            const avgAngle = this.getClusterAverageAngle(cluster);
            const targetAngle = snapToOrthogonalAngle(avgAngle);
            if (Math.abs(targetAngle - avgAngle) > 0.003 && Math.abs(targetAngle - avgAngle) < 0.34) {
              this.alignClusterToGrid(cluster, false);
            }
            const centroid = this.getClusterCentroid(cluster);
            const snappedX = snapToGrid(centroid.x, GRID_SIZE);
            if (
              Math.abs(snappedX - centroid.x) > 0.4 &&
              Math.abs(snappedX - centroid.x) <= GRID_SIZE / 2
            ) {
              const stepX = (snappedX - centroid.x) * 0.24;
              for (const body of intact) {
                Matter.Body.setPosition(body, { x: body.position.x + stepX, y: body.position.y });
              }
            }
            this.persistClusterLayout(cluster, false);
          }
        }
      }
    }

    for (const group of this.completedShards.values()) {
      for (const body of group.bodies) {
        if (this.dragState?.body === body) continue;
        const speed = Math.hypot(body.velocity.x, body.velocity.y);
        if (speed < 0.14 && Math.abs(body.angularVelocity) < 0.02) {
          Matter.Body.setVelocity(body, { x: body.velocity.x * 0.55, y: body.velocity.y * 0.55 });
          Matter.Body.setAngularVelocity(body, body.angularVelocity * 0.55);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.vx *= 0.982;
      p.rotation += p.vRot;
      p.alpha -= p.decay;
      if (p.alpha <= 0.01) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += (s.maxRadius - s.radius) * 0.16;
      s.alpha -= 0.045;
      if (s.alpha <= 0.01) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private pickOpenSpawnX(blockWidth: number, staggerIndex: number): number {
    const rightReserve = this.width >= 640 ? 216 : 16;
    const minX = blockWidth / 2 + 16;
    const maxX = Math.max(minX, this.width - rightReserve - blockWidth / 2);

    const candidates: number[] = [];
    const step = Math.max(GRID_SIZE * 2, Math.round((blockWidth + GRID_SIZE) / 2));
    for (let x = snapToGrid(minX, GRID_SIZE); x <= maxX; x += step) {
      candidates.push(Math.max(minX, Math.min(maxX, x)));
    }
    if (candidates.length === 0) {
      return Math.round((minX + maxX) / 2);
    }

    let bestX = candidates[staggerIndex % candidates.length];
    let bestScore = Infinity;

    for (let idx = 0; idx < candidates.length; idx++) {
      const cx = candidates[(idx + staggerIndex) % candidates.length];
      let overlapScore = 0;
      for (const existing of this.clusters.values()) {
        const ec = this.getClusterCentroid(existing);
        const dist = Math.abs(ec.x - cx);
        const minClearance = (existing.totalWidth + blockWidth) * 0.5 + 12;
        if (dist < minClearance) {
          overlapScore += (minClearance - dist) / minClearance + 1;
        }
      }
      if (overlapScore < bestScore) {
        bestScore = overlapScore;
        bestX = cx;
      }
    }

    return Math.max(minX, Math.min(maxX, snapToGrid(bestX, GRID_SIZE)));
  }

  public spawnTask(task: TaskItem, staggerIndex = 0) {
    if (this.clusters.has(task.id)) return;

    const spec = MATERIAL_SPECS[task.material];
    const remainingSubtasks = task.subtasks.filter((s) => !s.isDone);
    const hasSubtasks = remainingSubtasks.length > 0;
    const layout = computeBlockGeometry(task.effortMinutes, remainingSubtasks.length, this.width);

    const hasSavedPos =
      typeof task.posX === 'number' &&
      Number.isFinite(task.posX) &&
      typeof task.posY === 'number' &&
      Number.isFinite(task.posY);

    let centerX: number;
    let startY: number;
    const initialAngle = hasSavedPos ? snapToOrthogonalAngle(task.angle || 0) : 0;

    if (hasSavedPos) {
      const floorLimit = this.getFloorTopY();
      centerX = Math.max(
        layout.totalWidth / 2 + 12,
        Math.min(this.width - layout.totalWidth / 2 - 12, task.posX!),
      );
      startY = Math.max(
        layout.totalHeight / 2 + 64,
        Math.min(floorLimit - layout.totalHeight / 2 - 2, task.posY!),
      );
    } else {
      centerX = this.pickOpenSpawnX(layout.totalWidth, staggerIndex);
      const floorLimit = this.getFloorTopY();
      startY = Math.max(
        layout.totalHeight / 2 + 80,
        floorLimit - layout.totalHeight / 2 - 108 - (staggerIndex % 3) * (GRID_SIZE * 2),
      );
    }

    const composite = Matter.Composite.create({ label: `task:${task.id}` });
    const bodies: Matter.Body[] = [];
    const constraints: Matter.Constraint[] = [];
    const cos = Math.cos(initialAngle);
    const sin = Math.sin(initialAngle);
    const now = performance.now();

    if (hasSubtasks && remainingSubtasks.length >= 2) {
      const partition = computeIrregularSubtaskPolygons(
        layout.totalWidth,
        layout.totalHeight,
        remainingSubtasks.length,
        hashStringToSeed(task.id),
        0.75,
      );

      for (let i = 0; i < partition.pieces.length; i++) {
        const piece = partition.pieces[i];
        const sub = remainingSubtasks[i] ?? null;
        const bx = centerX + piece.offset.x * cos - piece.offset.y * sin;
        const by = startY + piece.offset.x * sin + piece.offset.y * cos;

        const body = Matter.Bodies.fromVertices(
          bx,
          by,
          [piece.vertices],
          {
            density: spec.density,
            friction: spec.friction,
            restitution: spec.restitution,
            frictionAir: spec.frictionAir,
            label: `task-part:${task.id}`,
          },
          false,
        );

        if (Math.abs(initialAngle) > 1e-4) {
          Matter.Body.setAngle(body, initialAngle);
        }

        const meta: BodyMeta = {
          kind: 'task-block',
          taskId: task.id,
          subtaskId: sub ? sub.id : null,
          subtaskLabel: sub ? sub.label : null,
          quarkSymbol: sub ? getSubtaskQuark(sub.positionIndex).symbol : null,
          title: task.title,
          material: task.material,
          effortMinutes: task.effortMinutes,
          width: piece.width,
          height: piece.height,
          cornerRadius: 4,
          isPolygon: true,
          seed: this.seedCounter++,
          isDetached: false,
          detachedAt: null,
          isShattered: false,
          damageLevel: task.damageLevel,
          isPrimaryLabelHolder: i === 0,
          shardArea: piece.area,
          createdAt: now,
        };

        this.bodyMeta.set(body.id, meta);
        bodies.push(body);
        Matter.Composite.add(composite, body);
      }

      for (const link of partition.links) {
        const bodyA = bodies[link.indexA];
        const bodyB = bodies[link.indexB];
        if (!bodyA || !bodyB) continue;

        const rotatePt = (p: Vector2) => ({
          x: p.x * cos - p.y * sin,
          y: p.x * sin + p.y * cos,
        });

        const c1 = Matter.Constraint.create({
          bodyA,
          bodyB,
          pointA: rotatePt(link.pointA1),
          pointB: rotatePt(link.pointB1),
          length: 0,
          stiffness: 0.98,
          damping: 0.14,
        });
        const c2 = Matter.Constraint.create({
          bodyA,
          bodyB,
          pointA: rotatePt(link.pointA2),
          pointB: rotatePt(link.pointB2),
          length: 0,
          stiffness: 0.98,
          damping: 0.14,
        });
        constraints.push(c1, c2);
        Matter.Composite.add(composite, [c1, c2]);
      }
    } else {
      const sub = hasSubtasks ? remainingSubtasks[0] : null;
      const body = Matter.Bodies.rectangle(
        centerX,
        startY,
        layout.totalWidth - 2,
        layout.totalHeight - 2,
        {
          density: spec.density,
          friction: spec.friction,
          restitution: spec.restitution,
          frictionAir: spec.frictionAir,
          angle: initialAngle,
          chamfer: { radius: layout.cornerRadius },
          label: `task-part:${task.id}`,
        },
      );

      const meta: BodyMeta = {
        kind: 'task-block',
        taskId: task.id,
        subtaskId: sub ? sub.id : null,
        subtaskLabel: sub ? sub.label : null,
        quarkSymbol: sub ? getSubtaskQuark(sub.positionIndex).symbol : null,
        title: task.title,
        material: task.material,
        effortMinutes: task.effortMinutes,
        width: layout.totalWidth - 2,
        height: layout.totalHeight - 2,
        cornerRadius: layout.cornerRadius,
        isPolygon: false,
        seed: this.seedCounter++,
        isDetached: false,
        detachedAt: null,
        isShattered: false,
        damageLevel: task.damageLevel,
        isPrimaryLabelHolder: true,
        shardArea: (layout.totalWidth - 2) * (layout.totalHeight - 2),
        createdAt: now,
      };

      this.bodyMeta.set(body.id, meta);
      bodies.push(body);
      Matter.Composite.add(composite, body);
    }

    Matter.Composite.add(this.world, composite);
    this.clusters.set(task.id, {
      taskId: task.id,
      composite,
      bodies,
      constraints,
      material: task.material,
      effortMinutes: task.effortMinutes,
      title: task.title,
      damageLevel: task.damageLevel,
      shattered: false,
      subtaskCount: task.subtasks.length,
      remainingSubtasks: remainingSubtasks.length,
      spawnedAt: now,
      totalWidth: layout.totalWidth,
      totalHeight: layout.totalHeight,
      lastSavedX: hasSavedPos ? centerX : null,
      lastSavedY: hasSavedPos ? startY : null,
      lastSavedAngle: hasSavedPos ? initialAngle : null,
      lastSettledAt: now,
      hasLanded: false,
    });
  }

  public removeTask(taskId: string) {
    const cluster = this.clusters.get(taskId);
    if (!cluster) return;
    for (const b of cluster.bodies) {
      this.bodyMeta.delete(b.id);
    }
    Matter.Composite.remove(this.world, cluster.composite);
    this.clusters.delete(taskId);
  }

  public respawnTask(task: TaskItem) {
    const existing = this.clusters.get(task.id);
    const keepPos = existing ? this.getClusterCentroid(existing) : null;
    const keepAngle = existing ? snapToOrthogonalAngle(this.getClusterAverageAngle(existing)) : 0;
    this.removeTask(task.id);
    this.spawnTask(
      keepPos ? { ...task, posX: keepPos.x, posY: keepPos.y, angle: keepAngle } : task,
      0,
    );
  }

  /**
   * Completes ONE subtask by breaking ONLY that single subtask polygon into persistent small
   * breakable pieces — leaving all other subtasks in the parent task welded and intact.
   * Returns true if this was the last body in the cluster (caller can mark task completed).
   */
  public snapSubtask(taskId: string, subtaskId: string): boolean {
    const cluster = this.clusters.get(taskId);
    if (!cluster) return false;

    const targetIdx = cluster.bodies.findIndex((b) => {
      const m = this.bodyMeta.get(b.id);
      return m?.subtaskId === subtaskId && !m.isDetached;
    });
    if (targetIdx === -1) return false;

    const targetBody = cluster.bodies[targetIdx];
    const meta = this.bodyMeta.get(targetBody.id);
    if (!meta) return false;

    // If this was the ONLY remaining block in the cluster, shatter it cleanly as task completion
    const remainingBodies = cluster.bodies.filter(
      (b) => b.id !== targetBody.id && !this.bodyMeta.get(b.id)?.isDetached,
    );
    if (remainingBodies.length === 0) {
      this.completeAndShatterTask(taskId);
      return true;
    }

    // Disconnect weld constraints touching ONLY this subtask
    const remainingConstraints: Matter.Constraint[] = [];
    for (const c of cluster.constraints) {
      if (c.bodyA === targetBody || c.bodyB === targetBody) {
        Matter.Composite.remove(cluster.composite, c);
      } else {
        remainingConstraints.push(c);
      }
    }
    cluster.constraints = remainingConstraints;

    // Extract this single subtask's exact polygon vertices in local frame
    const cos = Math.cos(-targetBody.angle);
    const sin = Math.sin(-targetBody.angle);
    const localVerts: Vector2[] = targetBody.vertices.map((v) => {
      const dx = v.x - targetBody.position.x;
      const dy = v.y - targetBody.position.y;
      return {
        x: dx * cos - dy * sin,
        y: dx * sin + dy * cos,
      };
    });

    const pieceOrigin = { x: targetBody.position.x, y: targetBody.position.y };
    const pieceAngle = targetBody.angle;
    const subtaskLabel = meta.subtaskLabel || 'Subtask';

    // Remove ONLY this 1 subtask body from the active cluster
    Matter.Composite.remove(cluster.composite, targetBody);
    this.bodyMeta.delete(targetBody.id);
    cluster.bodies.splice(targetIdx, 1);
    cluster.remainingSubtasks = Math.max(0, cluster.remainingSubtasks - 1);

    if (
      remainingBodies.length > 0 &&
      !remainingBodies.some((b) => this.bodyMeta.get(b.id)?.isPrimaryLabelHolder)
    ) {
      const firstMeta = this.bodyMeta.get(remainingBodies[0].id);
      if (firstMeta) firstMeta.isPrimaryLabelHolder = true;
    }

    // Break ONLY that 1 subtask polygon into 3–4 persistent breakable small pieces!
    const { area: subArea } = polygonAreaAndCentroid(localVerts);
    const desiredPieces = subArea > 3200 ? 4 : 3;
    const pieces = fractureConvexPolygon(
      localVerts,
      desiredPieces,
      hashStringToSeed(`${taskId}:${subtaskId}`),
      190,
    );

    const shardList =
      pieces.length > 0
        ? pieces
        : [
            {
              vertices: localVerts,
              offset: { x: 0, y: 0 },
              area: subArea,
              width: meta.width,
              height: meta.height,
            },
          ];

    const groupId = `${taskId}:sub:${subtaskId}`;
    this.removeCompletedShardsSilently(groupId);
    const shardComposite = Matter.Composite.create({ label: `completed-shards:${groupId}` });
    const shardBodies: Matter.Body[] = [];
    const cosFwd = Math.cos(pieceAngle);
    const sinFwd = Math.sin(pieceAngle);
    const now = performance.now();

    for (const piece of shardList) {
      const wx = pieceOrigin.x + piece.offset.x * cosFwd - piece.offset.y * sinFwd;
      const wy = pieceOrigin.y + piece.offset.x * sinFwd + piece.offset.y * cosFwd;

      const shardBody = Matter.Bodies.fromVertices(
        wx,
        wy,
        [piece.vertices],
        {
          density: 0.0022,
          friction: 0.78,
          restitution: 0.22,
          frictionAir: 0.019,
          label: `completed-shard:${groupId}`,
        },
        false,
      );
      Matter.Body.setAngle(shardBody, pieceAngle);
      const outLen = Math.hypot(piece.offset.x, piece.offset.y) || 1;
      Matter.Body.setVelocity(shardBody, {
        x: (piece.offset.x / outLen) * (2.0 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.4,
        y: (piece.offset.y / outLen) * 1.6 - 2.2,
      });
      Matter.Body.setAngularVelocity(shardBody, (Math.random() - 0.5) * 0.28);

      const shardMeta: BodyMeta = {
        kind: 'completed-shard',
        taskId,
        shardGroupId: groupId,
        subtaskId,
        subtaskLabel,
        quarkSymbol: meta.quarkSymbol,
        title: `${cluster.title} · ${subtaskLabel}`,
        material: cluster.material,
        effortMinutes: cluster.effortMinutes,
        width: piece.width,
        height: piece.height,
        cornerRadius: 2,
        isPolygon: true,
        seed: this.seedCounter++,
        isDetached: false,
        detachedAt: null,
        isShattered: true,
        damageLevel: 0.5,
        isPrimaryLabelHolder: false,
        shardArea: piece.area,
        createdAt: now,
      };

      this.bodyMeta.set(shardBody.id, shardMeta);
      shardBodies.push(shardBody);
      Matter.Composite.add(shardComposite, shardBody);
    }

    Matter.Composite.add(this.world, shardComposite);
    this.completedShards.set(groupId, {
      groupId,
      taskId,
      isSubtaskShard: true,
      title: `${cluster.title} · ${subtaskLabel}`,
      material: cluster.material,
      composite: shardComposite,
      bodies: shardBodies,
    });

    this.spawnParticles(pieceOrigin.x, pieceOrigin.y, cluster.material, 10, 'snap');
    audioEngine.playWeldSnap(cluster.material);
    this.callbacks.onShardCountChange?.(this.completedShards.size);
    return false;
  }

  public shatterCluster(taskId: string) {
    const cluster = this.clusters.get(taskId);
    if (!cluster || cluster.shattered) return;
    cluster.shattered = true;

    for (const c of cluster.constraints) {
      Matter.Composite.remove(cluster.composite, c);
    }
    cluster.constraints = [];

    const center = this.getClusterCentroid(cluster);
    for (const body of cluster.bodies) {
      const meta = this.bodyMeta.get(body.id);
      if (meta) {
        meta.isShattered = true;
        meta.damageLevel = Math.max(meta.damageLevel, 0.85);
      }
      const dx = body.position.x - center.x + (Math.random() - 0.5) * 16;
      const dy = body.position.y - center.y - 14;
      const len = Math.hypot(dx, dy) || 1;
      Matter.Body.setVelocity(body, {
        x: (dx / len) * (3.6 + Math.random() * 2.2),
        y: (dy / len) * (3.0 + Math.random() * 1.8) - 2.0,
      });
      Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.25);
    }

    cluster.damageLevel = 1;
    this.spawnParticles(center.x, center.y, cluster.material, 22, 'shatter');
    this.shockwaves.push({
      x: center.x,
      y: center.y,
      radius: 14,
      maxRadius: 108,
      alpha: 0.5,
      color: MATERIAL_SPECS[cluster.material].accentHex,
    });
    audioEngine.playGlassShatter();
    this.callbacks.onDamageChange(taskId, 1);
  }

  public completeAndShatterTask(taskId: string) {
    const cluster = this.clusters.get(taskId);
    if (!cluster) return;

    const center = this.getClusterCentroid(cluster);
    const avgAngle = this.getClusterAverageAngle(cluster);
    const { totalWidth, totalHeight, material, title, effortMinutes } = cluster;

    this.removeTask(taskId);
    this.spawnCompletedShardsAt(
      taskId,
      taskId,
      false,
      title,
      material,
      effortMinutes,
      center.x,
      center.y,
      totalWidth,
      totalHeight,
      avgAngle,
      true,
    );

    this.spawnParticles(center.x, center.y, material, 20, 'incinerate');
    this.shockwaves.push({
      x: center.x,
      y: center.y,
      radius: 14,
      maxRadius: 116,
      alpha: 0.55,
      color: '#34A853',
    });
    audioEngine.playIncinerateChime();
    this.callbacks.onTaskIncinerated(taskId);
    this.callbacks.onShardCountChange?.(this.completedShards.size);
  }

  public spawnRestoredCompletedShards(task: TaskItem, index = 0) {
    if (this.completedShards.has(task.id)) return;
    const layout = computeBlockGeometry(task.effortMinutes, 0, this.width);
    const floorLimit = this.getFloorTopY();
    const cx =
      typeof task.posX === 'number' && Number.isFinite(task.posX)
        ? Math.max(
            layout.totalWidth / 2 + 12,
            Math.min(this.width - layout.totalWidth / 2 - 12, task.posX),
          )
        : Math.max(80, Math.min(this.width - 120, 120 + (index % 5) * 140));
    const cy = Math.min(floorLimit - 34, Math.max(120, task.posY ?? floorLimit - 48));

    this.spawnCompletedShardsAt(
      task.id,
      task.id,
      false,
      task.title,
      task.material,
      task.effortMinutes,
      cx,
      cy,
      layout.totalWidth,
      layout.totalHeight,
      0,
      false,
    );
  }

  private spawnCompletedShardsAt(
    groupId: string,
    taskId: string,
    isSubtaskShard: boolean,
    title: string,
    material: TaskMaterial,
    effortMinutes: number,
    centerX: number,
    centerY: number,
    totalWidth: number,
    totalHeight: number,
    angle: number,
    burst: boolean,
  ) {
    this.removeCompletedShardsSilently(groupId);

    const areaFactor = (totalWidth * totalHeight) / (140 * 56);
    const shardCount = Math.max(6, Math.min(10, Math.round(5 + areaFactor * 2.1)));
    const partition = computeIrregularSubtaskPolygons(
      totalWidth * 0.96,
      totalHeight * 0.96,
      shardCount,
      hashStringToSeed(`${groupId}:completed-shards`),
      0.8,
    );

    const composite = Matter.Composite.create({ label: `completed-shards:${groupId}` });
    const bodies: Matter.Body[] = [];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const floorLimit = this.getFloorTopY();
    const now = performance.now();

    for (let i = 0; i < partition.pieces.length; i++) {
      const piece = partition.pieces[i];
      const bx = Math.max(
        18,
        Math.min(this.width - 18, centerX + piece.offset.x * cos - piece.offset.y * sin),
      );
      const by = Math.max(
        64,
        Math.min(floorLimit - 14, centerY + piece.offset.x * sin + piece.offset.y * cos),
      );

      const body = Matter.Bodies.fromVertices(
        bx,
        by,
        [piece.vertices],
        {
          density: 0.0022,
          friction: 0.78,
          restitution: 0.22,
          frictionAir: 0.018,
          label: `completed-shard:${groupId}`,
        },
        false,
      );

      if (burst) {
        const dx = piece.offset.x + (Math.random() - 0.5) * 14;
        const dy = piece.offset.y - 18;
        const len = Math.hypot(dx, dy) || 1;
        Matter.Body.setVelocity(body, {
          x: (dx / len) * (2.6 + Math.random() * 3.4),
          y: (dy / len) * (2.2 + Math.random() * 2.8) - 2.4,
        });
        Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.32);
      } else {
        Matter.Body.setAngle(body, (Math.random() - 0.5) * 1.4);
      }

      const meta: BodyMeta = {
        kind: 'completed-shard',
        taskId,
        shardGroupId: groupId,
        subtaskId: null,
        subtaskLabel: null,
        quarkSymbol: null,
        title,
        material,
        effortMinutes,
        width: piece.width,
        height: piece.height,
        cornerRadius: 2,
        isPolygon: true,
        seed: this.seedCounter++,
        isDetached: false,
        detachedAt: null,
        isShattered: true,
        damageLevel: 0.55,
        isPrimaryLabelHolder: false,
        shardArea: piece.area,
        createdAt: now,
      };

      this.bodyMeta.set(body.id, meta);
      bodies.push(body);
      Matter.Composite.add(composite, body);
    }

    Matter.Composite.add(this.world, composite);
    this.completedShards.set(groupId, {
      groupId,
      taskId,
      isSubtaskShard,
      title,
      material,
      composite,
      bodies,
    });
  }

  public removeCompletedShardsSilently(groupId: string) {
    const group = this.completedShards.get(groupId);
    if (!group) return;
    for (const b of group.bodies) {
      this.bodyMeta.delete(b.id);
    }
    Matter.Composite.remove(this.world, group.composite);
    this.completedShards.delete(groupId);
  }

  public removeAllShardsForTask(taskId: string) {
    for (const [groupId, group] of Array.from(this.completedShards.entries())) {
      if (group.taskId === taskId) {
        this.removeCompletedShardsSilently(groupId);
      }
    }
    this.callbacks.onShardCountChange?.(this.completedShards.size);
  }

  public dissolveCompletedShards(groupId: string) {
    const group = this.completedShards.get(groupId);
    if (!group) return;

    for (const b of group.bodies) {
      this.spawnParticles(b.position.x, b.position.y, group.material, 3, 'dust');
    }
    this.removeCompletedShardsSilently(groupId);
    audioEngine.playWeldSnap(group.material);
    this.callbacks.onShardCountChange?.(this.completedShards.size);
  }

  public dissolveAllCompletedShards(): string[] {
    const ids = Array.from(this.completedShards.keys());
    const taskIds: string[] = [];
    for (const id of ids) {
      const g = this.completedShards.get(id);
      if (g && !g.isSubtaskShard) taskIds.push(g.taskId);
      this.dissolveCompletedShards(id);
    }
    return taskIds;
  }

  public getClusterCentroid(cluster: TaskClusterHandle): { x: number; y: number } {
    const intact = cluster.bodies.filter((b) => !this.bodyMeta.get(b.id)?.isDetached);
    const list = intact.length > 0 ? intact : cluster.bodies;
    if (list.length === 0) return { x: this.width / 2, y: this.height / 2 };

    let sx = 0;
    let sy = 0;
    for (const b of list) {
      sx += b.position.x;
      sy += b.position.y;
    }
    return { x: sx / list.length, y: sy / list.length };
  }

  private queryInteractiveBodyAt(point: { x: number; y: number }): Matter.Body | null {
    const candidates: Matter.Body[] = [];
    for (const cluster of this.clusters.values()) {
      for (const b of cluster.bodies) {
        const meta = this.bodyMeta.get(b.id);
        if (meta && !meta.isDetached) {
          candidates.push(b);
        }
      }
    }
    for (const group of this.completedShards.values()) {
      for (const b of group.bodies) {
        candidates.push(b);
      }
    }
    const hits = Matter.Query.point(candidates, point);
    return hits.length > 0 ? hits[0] : null;
  }

  private bindCollisionEvents() {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      const now = performance.now();
      for (const pair of event.pairs) {
        const metaA = this.bodyMeta.get(pair.bodyA.id);
        const metaB = this.bodyMeta.get(pair.bodyB.id);

        if (metaA && metaB && metaA.taskId === metaB.taskId && metaA.kind === metaB.kind) continue;
        if (!metaA && !metaB) continue;

        const isShardA = metaA?.kind === 'completed-shard';
        const isShardB = metaB?.kind === 'completed-shard';

        const { relativeSpeed } = calculateImpactMomentum(
          Math.max(pair.bodyA.mass, pair.bodyB.mass),
          pair.bodyA.velocity,
          pair.bodyB.velocity,
        );

        // Easy breaking of completed shards on moderate impact (capped by minimum area & max count!)
        if (isShardA && relativeSpeed >= 2.8 && now - metaA.createdAt > 280) {
          this.queueShardSplit(pair.bodyA.id);
        }
        if (isShardB && relativeSpeed >= 2.8 && now - metaB.createdAt > 280) {
          this.queueShardSplit(pair.bodyB.id);
        }

        if (relativeSpeed < 2.0) continue;

        const contact = pair.collision.supports[0] ?? {
          x: (pair.bodyA.position.x + pair.bodyB.position.x) / 2,
          y: (pair.bodyA.position.y + pair.bodyB.position.y) / 2,
        };

        const applyImpactTo = (
          targetMeta: BodyMeta,
          strikerMaterial: TaskMaterial | 'wall',
          strikerMass: number,
        ) => {
          if (targetMeta.kind !== 'task-block') return;

          const strikerImpact = calculateImpactMomentum(
            strikerMass,
            pair.bodyA.velocity,
            pair.bodyB.velocity,
          );
          const outcome = evaluateCollisionDamage(
            strikerMaterial,
            targetMeta.material,
            strikerImpact.momentum,
            strikerImpact.relativeSpeed,
          );

          if (outcome.soundIntensity > 0.12) {
            audioEngine.playCollisionThud(targetMeta.material, outcome.soundIntensity);
          }

          if (outcome.shouldEmitDust) {
            this.spawnParticles(contact.x, contact.y, targetMeta.material, 6, 'dust');
          }

          const cluster = this.clusters.get(targetMeta.taskId);
          if (!cluster || !cluster.hasLanded) return;

          if (outcome.shouldShatter && cluster.bodies.length > 1 && !cluster.shattered) {
            this.shatterCluster(targetMeta.taskId);
            return;
          }

          if (outcome.damageDelta > 0) {
            const nextDamage = Math.min(1, cluster.damageLevel + outcome.damageDelta);
            if (nextDamage > cluster.damageLevel + 0.01) {
              cluster.damageLevel = nextDamage;
              for (const b of cluster.bodies) {
                const bm = this.bodyMeta.get(b.id);
                if (bm) bm.damageLevel = nextDamage;
              }
              const lastSaved = this.lastDamagePersist.get(targetMeta.taskId) ?? 0;
              if (now - lastSaved > 750) {
                this.lastDamagePersist.set(targetMeta.taskId, now);
                this.callbacks.onDamageChange(targetMeta.taskId, nextDamage);
              }
            }
          }
        };

        if (metaA && !metaA.isDetached && !isShardA && !isShardB) {
          applyImpactTo(
            metaA,
            metaB ? metaB.material : 'wall',
            pair.bodyB.isStatic ? pair.bodyA.mass : pair.bodyB.mass,
          );
        }
        if (metaB && !metaB.isDetached && !isShardB && !isShardA) {
          applyImpactTo(
            metaB,
            metaA ? metaA.material : 'wall',
            pair.bodyA.isStatic ? pair.bodyB.mass : pair.bodyA.mass,
          );
        }
      }
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    material: TaskMaterial,
    count: number,
    mode: 'dust' | 'snap' | 'shatter' | 'incinerate',
  ) {
    const baseAccent = MATERIAL_SPECS[material].accentHex;
    const colors =
      mode === 'incinerate'
        ? ['#4285F4', '#34A853', '#FBBC04', '#EA4335']
        : [baseAccent, '#9AA0A6', '#DADCE0'];

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed =
        mode === 'incinerate'
          ? 2.0 + Math.random() * 4.4
          : mode === 'shatter'
            ? 2.2 + Math.random() * 4.8
            : 0.9 + Math.random() * 2.5;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (mode === 'incinerate' ? 2.0 : 1.0),
        size: mode === 'shatter' ? 3.5 + Math.random() * 5 : 2.5 + Math.random() * 3.5,
        alpha: 0.9,
        decay: mode === 'dust' ? 0.036 : 0.025,
        color: colors[i % colors.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        shape:
          mode === 'shatter' || material === 'glass'
            ? 'shard'
            : mode === 'incinerate'
              ? 'circle'
              : 'square',
      });
    }
  }

  public destroy() {
    this.detachCanvas();
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
