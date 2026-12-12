import type { TaskFilter, TaskMaterial } from '../types/task.ts';
import type { KineticPhysicsWorld, TaskClusterHandle } from './engine.ts';
import {
  GRID_SIZE,
  MATERIAL_SPECS,
  formatWeightDuration,
  generateCrackPaths,
  type Vector2,
} from './math.ts';

interface MaterialPalette {
  /** Darker, rich, high-focus active (incomplete) task fill */
  fill: string;
  fillHover: string;
  stroke: string;
  /** Lighter, low-focus completed shard fill */
  completedFill: string;
  completedStroke: string;
  accent: string;
  text: string;
  mutedText: string;
  crackDark: string;
  crackLight: string;
  shadow: string;
  plateBg: string;
}

function getMaterialPalette(material: TaskMaterial, isDark: boolean): MaterialPalette {
  switch (material) {
    case 'steel': // Academic · p⁺ Proton
      return isDark
        ? {
            fill: '#172A46',
            fillHover: '#1D3559',
            stroke: 'rgba(138, 180, 248, 0.48)',
            completedFill: '#243040',
            completedStroke: 'rgba(138, 180, 248, 0.2)',
            accent: '#4285F4',
            text: '#FFFFFF',
            mutedText: '#AECBFA',
            crackDark: 'rgba(4, 9, 18, 0.78)',
            crackLight: 'rgba(174, 203, 250, 0.28)',
            shadow: 'rgba(0, 0, 0, 0.48)',
            plateBg: 'rgba(23, 42, 70, 0.94)',
          }
        : {
            fill: '#173A6E',
            fillHover: '#1D4785',
            stroke: 'rgba(16, 42, 82, 0.45)',
            completedFill: '#DCE8FA',
            completedStroke: 'rgba(66, 133, 244, 0.26)',
            accent: '#4285F4',
            text: '#FFFFFF',
            mutedText: '#D2E3FC',
            crackDark: 'rgba(6, 18, 38, 0.68)',
            crackLight: 'rgba(210, 227, 252, 0.34)',
            shadow: 'rgba(23, 58, 110, 0.24)',
            plateBg: 'rgba(23, 58, 110, 0.95)',
          };

    case 'terracotta': // Competitions · Δ⁺⁺ Delta
      return isDark
        ? {
            fill: '#5E1A17',
            fillHover: '#70201C',
            stroke: 'rgba(242, 139, 130, 0.48)',
            completedFill: '#3B2827',
            completedStroke: 'rgba(242, 139, 130, 0.2)',
            accent: '#EA4335',
            text: '#FFFFFF',
            mutedText: '#FAD2CF',
            crackDark: 'rgba(28, 6, 5, 0.75)',
            crackLight: 'rgba(250, 210, 207, 0.28)',
            shadow: 'rgba(0, 0, 0, 0.46)',
            plateBg: 'rgba(94, 26, 23, 0.94)',
          }
        : {
            fill: '#A51D17',
            fillHover: '#BD241D',
            stroke: 'rgba(95, 16, 12, 0.42)',
            completedFill: '#FADEDB',
            completedStroke: 'rgba(234, 67, 53, 0.24)',
            accent: '#EA4335',
            text: '#FFFFFF',
            mutedText: '#FAD2CF',
            crackDark: 'rgba(54, 8, 6, 0.66)',
            crackLight: 'rgba(252, 232, 230, 0.36)',
            shadow: 'rgba(165, 29, 23, 0.22)',
            plateBg: 'rgba(165, 29, 23, 0.95)',
          };

    case 'wood': // Personal · n⁰ Neutron
      return isDark
        ? {
            fill: '#5A3E0A',
            fillHover: '#6D4C0E',
            stroke: 'rgba(253, 214, 99, 0.46)',
            completedFill: '#383022',
            completedStroke: 'rgba(251, 188, 4, 0.2)',
            accent: '#FBBC04',
            text: '#FFFFFF',
            mutedText: '#FEEFC3',
            crackDark: 'rgba(26, 16, 2, 0.74)',
            crackLight: 'rgba(254, 239, 195, 0.3)',
            shadow: 'rgba(0, 0, 0, 0.44)',
            plateBg: 'rgba(90, 62, 10, 0.94)',
          }
        : {
            fill: '#9C5C00',
            fillHover: '#B06900',
            stroke: 'rgba(92, 54, 0, 0.42)',
            completedFill: '#FEF2CC',
            completedStroke: 'rgba(249, 171, 0, 0.26)',
            accent: '#F9AB00',
            text: '#FFFFFF',
            mutedText: '#FEEFC3',
            crackDark: 'rgba(56, 32, 0, 0.65)',
            crackLight: 'rgba(254, 247, 224, 0.36)',
            shadow: 'rgba(156, 92, 0, 0.2)',
            plateBg: 'rgba(156, 92, 0, 0.95)',
          };

    case 'ceramic': // Projects · Λ⁰ Lambda
      return isDark
        ? {
            fill: '#134725',
            fillHover: '#19572E',
            stroke: 'rgba(129, 201, 149, 0.46)',
            completedFill: '#233329',
            completedStroke: 'rgba(129, 201, 149, 0.2)',
            accent: '#34A853',
            text: '#FFFFFF',
            mutedText: '#CEEAD6',
            crackDark: 'rgba(5, 22, 10, 0.75)',
            crackLight: 'rgba(206, 234, 214, 0.28)',
            shadow: 'rgba(0, 0, 0, 0.45)',
            plateBg: 'rgba(19, 71, 37, 0.94)',
          }
        : {
            fill: '#13602D',
            fillHover: '#177035',
            stroke: 'rgba(10, 56, 26, 0.42)',
            completedFill: '#DDF2E3',
            completedStroke: 'rgba(52, 168, 83, 0.25)',
            accent: '#34A853',
            text: '#FFFFFF',
            mutedText: '#CEEAD6',
            crackDark: 'rgba(6, 36, 16, 0.65)',
            crackLight: 'rgba(230, 244, 234, 0.36)',
            shadow: 'rgba(19, 96, 45, 0.22)',
            plateBg: 'rgba(19, 96, 45, 0.95)',
          };

    case 'glass': // Admin · Σ⁺ Sigma
      return isDark
        ? {
            fill: '#163D6E',
            fillHover: '#1C4B87',
            stroke: 'rgba(138, 180, 248, 0.5)',
            completedFill: '#222F42',
            completedStroke: 'rgba(138, 180, 248, 0.2)',
            accent: '#4285F4',
            text: '#FFFFFF',
            mutedText: '#D2E3FC',
            crackDark: 'rgba(6, 20, 44, 0.72)',
            crackLight: 'rgba(232, 240, 254, 0.36)',
            shadow: 'rgba(0, 0, 0, 0.44)',
            plateBg: 'rgba(22, 61, 110, 0.94)',
          }
        : {
            fill: '#195BB5',
            fillHover: '#1D67CC',
            stroke: 'rgba(16, 56, 115, 0.42)',
            completedFill: '#E1ECFE',
            completedStroke: 'rgba(66, 133, 244, 0.24)',
            accent: '#4285F4',
            text: '#FFFFFF',
            mutedText: '#D2E3FC',
            crackDark: 'rgba(8, 32, 74, 0.62)',
            crackLight: 'rgba(232, 240, 254, 0.42)',
            shadow: 'rgba(25, 91, 181, 0.22)',
            plateBg: 'rgba(25, 91, 181, 0.95)',
          };

    case 'stone': // Research · Ω⁻ Omega
      return isDark
        ? {
            fill: '#232529',
            fillHover: '#2C2F34',
            stroke: 'rgba(232, 234, 237, 0.34)',
            completedFill: '#2B2D31',
            completedStroke: 'rgba(189, 193, 198, 0.18)',
            accent: '#9AA0A6',
            text: '#FFFFFF',
            mutedText: '#BDC1C6',
            crackDark: 'rgba(0, 0, 0, 0.8)',
            crackLight: 'rgba(255, 255, 255, 0.2)',
            shadow: 'rgba(0, 0, 0, 0.5)',
            plateBg: 'rgba(35, 37, 41, 0.95)',
          }
        : {
            fill: '#26292E',
            fillHover: '#30343B',
            stroke: 'rgba(16, 18, 22, 0.5)',
            completedFill: '#E2E4E8',
            completedStroke: 'rgba(95, 99, 104, 0.22)',
            accent: '#5F6368',
            text: '#FFFFFF',
            mutedText: '#DADCE0',
            crackDark: 'rgba(4, 5, 7, 0.72)',
            crackLight: 'rgba(255, 255, 255, 0.24)',
            shadow: 'rgba(32, 33, 36, 0.24)',
            plateBg: 'rgba(38, 41, 46, 0.95)',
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

function drawRealisticCracks(
  ctx: CanvasRenderingContext2D,
  seed: number,
  damageLevel: number,
  width: number,
  height: number,
  palette: MaterialPalette,
  subtle = false,
) {
  const cracks = generateCrackPaths(seed, damageLevel, width, height);
  if (cracks.length === 0) return;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';

  if (!subtle) {
    for (const seg of cracks) {
      ctx.strokeStyle = palette.crackLight;
      ctx.lineWidth = Math.max(0.5, seg.width * 0.85);
      ctx.beginPath();
      ctx.moveTo(seg.x1 + 0.7, seg.y1 + 0.7);
      ctx.lineTo(seg.x2 + 0.7, seg.y2 + 0.7);
      ctx.stroke();
    }
  }

  for (const seg of cracks) {
    ctx.strokeStyle = subtle ? palette.completedStroke : palette.crackDark;
    ctx.lineWidth = subtle ? Math.max(0.45, seg.width * 0.65) : seg.width;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }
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
      ctx.globalAlpha = isHoveredGroup ? 0.78 : 0.48;

      tracePolygonPath(ctx, body.vertices);
      ctx.fillStyle = palette.completedFill;
      ctx.fill();

      // Delicate low-contrast fissure lines inside completed fragments
      ctx.save();
      tracePolygonPath(ctx, body.vertices);
      ctx.clip();
      ctx.translate(body.position.x, body.position.y);
      ctx.rotate(body.angle);
      drawRealisticCracks(ctx, meta.seed, 0.25, meta.width, meta.height, palette, true);
      ctx.restore();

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

        if (meta.damageLevel >= 0.08) {
          ctx.save();
          tracePolygonPath(ctx, body.vertices);
          ctx.clip();
          ctx.translate(body.position.x, body.position.y);
          ctx.rotate(body.angle);
          drawRealisticCracks(ctx, meta.seed, meta.damageLevel, meta.width, meta.height, palette);
          ctx.restore();
        }

        tracePolygonPath(ctx, body.vertices);
        if (isSelectedCluster) {
          ctx.strokeStyle = '#8AB4F8';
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

        if (meta.damageLevel >= 0.08) {
          ctx.save();
          drawRoundedRect(ctx, -hw, -hh, meta.width, meta.height, meta.cornerRadius);
          ctx.clip();
          drawRealisticCracks(ctx, meta.seed, meta.damageLevel, meta.width, meta.height, palette);
          ctx.restore();
        }

        drawRoundedRect(ctx, -hw, -hh, meta.width, meta.height, meta.cornerRadius);
        if (isSelectedCluster) {
          ctx.strokeStyle = '#8AB4F8';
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
