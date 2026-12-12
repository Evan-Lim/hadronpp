import type { TaskFilter, TaskMaterial } from '../types/task.ts';
import type { KineticPhysicsWorld, TaskClusterHandle } from './engine.ts';
import {
  GRID_SIZE,
  MATERIAL_SPECS,
  formatWeightDuration,
  type Vector2,
} from './math.ts';

interface MaterialPalette {
  /** Clean light tonal fill for active (incomplete) task boxes */
  fill: string;
  fillHover: string;
  stroke: string;
  /** Softer, lower-focus fill for completed shards */
  completedFill: string;
  completedStroke: string;
  accent: string;
  text: string;
  mutedText: string;
  shadow: string;
  plateBg: string;
}

function getMaterialPalette(material: TaskMaterial, isDark: boolean): MaterialPalette {
  switch (material) {
    case 'steel': // Academic · p⁺ Proton (Soft Blue)
      return isDark
        ? {
            fill: '#C7DDFC',
            fillHover: '#D6E7FE',
            stroke: 'rgba(66, 133, 244, 0.55)',
            completedFill: '#9BBBF0',
            completedStroke: 'rgba(138, 180, 248, 0.35)',
            accent: '#4285F4',
            text: '#0F294A',
            mutedText: '#2A4B76',
            shadow: 'rgba(0, 0, 0, 0.42)',
            plateBg: 'rgba(199, 221, 252, 0.96)',
          }
        : {
            fill: '#DBEAFE',
            fillHover: '#CEE2FD',
            stroke: '#93B8F8',
            completedFill: '#EFF6FF',
            completedStroke: 'rgba(147, 184, 248, 0.5)',
            accent: '#4285F4',
            text: '#0F294A',
            mutedText: '#2D4F7C',
            shadow: 'rgba(26, 115, 232, 0.12)',
            plateBg: 'rgba(219, 234, 254, 0.96)',
          };

    case 'terracotta': // Competitions · Δ⁺⁺ Delta (Soft Rose)
      return isDark
        ? {
            fill: '#FAD2CF',
            fillHover: '#FCE0DE',
            stroke: 'rgba(234, 67, 53, 0.5)',
            completedFill: '#E3ABA7',
            completedStroke: 'rgba(242, 139, 130, 0.35)',
            accent: '#EA4335',
            text: '#5C1414',
            mutedText: '#872927',
            shadow: 'rgba(0, 0, 0, 0.42)',
            plateBg: 'rgba(250, 210, 207, 0.96)',
          }
        : {
            fill: '#FEE2E2',
            fillHover: '#FDD5D5',
            stroke: '#F5A3A0',
            completedFill: '#FEF2F2',
            completedStroke: 'rgba(245, 163, 160, 0.5)',
            accent: '#EA4335',
            text: '#5C1414',
            mutedText: '#8C2D2B',
            shadow: 'rgba(217, 48, 37, 0.11)',
            plateBg: 'rgba(254, 226, 226, 0.96)',
          };

    case 'wood': // Personal · n⁰ Neutron (Soft Butter Amber)
      return isDark
        ? {
            fill: '#FCE9B0',
            fillHover: '#FDF0C6',
            stroke: 'rgba(249, 171, 0, 0.55)',
            completedFill: '#DFC989',
            completedStroke: 'rgba(251, 188, 4, 0.35)',
            accent: '#FBBC04',
            text: '#4D2F04',
            mutedText: '#754C10',
            shadow: 'rgba(0, 0, 0, 0.42)',
            plateBg: 'rgba(252, 233, 176, 0.96)',
          }
        : {
            fill: '#FEF3C7',
            fillHover: '#FDE9A6',
            stroke: '#F0C664',
            completedFill: '#FFFBEB',
            completedStroke: 'rgba(240, 198, 100, 0.52)',
            accent: '#F9AB00',
            text: '#4D2F04',
            mutedText: '#7A5112',
            shadow: 'rgba(227, 116, 0, 0.11)',
            plateBg: 'rgba(254, 243, 199, 0.96)',
          };

    case 'ceramic': // Projects · Λ⁰ Lambda (Soft Mint Green)
      return isDark
        ? {
            fill: '#C6EED3',
            fillHover: '#D6F4E0',
            stroke: 'rgba(52, 168, 83, 0.52)',
            completedFill: '#9CCBA9',
            completedStroke: 'rgba(129, 201, 149, 0.35)',
            accent: '#34A853',
            text: '#0E3E20',
            mutedText: '#245E39',
            shadow: 'rgba(0, 0, 0, 0.42)',
            plateBg: 'rgba(198, 238, 211, 0.96)',
          }
        : {
            fill: '#DCFCE7',
            fillHover: '#CBF7DA',
            stroke: '#86D6A2',
            completedFill: '#F0FDF4',
            completedStroke: 'rgba(134, 214, 162, 0.5)',
            accent: '#34A853',
            text: '#0E3E20',
            mutedText: '#26633D',
            shadow: 'rgba(19, 115, 51, 0.11)',
            plateBg: 'rgba(220, 252, 231, 0.96)',
          };

    case 'glass': // Admin · Σ⁺ Sigma (Soft Periwinkle Indigo)
      return isDark
        ? {
            fill: '#D3DCFD',
            fillHover: '#E0E7FE',
            stroke: 'rgba(129, 140, 248, 0.55)',
            completedFill: '#A7B4E6',
            completedStroke: 'rgba(165, 180, 252, 0.35)',
            accent: '#4285F4',
            text: '#1E1B5E',
            mutedText: '#3A3E8A',
            shadow: 'rgba(0, 0, 0, 0.42)',
            plateBg: 'rgba(211, 220, 253, 0.96)',
          }
        : {
            fill: '#E0E7FF',
            fillHover: '#D2DCFE',
            stroke: '#A5B4FC',
            completedFill: '#EEF2FF',
            completedStroke: 'rgba(165, 180, 252, 0.5)',
            accent: '#4285F4',
            text: '#1E1B5E',
            mutedText: '#3B3F8C',
            shadow: 'rgba(63, 81, 181, 0.11)',
            plateBg: 'rgba(224, 231, 255, 0.96)',
          };

    case 'stone': // Research · Ω⁻ Omega (Soft Cool Slate)
      return isDark
        ? {
            fill: '#D8DCE2',
            fillHover: '#E3E6EB',
            stroke: 'rgba(154, 160, 166, 0.55)',
            completedFill: '#ADB3BC',
            completedStroke: 'rgba(189, 193, 198, 0.32)',
            accent: '#9AA0A6',
            text: '#1F242B',
            mutedText: '#49525E',
            shadow: 'rgba(0, 0, 0, 0.42)',
            plateBg: 'rgba(216, 220, 226, 0.96)',
          }
        : {
            fill: '#E5E7EB',
            fillHover: '#D9DDE3',
            stroke: '#B5BDC8',
            completedFill: '#F3F4F6',
            completedStroke: 'rgba(181, 189, 200, 0.52)',
            accent: '#5F6368',
            text: '#1F242B',
            mutedText: '#4B5563',
            shadow: 'rgba(32, 33, 36, 0.1)',
            plateBg: 'rgba(229, 231, 235, 0.96)',
          };
  }
}

function matchesFilter(cluster: TaskClusterHandle, filter: TaskFilter): boolean {
  if (filter === 'all') return true;
  return cluster.material === filter;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function tracePolygonPath(ctx: CanvasRenderingContext2D, vertices: Vector2[]) {
  if (vertices.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(vertices[0].x, vertices[0].y);
  for (let i = 1; i < vertices.length; i++) {
    ctx.lineTo(vertices[i].x, vertices[i].y);
  }
  ctx.closePath();
}


function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 20) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 2 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trim()}…`;
}

export function renderPhysicsScene(
  ctx: CanvasRenderingContext2D,
  world: KineticPhysicsWorld,
  isDark: boolean,
) {
  const { width, height } = world;

  // 1. Clean neutral architectural surface
  ctx.fillStyle = isDark ? '#131416' : '#F8F9FA';
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle orthogonal grid matching GRID_SIZE (28px)
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.032)' : 'rgba(60, 64, 67, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = GRID_SIZE; x < width; x += GRID_SIZE) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = GRID_SIZE; y < height; y += GRID_SIZE) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // 3. Crisp resting floor datum line
  const floorLineY = world.getFloorTopY();
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(60, 64, 67, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16, floorLineY + 0.5);
  ctx.lineTo(width - 16, floorLineY + 0.5);
  ctx.stroke();

  const hoveredMeta = world.hoveredBodyId !== null ? world.bodyMeta.get(world.hoveredBodyId) : null;
  const hoveredTaskId = hoveredMeta?.kind === 'task-block' ? hoveredMeta.taskId : null;
  const hoveredShardGroupId =
    hoveredMeta?.kind === 'completed-shard' ? (hoveredMeta.shardGroupId ?? null) : null;

  // 4. Render completed shards LIGHTER and LESS FOCUSED so active tasks stand out sharply
  for (const group of world.completedShards.values()) {
    const palette = getMaterialPalette(group.material, isDark);
    const isHoveredGroup = hoveredShardGroupId === group.groupId;

    for (const body of group.bodies) {
      const meta = world.bodyMeta.get(body.id);
      if (!meta) continue;

      ctx.save();
      ctx.globalAlpha = isHoveredGroup ? 0.8 : isDark ? 0.38 : 0.6;

      tracePolygonPath(ctx, body.vertices);
      ctx.fillStyle = palette.completedFill;
      ctx.fill();

      tracePolygonPath(ctx, body.vertices);
      ctx.strokeStyle = isHoveredGroup ? '#1A73E8' : palette.completedStroke;
      ctx.lineWidth = isHoveredGroup ? 1.3 : 0.9;
      ctx.stroke();
      ctx.restore();
    }

    if (isHoveredGroup && group.bodies.length > 0) {
      let cx = 0;
      let minY = Infinity;
      for (const b of group.bodies) {
        cx += b.position.x;
        minY = Math.min(minY, b.bounds.min.y);
      }
      cx /= group.bodies.length;

      ctx.save();
      ctx.font = '500 11px Inter, -apple-system, sans-serif';
      const caption = `${group.title} · right-click to clear`;
      const textW = ctx.measureText(caption).width;
      const pillW = Math.min(250, textW + 16);
      const pillH = 22;
      const py = Math.max(58, minY - 18);

      drawRoundedRect(ctx, cx - pillW / 2, py - pillH / 2, pillW, pillH, 4);
      ctx.fillStyle = isDark ? 'rgba(30, 31, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.strokeStyle = isDark ? '#3C4043' : '#DADCE0';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isDark ? '#E8EAED' : '#3C4043';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateText(ctx, caption, pillW - 12), cx, py);
      ctx.restore();
    }
  }

  // 5. Render active (uncompleted) tasks DARKER, DEEPER, and MORE FOCUSED
  for (const cluster of world.clusters.values()) {
    const isMatched = matchesFilter(cluster, world.activeFilter);
    const isHoveredCluster = hoveredTaskId === cluster.taskId;
    const isSelectedCluster = world.selectedTaskId === cluster.taskId;
    const palette = getMaterialPalette(cluster.material, isDark);

    const intactBodies = cluster.bodies.filter((b) => !world.bodyMeta.get(b.id)?.isDetached);
    const showSubtaskLabels = cluster.shattered || (isHoveredCluster && intactBodies.length > 1);

    // Pass A: Draw high-focus solid shapes (zero top striped bar!)
    for (const body of cluster.bodies) {
      const meta = world.bodyMeta.get(body.id);
      if (!meta || meta.isDetached) continue;

      const alpha = isMatched ? 1 : 0.18;
      const isHoveredBody = world.hoveredBodyId === body.id;

      ctx.save();
      ctx.globalAlpha = alpha;

      ctx.shadowColor = palette.shadow;
      ctx.shadowBlur = isHoveredCluster || isSelectedCluster ? 16 : 9;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = isHoveredCluster || isSelectedCluster ? 5 : 3;

      if (meta.isPolygon) {
        tracePolygonPath(ctx, body.vertices);
        ctx.fillStyle = isHoveredBody ? palette.fillHover : palette.fill;
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        tracePolygonPath(ctx, body.vertices);
        if (isSelectedCluster) {
          ctx.strokeStyle = isDark ? '#8AB4F8' : '#1A73E8';
          ctx.lineWidth = 2;
        } else {
          ctx.strokeStyle = palette.stroke;
          ctx.lineWidth = 1.1;
        }
        ctx.stroke();
      } else {
        const hw = meta.width / 2;
        const hh = meta.height / 2;
        ctx.translate(body.position.x, body.position.y);
        ctx.rotate(body.angle);

        drawRoundedRect(ctx, -hw, -hh, meta.width, meta.height, meta.cornerRadius);
        ctx.fillStyle = isHoveredBody ? palette.fillHover : palette.fill;
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        drawRoundedRect(ctx, -hw, -hh, meta.width, meta.height, meta.cornerRadius);
        if (isSelectedCluster) {
          ctx.strokeStyle = isDark ? '#8AB4F8' : '#1A73E8';
          ctx.lineWidth = 2;
        } else {
          ctx.strokeStyle = palette.stroke;
          ctx.lineWidth = 1.1;
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    // Pass B: Draw ALL text strictly UPRIGHT in world space
    for (const body of cluster.bodies) {
      const meta = world.bodyMeta.get(body.id);
      if (!meta || meta.isDetached) continue;

      const alpha = isMatched ? 1 : 0.18;
      const boxSpan = Math.max(52, body.bounds.max.x - body.bounds.min.x - 14);
      const spec = MATERIAL_SPECS[meta.material];

      if (intactBodies.length === 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(body.position.x, body.position.y);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = palette.text;
        ctx.font = '600 13px Inter, -apple-system, sans-serif';
        const label = truncateText(ctx, meta.title, boxSpan);
        ctx.fillText(label, 0, -7);

        ctx.fillStyle = palette.mutedText;
        ctx.font = '500 11px Inter, -apple-system, sans-serif';
        const durationLabel = formatWeightDuration(meta.effortMinutes);
        const quarkTag = meta.quarkSymbol ? `[${meta.quarkSymbol}] ` : '';
        const subline = meta.subtaskLabel
          ? truncateText(ctx, `${durationLabel} · ${quarkTag}${meta.subtaskLabel}`, boxSpan)
          : `${durationLabel} · ${spec.label} (${spec.baryonSymbol})`;
        ctx.fillText(subline, 0, 10);
        ctx.restore();
      } else if (showSubtaskLabels && meta.subtaskLabel) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(body.position.x, body.position.y);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = palette.text;
        ctx.font = '500 11px Inter, -apple-system, sans-serif';
        const quarkPrefix = meta.quarkSymbol ? `${meta.quarkSymbol} · ` : '';
        const subText = truncateText(ctx, `${quarkPrefix}${meta.subtaskLabel}`, boxSpan);
        ctx.fillText(subText, 0, 0);
        ctx.restore();
      }
    }

    // Cohesive upright main title centered across multi-piece irregular subtask clusters
    if (intactBodies.length > 1 && !showSubtaskLabels) {
      let cx = 0;
      let cy = 0;
      let minX = Infinity;
      let maxX = -Infinity;

      for (const b of intactBodies) {
        cx += b.position.x;
        cy += b.position.y;
        minX = Math.min(minX, b.bounds.min.x);
        maxX = Math.max(maxX, b.bounds.max.x);
      }

      cx /= intactBodies.length;
      cy /= intactBodies.length;
      const spanWidth = Math.max(108, Math.min(maxX - minX - 18, 260));
      const spec = MATERIAL_SPECS[cluster.material];

      ctx.save();
      ctx.globalAlpha = isMatched ? 1 : 0.18;
      ctx.translate(cx, cy);

      ctx.font = '600 13px Inter, -apple-system, sans-serif';
      const titleText = truncateText(ctx, cluster.title, spanWidth);
      const titleWidth = ctx.measureText(titleText).width;
      const subline = `${formatWeightDuration(cluster.effortMinutes)} · ${spec.label} (${spec.baryonSymbol}) · ${intactBodies.length}q`;
      ctx.font = '500 10.5px Inter, -apple-system, sans-serif';
      const subWidth = ctx.measureText(subline).width;

      const plateW = Math.min(spanWidth + 14, Math.max(titleWidth, subWidth) + 18);
      const plateH = 36;

      drawRoundedRect(ctx, -plateW / 2, -plateH / 2, plateW, plateH, 5);
      ctx.fillStyle = palette.plateBg;
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = palette.text;
      ctx.font = '600 13px Inter, -apple-system, sans-serif';
      ctx.fillText(titleText, 0, -7);

      ctx.fillStyle = palette.mutedText;
      ctx.font = '500 10.5px Inter, -apple-system, sans-serif';
      ctx.fillText(subline, 0, 9);

      ctx.restore();
    }
  }

  // 6. Shockwave rings
  for (const s of world.shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.alpha);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Particles
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.65, p.size * 0.55);
      ctx.lineTo(-p.size * 0.55, p.size * 0.35);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    }

    ctx.restore();
  }
}
