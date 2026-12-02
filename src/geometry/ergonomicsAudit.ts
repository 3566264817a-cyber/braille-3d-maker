import { validateMarburgSpacing } from '../braille/brailleEncoder';
import {
  AutoReflowResult,
  ErgonomicIssue,
  ErgonomicsAuditResult,
  MARBURG_MEDIUM,
  TactileModelConfig,
} from '../types';
import { buildTactilePlan, PlacedBrailleDot, PlannedBox, PlannedRidge, PlannedSphere, TactileLayoutPlan } from './layoutPlan';
import { Point2D } from './meshPrimitives';

function distPointToSegment2D(px: number, py: number, a: Point2D, b: Point2D): { dist: number; cx: number; cy: number } {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = px - a.x;
  const wy = py - a.y;
  const lenSq = vx * vx + vy * vy;
  let t = lenSq > 1e-12 ? (wx * vx + wy * vy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + t * vx;
  const cy = a.y + t * vy;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy };
}

function distSegmentToSegment2D(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
): { dist: number; midX: number; midY: number } {
  // Check endpoint-to-segment distances & crossing
  if (segmentsIntersect2D(a1, a2, b1, b2)) {
    return {
      dist: 0,
      midX: (a1.x + a2.x + b1.x + b2.x) * 0.25,
      midY: (a1.y + a2.y + b1.y + b2.y) * 0.25,
    };
  }
  const c1 = distPointToSegment2D(a1.x, a1.y, b1, b2);
  const c2 = distPointToSegment2D(a2.x, a2.y, b1, b2);
  const c3 = distPointToSegment2D(b1.x, b1.y, a1, a2);
  const c4 = distPointToSegment2D(b2.x, b2.y, a1, a2);

  let best = { dist: c1.dist, midX: (a1.x + c1.cx) * 0.5, midY: (a1.y + c1.cy) * 0.5 };
  if (c2.dist < best.dist) best = { dist: c2.dist, midX: (a2.x + c2.cx) * 0.5, midY: (a2.y + c2.cy) * 0.5 };
  if (c3.dist < best.dist) best = { dist: c3.dist, midX: (b1.x + c3.cx) * 0.5, midY: (b1.y + c3.cy) * 0.5 };
  if (c4.dist < best.dist) best = { dist: c4.dist, midX: (b2.x + c4.cx) * 0.5, midY: (b2.y + c4.cy) * 0.5 };
  return best;
}

function segmentsIntersect2D(p1: Point2D, p2: Point2D, q1: Point2D, q2: Point2D): boolean {
  const ccw = (a: Point2D, b: Point2D, c: Point2D) => (c.y - a.y) * (b.x - a.x) - (b.y - a.y) * (c.x - a.x);
  const d1 = ccw(q1, q2, p1);
  const d2 = ccw(q1, q2, p2);
  const d3 = ccw(p1, p2, q1);
  const d4 = ccw(p1, p2, q2);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function distPointToBox2D(px: number, py: number, box: PlannedBox): { dist: number; cx: number; cy: number } {
  const minX = box.cx - box.width * 0.5;
  const maxX = box.cx + box.width * 0.5;
  const minY = box.cy - box.depth * 0.5;
  const maxY = box.cy + box.depth * 0.5;
  const cx = Math.max(minX, Math.min(maxX, px));
  const cy = Math.max(minY, Math.min(maxY, py));
  return { dist: Math.hypot(px - cx, py - cy), cx, cy };
}

function distBoxToBox2D(a: PlannedBox, b: PlannedBox): { dist: number; midX: number; midY: number } {
  const dx = Math.max(0, Math.abs(a.cx - b.cx) - (a.width + b.width) * 0.5);
  const dy = Math.max(0, Math.abs(a.cy - b.cy) - (a.depth + b.depth) * 0.5);
  return {
    dist: Math.hypot(dx, dy),
    midX: (a.cx + b.cx) * 0.5,
    midY: (a.cy + b.cy) * 0.5,
  };
}

function distPointToRidge(px: number, py: number, ridge: PlannedRidge): { dist: number; cx: number; cy: number } {
  let bestDist = Infinity;
  let bestX = px;
  let bestY = py;
  const pts = ridge.points;
  for (let i = 0; i < pts.length - 1; i++) {
    const res = distPointToSegment2D(px, py, pts[i], pts[i + 1]);
    if (res.dist < bestDist) {
      bestDist = res.dist;
      bestX = res.cx;
      bestY = res.cy;
    }
  }
  if (pts.length === 1) {
    bestDist = Math.hypot(px - pts[0].x, py - pts[0].y);
    bestX = pts[0].x;
    bestY = pts[0].y;
  }
  return { dist: Math.max(0, bestDist - ridge.widthMm * 0.5), cx: bestX, cy: bestY };
}

function segmentAngleSin(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): number {
  const ax = a2.x - a1.x;
  const ay = a2.y - a1.y;
  const al = Math.hypot(ax, ay) || 1;
  const bx = b2.x - b1.x;
  const by = b2.y - b1.y;
  const bl = Math.hypot(bx, by) || 1;
  return Math.abs((ax * by - ay * bx) / (al * bl));
}

function auditBrailleClearances(
  plan: TactileLayoutPlan,
  issues: ErgonomicIssue[],
  minClearanceRef: { value: number },
): boolean {
  const minReq = MARBURG_MEDIUM.minGrooveClearanceMm;
  const dotR = MARBURG_MEDIUM.dotRadiusMm;
  const baseZ = plan.baseThicknessMm;

  let marburgCompliant = validateMarburgSpacing(plan.brailleTitle).compliant;
  for (const lbl of plan.brailleLabels) {
    if (!validateMarburgSpacing(lbl).compliant) {
      marburgCompliant = false;
    }
  }
  if (!marburgCompliant) {
    issues.push({
      id: 'marburg-spacing-violation',
      severity: 'critical',
      kind: 'marburg_violation',
      elementA: 'Braille Matrix',
      elementB: 'Marburg Standard',
      clearanceMm: 0,
      requiredMm: MARBURG_MEDIUM.dotSpacingMm,
      position: { x: plan.paddingMm + 10, y: plan.plateDepthMm - plan.paddingMm, z: baseZ + 0.6 },
      radiusMm: 5.0,
      messageZh: '盲文点阵间距未满足国际 Marburg Medium (2.5 / 6.0 / 10.0 mm) 规范',
      messageEn: 'Braille dot spacing violates international Marburg Medium (2.5 / 6.0 / 10.0 mm) standard.',
    });
  }

  // 1. Braille dots vs plate borders & orientation chamfer
  let borderWarned = false;
  for (const dot of plan.brailleDots) {
    const leftGap = dot.plateX - dotR;
    const rightGap = plan.plateWidthMm - (dot.plateX + dotR);
    const botGap = dot.plateY - dotR;
    const topGap = plan.plateDepthMm - (dot.plateY + dotR);
    const minEdge = Math.min(leftGap, rightGap, botGap, topGap);
    if (minEdge < 1.8 && !borderWarned) {
      borderWarned = true;
      minClearanceRef.value = Math.min(minClearanceRef.value, minEdge);
      issues.push({
        id: `braille-border-${dot.blockId}`,
        severity: 'critical',
        kind: 'border_clearance',
        elementA: `Braille (${dot.blockId})`,
        elementB: 'Plate Border',
        clearanceMm: Number(minEdge.toFixed(2)),
        requiredMm: 2.0,
        position: { x: dot.plateX, y: dot.plateY, z: baseZ + 0.6 },
        radiusMm: 4.5,
        messageZh: `盲文点超出或过近底板边缘（剩余 ${minEdge.toFixed(1)} mm，建议加大板面尺寸）`,
        messageEn: `Braille dot too close to or outside plate border (${minEdge.toFixed(1)} mm margin).`,
      });
    }
  }

  // 1b. Braille header band vs plotBox top clearance
  const titleDots = plan.brailleDots.filter((d) => d.blockId === 'title');
  if (titleDots.length > 0) {
    const lowestHeaderEdge = Math.min(...titleDots.map((d) => d.plateY - dotR));
    const zoneGap = lowestHeaderEdge - plan.plotBox.maxY;
    if (zoneGap < minReq) {
      minClearanceRef.value = Math.min(minClearanceRef.value, zoneGap);
      issues.push({
        id: 'braille-header-band-clearance',
        severity: 'critical',
        kind: 'braille_clearance',
        elementA: 'Braille Header Zone',
        elementB: 'Plot Region',
        clearanceMm: Number(zoneGap.toFixed(2)),
        requiredMm: minReq,
        position: { x: plan.plateWidthMm * 0.5, y: (lowestHeaderEdge + plan.plotBox.maxY) * 0.5, z: baseZ + 0.6 },
        radiusMm: 5.5,
        messageZh: `顶部盲文区与主绘图区隔离带仅 ${zoneGap.toFixed(2)} mm (< 2.5 mm)，易干扰摸读`,
        messageEn: `Header Braille zone clearance to plot region is only ${zoneGap.toFixed(2)} mm (< 2.5 mm).`,
      });
    }
  }

  // 2. Different Braille blocks against each other (e.g. bar labels under neighboring bars)
  const byBlock = new Map<string, PlacedBrailleDot[]>();
  for (const d of plan.brailleDots) {
    const arr = byBlock.get(d.blockId) ?? [];
    arr.push(d);
    byBlock.set(d.blockId, arr);
  }
  const blockIds = Array.from(byBlock.keys());
  for (let i = 0; i < blockIds.length; i++) {
    for (let j = i + 1; j < blockIds.length; j++) {
      const dotsA = byBlock.get(blockIds[i])!;
      const dotsB = byBlock.get(blockIds[j])!;
      let bestGap = Infinity;
      let bestMid = { x: 0, y: 0 };
      for (const a of dotsA) {
        for (const b of dotsB) {
          const gap = Math.hypot(a.plateX - b.plateX, a.plateY - b.plateY) - dotR * 2;
          if (gap < bestGap) {
            bestGap = gap;
            bestMid = { x: (a.plateX + b.plateX) * 0.5, y: (a.plateY + b.plateY) * 0.5 };
          }
        }
      }
      if (bestGap < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, bestGap);
        issues.push({
          id: `braille-blocks-${blockIds[i]}-${blockIds[j]}`,
          severity: 'critical',
          kind: 'braille_clearance',
          elementA: blockIds[i],
          elementB: blockIds[j],
          clearanceMm: Number(bestGap.toFixed(2)),
          requiredMm: minReq,
          position: { x: bestMid.x, y: bestMid.y, z: baseZ + 0.6 },
          radiusMm: 4.5,
          messageZh: `两组盲文标签（${blockIds[i]} 与 ${blockIds[j]}）间距仅 ${bestGap.toFixed(2)} mm (< 2.5 mm)，指尖易混淆`,
          messageEn: `Braille blocks ${blockIds[i]} and ${blockIds[j]} have only ${bestGap.toFixed(2)} mm clearance (< 2.5 mm).`,
        });
      }
    }
  }

  // 3. Every Braille block vs non-Braille tactile features (ridges, boxes, spheres)
  for (const [blockId, bDots] of byBlock.entries()) {
    // Check against ridges
    for (const ridge of plan.ridges) {
      let bestGap = Infinity;
      let bestPos = { x: 0, y: 0 };
      for (const dot of bDots) {
        const res = distPointToRidge(dot.plateX, dot.plateY, ridge);
        const gap = res.dist - dotR;
        if (gap < bestGap) {
          bestGap = gap;
          bestPos = { x: (dot.plateX + res.cx) * 0.5, y: (dot.plateY + res.cy) * 0.5 };
        }
      }
      if (bestGap < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, bestGap);
        issues.push({
          id: `braille-ridge-${blockId}-${ridge.id}`,
          severity: 'critical',
          kind: 'braille_clearance',
          elementA: `Braille (${blockId})`,
          elementB: ridge.label,
          clearanceMm: Number(bestGap.toFixed(2)),
          requiredMm: minReq,
          position: { x: bestPos.x, y: bestPos.y, z: baseZ + 1.0 },
          radiusMm: 5.0,
          messageZh: `盲文区域与「${ridge.label}」间距仅 ${bestGap.toFixed(2)} mm (< 2.5 mm)，8mm 指尖难以分辨`,
          messageEn: `Braille (${blockId}) too close to "${ridge.label}": ${bestGap.toFixed(2)} mm (< 2.5 mm).`,
        });
      }
    }

    // Check against boxes (bars / ticks)
    for (const box of plan.boxes) {
      let bestGap = Infinity;
      let bestPos = { x: 0, y: 0 };
      for (const dot of bDots) {
        const res = distPointToBox2D(dot.plateX, dot.plateY, box);
        const gap = res.dist - dotR;
        if (gap < bestGap) {
          bestGap = gap;
          bestPos = { x: (dot.plateX + res.cx) * 0.5, y: (dot.plateY + res.cy) * 0.5 };
        }
      }
      if (bestGap < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, bestGap);
        issues.push({
          id: `braille-box-${blockId}-${box.id}`,
          severity: 'critical',
          kind: 'braille_clearance',
          elementA: `Braille (${blockId})`,
          elementB: box.label,
          clearanceMm: Number(bestGap.toFixed(2)),
          requiredMm: minReq,
          position: { x: bestPos.x, y: bestPos.y, z: baseZ + 1.0 },
          radiusMm: 5.0,
          messageZh: `盲文区域与「${box.label}」间距仅 ${bestGap.toFixed(2)} mm (< 2.5 mm)`,
          messageEn: `Braille (${blockId}) too close to "${box.label}": ${bestGap.toFixed(2)} mm (< 2.5 mm).`,
        });
      }
    }

    // Check against spheres (atoms / markers)
    for (const sp of plan.spheres) {
      let bestGap = Infinity;
      let bestPos = { x: 0, y: 0 };
      for (const dot of bDots) {
        const gap = Math.hypot(dot.plateX - sp.x, dot.plateY - sp.y) - dotR - sp.radius;
        if (gap < bestGap) {
          bestGap = gap;
          bestPos = { x: (dot.plateX + sp.x) * 0.5, y: (dot.plateY + sp.y) * 0.5 };
        }
      }
      if (bestGap < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, bestGap);
        issues.push({
          id: `braille-sphere-${blockId}-${sp.id}`,
          severity: 'critical',
          kind: 'braille_clearance',
          elementA: `Braille (${blockId})`,
          elementB: sp.label,
          clearanceMm: Number(bestGap.toFixed(2)),
          requiredMm: minReq,
          position: { x: bestPos.x, y: bestPos.y, z: baseZ + 1.2 },
          radiusMm: 5.0,
          messageZh: `盲文区域与「${sp.label}」间距仅 ${bestGap.toFixed(2)} mm (< 2.5 mm)`,
          messageEn: `Braille (${blockId}) too close to "${sp.label}": ${bestGap.toFixed(2)} mm (< 2.5 mm).`,
        });
      }
    }
  }

  return marburgCompliant;
}

function auditCurveGrooves(
  plan: TactileLayoutPlan,
  issues: ErgonomicIssue[],
  minClearanceRef: { value: number },
): void {
  const minReq = MARBURG_MEDIUM.minGrooveClearanceMm;
  const baseZ = plan.baseThicknessMm;
  const dataCurves = plan.ridges.filter((r) => r.layer === 'curve');
  const axes = plan.ridges.filter((r) => r.layer === 'axis');

  for (const curve of dataCurves) {
    const pts = curve.points;
    if (pts.length < 4) continue;

    // Precompute cumulative arc length along the curve
    const arcLen: number[] = [0];
    for (let i = 1; i < pts.length; i++) {
      arcLen.push(arcLen[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    const totalArcLen = arcLen[pts.length - 1];
    const isClosedLoop = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.8;

    // 1. Self-approach / narrow oscillation valley check
    let minSelfGap = Infinity;
    let worstSelfPos = { x: pts[0].x, y: pts[0].y };
    const minArcSeparation = Math.max(8.5, curve.widthMm * 4.0);

    for (let i = 0; i < pts.length - 1; i++) {
      const a1 = pts[i];
      const a2 = pts[i + 1];
      for (let j = i + 2; j < pts.length - 1; j++) {
        const forwardArc = arcLen[j] - arcLen[i + 1];
        const ringArc = isClosedLoop ? Math.min(forwardArc, totalArcLen - (arcLen[j + 1] - arcLen[i])) : forwardArc;
        if (ringArc < minArcSeparation) continue;
        const b1 = pts[j];
        const b2 = pts[j + 1];
        const res = distSegmentToSegment2D(a1, a2, b1, b2);
        const gap = res.dist - curve.widthMm;
        if (gap < minSelfGap) {
          minSelfGap = gap;
          worstSelfPos = { x: res.midX, y: res.midY };
        }
      }
    }

    if (minSelfGap < minReq) {
      minClearanceRef.value = Math.min(minClearanceRef.value, minSelfGap);
      issues.push({
        id: `groove-self-${curve.id}`,
        severity: 'critical',
        kind: 'groove_too_narrow',
        elementA: curve.label,
        elementB: `${curve.label} (adjacent wave/fold)`,
        clearanceMm: Number(minSelfGap.toFixed(2)),
        requiredMm: minReq,
        position: { x: worstSelfPos.x, y: worstSelfPos.y, z: baseZ + curve.heightMm * 0.7 },
        radiusMm: 5.5,
        messageZh: `曲线波峰/折返沟槽过窄（仅 ${minSelfGap.toFixed(2)} mm < 2.5 mm），8mm 指腹触感易粘连`,
        messageEn: `Curve groove too narrow (${minSelfGap.toFixed(2)} mm < 2.5 mm); 8 mm fingertip pad cannot resolve adjacent ridges.`,
      });
    }

    // 2. Parallel grazing against main axis ridges (ignore tiny endpoint arrowheads and transverse crossings)
    for (const axis of axes) {
      if (axis.points.length < 2 || axis.id.includes('arrow')) continue;
      let minParallelGap = Infinity;
      let worstPos = { x: 0, y: 0 };

      for (let i = 0; i < pts.length - 1; i++) {
        const a1 = pts[i];
        const a2 = pts[i + 1];
        for (let j = 0; j < axis.points.length - 1; j++) {
          const b1 = axis.points[j];
          const b2 = axis.points[j + 1];
          const sinAng = segmentAngleSin(a1, a2, b1, b2);
          // Only warn when running nearly parallel (sin < 0.22 => < ~12.7 deg) and not cleanly merged onto axis
          if (sinAng < 0.22) {
            const res = distSegmentToSegment2D(a1, a2, b1, b2);
            const gap = res.dist - (curve.widthMm + axis.widthMm) * 0.5;
            if (gap >= 0.35 && gap < minParallelGap) {
              minParallelGap = gap;
              worstPos = { x: res.midX, y: res.midY };
            }
          }
        }
      }

      if (minParallelGap < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, minParallelGap);
        issues.push({
          id: `groove-axis-${curve.id}-${axis.id}`,
          severity: 'warning',
          kind: 'groove_too_narrow',
          elementA: curve.label,
          elementB: axis.label,
          clearanceMm: Number(minParallelGap.toFixed(2)),
          requiredMm: minReq,
          position: { x: worstPos.x, y: worstPos.y, z: baseZ + 1.5 },
          radiusMm: 4.5,
          messageZh: `函数曲线与「${axis.label}」近平行贴合（间距 ${minParallelGap.toFixed(2)} mm < 2.5 mm），指尖难区分两者`,
          messageEn: `Curve grazes parallel to ${axis.label} (${minParallelGap.toFixed(2)} mm < 2.5 mm).`,
        });
      }
    }
  }
}

function auditBarsAndCrystals(
  plan: TactileLayoutPlan,
  issues: ErgonomicIssue[],
  minClearanceRef: { value: number },
): void {
  const minReq = MARBURG_MEDIUM.minGrooveClearanceMm;
  const baseZ = plan.baseThicknessMm;

  // Bar-to-bar clearance
  const bars = plan.boxes.filter((b) => b.layer === 'bar');
  for (let i = 0; i < bars.length; i++) {
    for (let j = i + 1; j < bars.length; j++) {
      const res = distBoxToBox2D(bars[i], bars[j]);
      if (res.dist < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, res.dist);
        issues.push({
          id: `bar-gap-${i}-${j}`,
          severity: 'critical',
          kind: 'bar_spacing',
          elementA: bars[i].label,
          elementB: bars[j].label,
          clearanceMm: Number(res.dist.toFixed(2)),
          requiredMm: minReq,
          position: { x: res.midX, y: res.midY, z: baseZ + 1.5 },
          radiusMm: 5.0,
          messageZh: `柱状图「${bars[i].label}」与「${bars[j].label}」间距仅 ${res.dist.toFixed(2)} mm (< 2.5 mm)，指尖会误判成同一条`,
          messageEn: `Bar spacing between "${bars[i].label}" and "${bars[j].label}" is ${res.dist.toFixed(2)} mm (< 2.5 mm).`,
        });
      }
    }
  }

  // Crystal non-bonded atom spheres clearance (in 3D surface-to-surface)
  const atoms = plan.spheres.filter((s) => s.layer === 'crystal_atom');
  const isBonded = (a: PlannedSphere, b: PlannedSphere) =>
    plan.cylinders.some(
      (c) =>
        (Math.hypot(c.p1.x - a.x, c.p1.y - a.y, c.p1.z - a.zCenter) < 0.5 &&
          Math.hypot(c.p2.x - b.x, c.p2.y - b.y, c.p2.z - b.zCenter) < 0.5) ||
        (Math.hypot(c.p2.x - a.x, c.p2.y - a.y, c.p2.z - a.zCenter) < 0.5 &&
          Math.hypot(c.p1.x - b.x, c.p1.y - b.y, c.p1.z - b.zCenter) < 0.5),
    );

  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      if (isBonded(atoms[i], atoms[j])) continue;
      const d3 = Math.hypot(
        atoms[i].x - atoms[j].x,
        atoms[i].y - atoms[j].y,
        atoms[i].zCenter - atoms[j].zCenter,
      );
      const gap = d3 - atoms[i].radius - atoms[j].radius;
      if (gap < minReq) {
        minClearanceRef.value = Math.min(minClearanceRef.value, gap);
        issues.push({
          id: `crystal-atom-gap-${i}-${j}`,
          severity: 'critical',
          kind: 'crystal_clearance',
          elementA: atoms[i].label,
          elementB: atoms[j].label,
          clearanceMm: Number(gap.toFixed(2)),
          requiredMm: minReq,
          position: {
            x: (atoms[i].x + atoms[j].x) * 0.5,
            y: (atoms[i].y + atoms[j].y) * 0.5,
            z: (atoms[i].zCenter + atoms[j].zCenter) * 0.5,
          },
          radiusMm: 5.0,
          messageZh: `晶胞/分子原子「${atoms[i].label}」与「${atoms[j].label}」净间隙仅 ${gap.toFixed(2)} mm (< 2.5 mm)`,
          messageEn: `Non-bonded atoms "${atoms[i].label}" and "${atoms[j].label}" have only ${gap.toFixed(2)} mm clearance (< 2.5 mm).`,
        });
      }
    }
  }
}

/**
 * Runs the 8mm fingertip tactile groove resolution audit on a model config or precomputed plan.
 */
export function auditTactileErgonomics(
  config: TactileModelConfig,
  precomputedPlan?: TactileLayoutPlan,
): ErgonomicsAuditResult {
  const plan = precomputedPlan ?? buildTactilePlan(config);
  const issues: ErgonomicIssue[] = [];
  const minClearanceRef = { value: Infinity };

  const marburgCompliant = auditBrailleClearances(plan, issues, minClearanceRef);
  auditCurveGrooves(plan, issues, minClearanceRef);
  auditBarsAndCrystals(plan, issues, minClearanceRef);

  // Measure healthy minimum clearance across bars/atoms/braille if no issues recorded
  if (!Number.isFinite(minClearanceRef.value)) {
    // Estimate true minimum gap between Braille header & plot box
    const brailleLowestY =
      plan.brailleDots.length > 0
        ? Math.min(...plan.brailleDots.filter((d) => d.blockId === 'title').map((d) => d.plateY - MARBURG_MEDIUM.dotRadiusMm))
        : plan.plateDepthMm - plan.paddingMm;
    const gapToPlot = brailleLowestY - plan.plotBox.maxY;
    minClearanceRef.value = Math.max(MARBURG_MEDIUM.minGrooveClearanceMm, gapToPlot);
  }

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const passed = issues.length === 0 && marburgCompliant;
  const minClearanceMm = Number(Math.max(0, minClearanceRef.value).toFixed(2));

  const summaryZh = passed
    ? `通过 8mm 指尖触觉分辨率检测（最小沟槽 ${minClearanceMm.toFixed(2)} mm >= 2.50 mm，符合国际 Marburg 规范）`
    : `检测到 ${issues.length} 处触觉过窄风险（最小间隙 ${minClearanceMm.toFixed(2)} mm < 2.50 mm），建议点击「一键自动拉宽间距」`;

  const summaryEn = passed
    ? `Passed 8mm fingertip groove resolution audit (min clearance ${minClearanceMm.toFixed(2)} mm >= 2.50 mm, Marburg Medium compliant).`
    : `Detected ${issues.length} narrow tactile groove issue(s) (min clearance ${minClearanceMm.toFixed(2)} mm < 2.50 mm). Use Auto-Reflow to widen.`;

  return {
    passed,
    marburgCompliant,
    minClearanceMm,
    requiredMinClearanceMm: MARBURG_MEDIUM.minGrooveClearanceMm,
    issueCount: issues.length,
    criticalCount,
    issues,
    summaryZh,
    summaryEn,
  };
}

/**
 * Automatically widens plate dimensions, Braille margins, bar spacing,
 * crystal cell scaling, or oscillating curve frequency span until
 * all 8mm fingertip groove clearances pass >= 2.5 mm.
 */
export function autoReflowConfig(config: TactileModelConfig): AutoReflowResult {
  let current: TactileModelConfig = structuredClone(config);
  const adjustmentsZh: string[] = [];
  const adjustmentsEn: string[] = [];
  let changed = false;

  const MAX_PLATE_W = 220;
  const MAX_PLATE_D = 200;

  let audit = auditTactileErgonomics(current);
  if (audit.passed) {
    return { config: current, changed: false, iterations: 0, adjustmentsZh, adjustmentsEn };
  }

  let iter = 0;
  while (!audit.passed && iter < 7) {
    iter++;
    const kinds = new Set(audit.issues.map((i) => i.kind));

    if (kinds.has('braille_clearance') || kinds.has('border_clearance')) {
      const nextGap = Math.max(current.brailleGapMm ?? 5.5, 7.5);
      const nextPad = Math.max(current.paddingMm ?? 7.5, 8.0);
      const nextW = Math.min(MAX_PLATE_W, Math.round(current.plateWidthMm + 22));
      const nextD = Math.min(MAX_PLATE_D, Math.round(current.plateDepthMm + 22));
      current = {
        ...current,
        brailleGapMm: nextGap,
        paddingMm: nextPad,
        plateWidthMm: nextW,
        plateDepthMm: nextD,
      };
      changed = true;
      adjustmentsZh.push(`扩大底板至 ${nextW}×${nextD} mm 并拉大盲文隔离带至 ${nextGap} mm`);
      adjustmentsEn.push(`Expanded plate to ${nextW}×${nextD} mm and increased Braille clearance gap to ${nextGap} mm`);
    }

    if (kinds.has('bar_spacing') && current.category === 'bar_chart') {
      const n = Math.max(1, current.bars.length);
      const nextGap = Math.max(current.barGapMm ?? 4.0, 4.2);
      const minBarW = Math.max(6.0, Math.min(current.barWidthMm ?? 10, 11));
      const neededPlotW = n * Math.max(minBarW + nextGap, 13.0) + 14;
      const nextW = Math.min(MAX_PLATE_W, Math.max(current.plateWidthMm + 20, Math.ceil(neededPlotW + 18)));
      current = {
        ...current,
        barGapMm: nextGap,
        barWidthMm: minBarW,
        plateWidthMm: nextW,
      };
      changed = true;
      adjustmentsZh.push(`柱间距拉宽至 ${nextGap.toFixed(1)} mm 并将板宽扩至 ${nextW} mm`);
      adjustmentsEn.push(`Widened bar gap to ${nextGap.toFixed(1)} mm and plate width to ${nextW} mm`);
    }

    if (kinds.has('groove_too_narrow')) {
      const nextW = Math.min(MAX_PLATE_W, Math.round(current.plateWidthMm + 28));
      const nextD = Math.min(MAX_PLATE_D, Math.round(current.plateDepthMm + 18));
      if (current.category === 'function') {
        const span = current.xMax - current.xMin;
        const center = (current.xMin + current.xMax) * 0.5;
        // Stretch plate first; if still dense, narrow x domain to widen peaks & slopes
        const shrinkFactor = current.plateWidthMm >= 175 ? 0.68 : 0.85;
        const nextSpan = Math.max(1.0, span * shrinkFactor);
        current = {
          ...current,
          plateWidthMm: nextW,
          plateDepthMm: nextD,
          xMin: Number((center - nextSpan * 0.5).toFixed(3)),
          xMax: Number((center + nextSpan * 0.5).toFixed(3)),
        };
        adjustmentsZh.push(
          `展宽曲线画幅至 ${nextW}×${nextD} mm 并将自变量区间微调为 [${current.xMin}, ${current.xMax}] 以拉开波谷沟槽`,
        );
        adjustmentsEn.push(
          `Expanded plot to ${nextW}×${nextD} mm and tuned x-domain to [${current.xMin}, ${current.xMax}] to widen wave valleys`,
        );
      } else {
        current = { ...current, plateWidthMm: nextW, plateDepthMm: nextD };
        adjustmentsZh.push(`展宽底板至 ${nextW}×${nextD} mm`);
        adjustmentsEn.push(`Expanded plate to ${nextW}×${nextD} mm`);
      }
      changed = true;
    }

    if (kinds.has('crystal_clearance') && current.category === 'crystal') {
      const nextW = Math.min(MAX_PLATE_W, Math.round(current.plateWidthMm + 24));
      const nextD = Math.min(MAX_PLATE_D, Math.round(current.plateDepthMm + 24));
      const nextCell = Math.min(62, (current.cellScaleMm ?? 40) + 8);
      const nextAtomScale = Number(Math.max(0.7, (current.atomRadiusScale ?? 1.0) * 0.88).toFixed(2));
      current = {
        ...current,
        plateWidthMm: nextW,
        plateDepthMm: nextD,
        cellScaleMm: nextCell,
        atomRadiusScale: nextAtomScale,
      };
      changed = true;
      adjustmentsZh.push(`增大晶胞尺度至 ${nextCell} mm、优化原子球半径比例 (${nextAtomScale}) 并扩板至 ${nextW}×${nextD} mm`);
      adjustmentsEn.push(`Scaled crystal cell to ${nextCell} mm (atom scale ${nextAtomScale}) on ${nextW}×${nextD} mm plate`);
    }

    audit = auditTactileErgonomics(current);
  }

  return {
    config: current,
    changed,
    iterations: iter,
    adjustmentsZh: Array.from(new Set(adjustmentsZh)),
    adjustmentsEn: Array.from(new Set(adjustmentsEn)),
  };
}
