import { encodeBraille } from '../braille/brailleEncoder';
import {
  BarChartTactileConfig,
  BrailleDot2D,
  BrailleEncodingResult,
  CrystalTactileConfig,
  DEFAULT_PLATE_SPECS,
  FunctionTactileConfig,
  GeometryTactileConfig,
  MARBURG_MEDIUM,
  TactileModelConfig,
} from '../types';
import { compileSafeMathExpression } from './mathParser';
import { Point2D, Point3D } from './meshPrimitives';

export interface PlacedBrailleDot extends BrailleDot2D {
  plateX: number;
  plateY: number;
  blockId: string;
}

export interface PlannedRidge {
  id: string;
  layer: 'axis' | 'grid_tick' | 'curve' | 'secondary_curve' | 'geometry' | 'crystal_bond';
  label: string;
  points: Point2D[];
  heightMm: number;
  widthMm: number;
  addEndPosts?: boolean;
  /** Crossings with axis lines are expected for curves; parallel grazing is audited. */
  isDataCurve?: boolean;
}

export interface PlannedBox {
  id: string;
  layer: 'bar' | 'grid_tick' | 'axis';
  label: string;
  cx: number;
  cy: number;
  width: number;
  depth: number;
  heightMm: number;
  bevelMm: number;
}

export interface PlannedSphere {
  id: string;
  layer: 'crystal_atom' | 'geometry' | 'curve';
  label: string;
  x: number;
  y: number;
  zCenter: number;
  radius: number;
  /** Optional support pedestal down to plate top so 3D atoms print support-free. */
  withSupportPedestal?: boolean;
  bondedGroup?: string;
}

export interface PlannedCylinder {
  id: string;
  layer: 'crystal_bond' | 'geometry';
  label: string;
  p1: Point3D;
  p2: Point3D;
  radius: number;
}

export interface TactileLayoutPlan {
  config: TactileModelConfig;
  plateWidthMm: number;
  plateDepthMm: number;
  baseThicknessMm: number;
  paddingMm: number;
  brailleGapMm: number;
  orientationCornerCutMm: number;
  plotBox: { minX: number; maxX: number; minY: number; maxY: number };
  brailleTitle: BrailleEncodingResult;
  brailleLabels: BrailleEncodingResult[];
  brailleDots: PlacedBrailleDot[];
  ridges: PlannedRidge[];
  boxes: PlannedBox[];
  spheres: PlannedSphere[];
  cylinders: PlannedCylinder[];
  warnings: string[];
}

function placeBrailleBlock(
  encoded: BrailleEncodingResult,
  originX: number,
  topY: number,
  blockId: string,
): PlacedBrailleDot[] {
  return encoded.dots.map((d) => ({
    ...d,
    plateX: originX + d.xMm,
    plateY: topY - d.yMm,
    blockId,
  }));
}

function niceTickStep(span: number, targetCount = 4): number {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const rough = span / targetCount;
  const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow10;
  if (norm < 1.5) return 1 * pow10;
  if (norm < 3.5) return 2 * pow10;
  if (norm < 7.5) return 5 * pow10;
  return 10 * pow10;
}

function planFunctionMode(
  cfg: FunctionTactileConfig,
  plotBox: { minX: number; maxX: number; minY: number; maxY: number },
  baseZ: number,
  ridges: PlannedRidge[],
  boxes: PlannedBox[],
  spheres: PlannedSphere[],
  warnings: string[],
): void {
  const plotW = Math.max(10, plotBox.maxX - plotBox.minX);
  const plotH = Math.max(10, plotBox.maxY - plotBox.minY);
  const xMin = cfg.xMin;
  const xMax = cfg.xMax > cfg.xMin ? cfg.xMax : cfg.xMin + 1;
  const samples = Math.max(40, Math.min(320, cfg.samples ?? 140));

  const fn = compileSafeMathExpression(cfg.expression);
  const fn2 = cfg.secondaryExpression?.trim() ? compileSafeMathExpression(cfg.secondaryExpression) : null;

  const rawSamples: Array<{ x: number; y: number }> = [];
  let minObservedY = Infinity;
  let maxObservedY = -Infinity;

  for (let i = 0; i <= samples; i++) {
    const x = xMin + ((xMax - xMin) * i) / samples;
    const y = fn(x);
    rawSamples.push({ x, y });
    if (Number.isFinite(y) && Math.abs(y) < 1e4) {
      if (y < minObservedY) minObservedY = y;
      if (y > maxObservedY) maxObservedY = y;
    }
  }

  let yMin = cfg.yMin;
  let yMax = cfg.yMax;
  if (cfg.autoY || yMax <= yMin) {
    if (Number.isFinite(minObservedY) && Number.isFinite(maxObservedY)) {
      const span = Math.max(0.5, maxObservedY - minObservedY);
      yMin = minObservedY - span * 0.12;
      yMax = maxObservedY + span * 0.12;
    } else {
      yMin = -1;
      yMax = 1;
    }
  }

  const mapX = (x: number) => plotBox.minX + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number) => plotBox.minY + ((y - yMin) / (yMax - yMin)) * plotH;

  // Axes
  const showAxes = cfg.showAxes ?? true;
  const axisY = yMin <= 0 && yMax >= 0 ? mapY(0) : plotBox.minY;
  const axisX = xMin <= 0 && xMax >= 0 ? mapX(0) : plotBox.minX;

  if (showAxes) {
    ridges.push({
      id: 'axis-x',
      layer: 'axis',
      label: 'X Axis',
      points: [
        { x: plotBox.minX, y: axisY },
        { x: plotBox.maxX, y: axisY },
      ],
      heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm,
      widthMm: DEFAULT_PLATE_SPECS.axisRidgeWidthMm,
      addEndPosts: true,
    });
    // Arrowhead on +X end
    ridges.push({
      id: 'axis-x-arrow',
      layer: 'axis',
      label: 'X Axis Arrow',
      points: [
        { x: plotBox.maxX - 3.2, y: axisY + 2.1 },
        { x: plotBox.maxX, y: axisY },
        { x: plotBox.maxX - 3.2, y: axisY - 2.1 },
      ],
      heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm,
      widthMm: DEFAULT_PLATE_SPECS.axisRidgeWidthMm * 0.9,
      addEndPosts: false,
    });

    ridges.push({
      id: 'axis-y',
      layer: 'axis',
      label: 'Y Axis',
      points: [
        { x: axisX, y: plotBox.minY },
        { x: axisX, y: plotBox.maxY },
      ],
      heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm,
      widthMm: DEFAULT_PLATE_SPECS.axisRidgeWidthMm,
      addEndPosts: true,
    });
    ridges.push({
      id: 'axis-y-arrow',
      layer: 'axis',
      label: 'Y Axis Arrow',
      points: [
        { x: axisX - 2.1, y: plotBox.maxY - 3.2 },
        { x: axisX, y: plotBox.maxY },
        { x: axisX + 2.1, y: plotBox.maxY - 3.2 },
      ],
      heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm,
      widthMm: DEFAULT_PLATE_SPECS.axisRidgeWidthMm * 0.9,
      addEndPosts: false,
    });
  }

  // Axis ticks
  if (cfg.showGridTicks ?? true) {
    const xStep = niceTickStep(xMax - xMin, 4);
    const firstX = Math.ceil(xMin / xStep) * xStep;
    let tickIdx = 0;
    for (let xv = firstX; xv <= xMax + 1e-6; xv += xStep) {
      if (Math.abs(xv) < xStep * 0.15 && xMin <= 0 && xMax >= 0) continue; // skip origin
      const px = mapX(xv);
      if (px < plotBox.minX + 4 || px > plotBox.maxX - 6) continue;
      boxes.push({
        id: `tick-x-${tickIdx++}`,
        layer: 'grid_tick',
        label: `X tick ${xv.toFixed(2)}`,
        cx: px,
        cy: axisY,
        width: 1.2,
        depth: 3.4,
        heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm * 1.15,
        bevelMm: 0.25,
      });
    }

    const yStep = niceTickStep(yMax - yMin, 4);
    const firstY = Math.ceil(yMin / yStep) * yStep;
    tickIdx = 0;
    for (let yv = firstY; yv <= yMax + 1e-6; yv += yStep) {
      if (Math.abs(yv) < yStep * 0.15 && yMin <= 0 && yMax >= 0) continue;
      const py = mapY(yv);
      if (py < plotBox.minY + 4 || py > plotBox.maxY - 6) continue;
      boxes.push({
        id: `tick-y-${tickIdx++}`,
        layer: 'grid_tick',
        label: `Y tick ${yv.toFixed(2)}`,
        cx: axisX,
        cy: py,
        width: 3.4,
        depth: 1.2,
        heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm * 1.15,
        bevelMm: 0.25,
      });
    }
  }

  // Build curve polyline segments (splitting cleanly across domain gaps / poles)
  const curveHeight = cfg.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.curveRidgeHeightMm;
  const curveWidth = DEFAULT_PLATE_SPECS.curveRidgeWidthMm;
  const ySpan = yMax - yMin;
  const clipMargin = ySpan * 0.04;
  const segments: Point2D[][] = [];
  let current: Point2D[] = [];

  for (let i = 0; i < rawSamples.length; i++) {
    const { x, y } = rawSamples[i];
    const inBounds = Number.isFinite(y) && y >= yMin - clipMargin && y <= yMax + clipMargin;
    if (!inBounds) {
      if (current.length >= 2) segments.push(current);
      current = [];
      continue;
    }
    const clampedY = Math.max(yMin, Math.min(yMax, y));
    const pt = { x: mapX(x), y: mapY(clampedY) };
    if (current.length > 0) {
      const prev = current[current.length - 1];
      // Detect jump discontinuities (e.g. step function or 1/x pole)
      if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > plotH * 0.45) {
        if (current.length >= 2) segments.push(current);
        current = [pt];
        continue;
      }
    }
    current.push(pt);
  }
  if (current.length >= 2) segments.push(current);

  if (segments.length === 0) {
    warnings.push(`Function "${cfg.expression}" produced no in-bounds curve samples in [${yMin}, ${yMax}].`);
  }

  segments.forEach((seg, idx) => {
    ridges.push({
      id: `curve-main-${idx}`,
      layer: 'curve',
      label: `Curve f(x)=${cfg.expression} #${idx + 1}`,
      points: seg,
      heightMm: curveHeight,
      widthMm: curveWidth,
      addEndPosts: true,
      isDataCurve: true,
    });
  });

  // Extrema tactile anchor beads
  if (cfg.showExtremaMarkers) {
    let extCount = 0;
    for (let i = 2; i < rawSamples.length - 2; i++) {
      const y0 = rawSamples[i - 1].y;
      const y1 = rawSamples[i].y;
      const y2 = rawSamples[i + 1].y;
      if (!Number.isFinite(y0) || !Number.isFinite(y1) || !Number.isFinite(y2)) continue;
      if (y1 < yMin || y1 > yMax) continue;
      const isPeak = y1 > y0 && y1 > y2;
      const isValley = y1 < y0 && y1 < y2;
      if ((isPeak || isValley) && extCount < 5) {
        spheres.push({
          id: `extremum-${extCount++}`,
          layer: 'curve',
          label: isPeak ? 'Local Maximum' : 'Local Minimum',
          x: mapX(rawSamples[i].x),
          y: mapY(y1),
          zCenter: baseZ + curveHeight + 0.15,
          radius: 1.35,
          withSupportPedestal: false,
        });
      }
    }
  }

  // Optional secondary comparison curve (rendered as tactile beaded dots along path!)
  if (fn2) {
    const beadStep = Math.max(4, Math.floor(samples / 22));
    let beadIdx = 0;
    for (let i = 0; i <= samples; i += beadStep) {
      const x = xMin + ((xMax - xMin) * i) / samples;
      const y = fn2(x);
      if (Number.isFinite(y) && y >= yMin && y <= yMax) {
        spheres.push({
          id: `curve-sec-bead-${beadIdx++}`,
          layer: 'curve',
          label: `Secondary g(x)=${cfg.secondaryExpression}`,
          x: mapX(x),
          y: mapY(y),
          zCenter: baseZ + curveHeight * 0.65,
          radius: 1.15,
          withSupportPedestal: false,
        });
      }
    }
  }
}

function planGeometryMode(
  cfg: GeometryTactileConfig,
  plotBox: { minX: number; maxX: number; minY: number; maxY: number },
  baseZ: number,
  ridges: PlannedRidge[],
  spheres: PlannedSphere[],
): void {
  const cx = (plotBox.minX + plotBox.maxX) * 0.5;
  const cy = (plotBox.minY + plotBox.maxY) * 0.5;
  const availW = Math.max(12, plotBox.maxX - plotBox.minX);
  const availH = Math.max(12, plotBox.maxY - plotBox.minY);
  const mainH = cfg.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.geometryRidgeHeightMm;
  const auxH = DEFAULT_PLATE_SPECS.geometryAuxRidgeHeightMm;

  switch (cfg.shape) {
    case 'pythagoras': {
      const a = Math.max(1.5, cfg.paramA ?? 3);
      const b = Math.max(1.5, cfg.paramB ?? 4);
      const showSquares = cfg.showAreaTexture ?? true;

      // Bounding size if squares attached: width ~ b + a, height ~ a + b
      const totalUnit = showSquares ? a + b + 0.8 : Math.max(a, b);
      const scale = Math.min(availW, availH) / totalUnit;

      // Place right-angle corner C at bottom-left offset if squares enabled
      const originX = showSquares ? cx - (b - a) * scale * 0.45 : cx - (b * scale) * 0.5;
      const originY = showSquares ? cy - (a - b) * scale * 0.35 : cy - (a * scale) * 0.5;

      const pC = { x: originX, y: originY };
      const pA = { x: originX + b * scale, y: originY };
      const pB = { x: originX, y: originY + a * scale };

      ridges.push({
        id: 'geom-pythagoras-tri',
        layer: 'geometry',
        label: 'Right Triangle ABC',
        points: [pC, pA, pB, pC],
        heightMm: mainH,
        widthMm: 2.2,
        addEndPosts: true,
      });

      // Right angle square marker inside C
      const mark = Math.min(5.0, Math.min(a, b) * scale * 0.25);
      ridges.push({
        id: 'geom-pythagoras-90',
        layer: 'geometry',
        label: 'Right Angle Symbol',
        points: [
          { x: pC.x + mark, y: pC.y },
          { x: pC.x + mark, y: pC.y + mark },
          { x: pC.x, y: pC.y + mark },
        ],
        heightMm: auxH,
        widthMm: 1.3,
        addEndPosts: false,
      });

      if (showSquares) {
        // Square on bottom leg b (below CA)
        const sb = b * scale;
        const sa = a * scale;
        const sqB = [
          pC,
          { x: pC.x, y: pC.y - sb },
          { x: pA.x, y: pA.y - sb },
          pA,
        ];
        if (pC.y - sb >= plotBox.minY + 1) {
          ridges.push({
            id: 'geom-pyth-sq-b',
            layer: 'geometry',
            label: 'Square b^2',
            points: sqB,
            heightMm: auxH,
            widthMm: 1.4,
            addEndPosts: true,
          });
        }
        // Square on left leg a (left of CB)
        if (pC.x - sa >= plotBox.minX + 1) {
          ridges.push({
            id: 'geom-pyth-sq-a',
            layer: 'geometry',
            label: 'Square a^2',
            points: [
              pC,
              { x: pC.x - sa, y: pC.y },
              { x: pB.x - sa, y: pB.y },
              pB,
            ],
            heightMm: auxH,
            widthMm: 1.4,
            addEndPosts: true,
          });
        }
        // Hypotenuse square outward (AB vector = pA - pB -> outward normal)
        const hx = pA.x - pB.x;
        const hy = pA.y - pB.y;
        // Normal pointing away from C: (-hy, hx) has +x and +y
        const pA2 = { x: pA.x - hy, y: pA.y + hx };
        const pB2 = { x: pB.x - hy, y: pB.y + hx };
        if (
          pA2.x <= plotBox.maxX &&
          pB2.y <= plotBox.maxY &&
          pA2.y <= plotBox.maxY &&
          pB2.x <= plotBox.maxX
        ) {
          ridges.push({
            id: 'geom-pyth-sq-c',
            layer: 'geometry',
            label: 'Square c^2',
            points: [pB, pB2, pA2, pA],
            heightMm: auxH,
            widthMm: 1.4,
            addEndPosts: true,
          });
        }
      }

      [pA, pB, pC].forEach((pt, idx) => {
        spheres.push({
          id: `geom-vertex-${idx}`,
          layer: 'geometry',
          label: `Vertex ${idx}`,
          x: pt.x,
          y: pt.y,
          zCenter: baseZ + mainH,
          radius: 1.4,
        });
      });
      break;
    }

    case 'unit_circle': {
      const r = Math.min(availW, availH) * 0.42;
      const theta = ((cfg.angleDeg ?? 42) * Math.PI) / 180;

      // Axes
      ridges.push({
        id: 'uc-axis-x',
        layer: 'axis',
        label: 'Cosine Axis',
        points: [
          { x: cx - r - 6, y: cy },
          { x: cx + r + 6, y: cy },
        ],
        heightMm: auxH,
        widthMm: 1.3,
        addEndPosts: true,
      });
      ridges.push({
        id: 'uc-axis-y',
        layer: 'axis',
        label: 'Sine Axis',
        points: [
          { x: cx, y: cy - r - 6 },
          { x: cx, y: cy + r + 6 },
        ],
        heightMm: auxH,
        widthMm: 1.3,
        addEndPosts: true,
      });

      // Unit Circle perimeter
      const circlePts: Point2D[] = [];
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const a = (Math.PI * 2 * i) / steps;
        circlePts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
      }
      ridges.push({
        id: 'uc-circle',
        layer: 'geometry',
        label: 'Unit Circle',
        points: circlePts,
        heightMm: mainH,
        widthMm: 2.0,
        addEndPosts: false,
      });

      // Radius ray + Sine projection + Cosine projection
      const px = cx + r * Math.cos(theta);
      const py = cy + r * Math.sin(theta);

      ridges.push({
        id: 'uc-radius',
        layer: 'geometry',
        label: 'Radius Ray',
        points: [
          { x: cx, y: cy },
          { x: px, y: py },
        ],
        heightMm: mainH,
        widthMm: 2.0,
        addEndPosts: true,
      });
      ridges.push({
        id: 'uc-sin-proj',
        layer: 'curve',
        label: 'Sine Projection',
        points: [
          { x: px, y: cy },
          { x: px, y: py },
        ],
        heightMm: mainH + 0.35,
        widthMm: 2.2,
        addEndPosts: true,
      });

      // Angle arc
      const arcR = r * 0.32;
      const arcPts: Point2D[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = (theta * i) / 14;
        arcPts.push({ x: cx + arcR * Math.cos(a), y: cy + arcR * Math.sin(a) });
      }
      ridges.push({
        id: 'uc-angle-arc',
        layer: 'geometry',
        label: 'Angle Theta Arc',
        points: arcPts,
        heightMm: auxH + 0.3,
        widthMm: 1.4,
        addEndPosts: false,
      });

      spheres.push(
        { id: 'uc-origin', layer: 'geometry', label: 'Origin', x: cx, y: cy, zCenter: baseZ + mainH, radius: 1.5 },
        { id: 'uc-point', layer: 'geometry', label: 'Circle Point (cos, sin)', x: px, y: py, zCenter: baseZ + mainH + 0.4, radius: 1.8 },
        { id: 'uc-cos-foot', layer: 'geometry', label: 'Cosine Foot', x: px, y: cy, zCenter: baseZ + mainH, radius: 1.4 },
      );
      break;
    }

    case 'golden_rectangle': {
      const phi = (1 + Math.sqrt(5)) / 2;
      let w = availW * 0.92;
      let h = w / phi;
      if (h > availH * 0.9) {
        h = availH * 0.9;
        w = h * phi;
      }
      const x0 = cx - w * 0.5;
      const y0 = cy - h * 0.5;
      const x1 = x0 + w;
      const y1 = y0 + h;

      // Outer golden rectangle
      ridges.push({
        id: 'golden-outer',
        layer: 'geometry',
        label: 'Golden Rectangle',
        points: [
          { x: x0, y: y0 },
          { x: x1, y: y0 },
          { x: x1, y: y1 },
          { x: x0, y: y1 },
          { x: x0, y: y0 },
        ],
        heightMm: auxH + 0.4,
        widthMm: 1.8,
        addEndPosts: true,
      });

      // Iterative golden subdivision squares + Fibonacci spiral arcs
      let bx = x0;
      let by = y0;
      let bw = w;
      let bh = h;
      const spiralPts: Point2D[] = [];

      for (let step = 0; step < 4; step++) {
        const dir = step % 4;
        const sq = Math.min(bw, bh);
        let arcCx = 0;
        let arcCy = 0;
        let aStart = 0;
        let aEnd = 0;

        if (dir === 0) {
          // Cut square on left
          ridges.push({
            id: `golden-div-${step}`,
            layer: 'geometry',
            label: `Divider ${step}`,
            points: [
              { x: bx + sq, y: by },
              { x: bx + sq, y: by + sq },
            ],
            heightMm: auxH,
            widthMm: 1.3,
            addEndPosts: false,
          });
          arcCx = bx + sq;
          arcCy = by;
          aStart = Math.PI;
          aEnd = Math.PI * 0.5;
          bx += sq;
          bw -= sq;
        } else if (dir === 1) {
          // Cut square on top
          ridges.push({
            id: `golden-div-${step}`,
            layer: 'geometry',
            label: `Divider ${step}`,
            points: [
              { x: bx, y: by + bh - sq },
              { x: bx + sq, y: by + bh - sq },
            ],
            heightMm: auxH,
            widthMm: 1.3,
            addEndPosts: false,
          });
          arcCx = bx;
          arcCy = by + bh - sq;
          aStart = Math.PI * 0.5;
          aEnd = 0;
          bh -= sq;
        } else if (dir === 2) {
          // Cut square on right
          ridges.push({
            id: `golden-div-${step}`,
            layer: 'geometry',
            label: `Divider ${step}`,
            points: [
              { x: bx + bw - sq, y: by },
              { x: bx + bw - sq, y: by + sq },
            ],
            heightMm: auxH,
            widthMm: 1.3,
            addEndPosts: false,
          });
          arcCx = bx + bw - sq;
          arcCy = by + sq;
          aStart = 0;
          aEnd = -Math.PI * 0.5;
          bw -= sq;
        } else {
          // Cut square on bottom
          ridges.push({
            id: `golden-div-${step}`,
            layer: 'geometry',
            label: `Divider ${step}`,
            points: [
              { x: bx, y: by + sq },
              { x: bx + sq, y: by + sq },
            ],
            heightMm: auxH,
            widthMm: 1.3,
            addEndPosts: false,
          });
          arcCx = bx + sq;
          arcCy = by + sq;
          aStart = -Math.PI * 0.5;
          aEnd = -Math.PI;
          by += sq;
          bh -= sq;
        }

        const segCount = 14;
        for (let k = step === 0 ? 0 : 1; k <= segCount; k++) {
          const a = aStart + ((aEnd - aStart) * k) / segCount;
          spiralPts.push({ x: arcCx + sq * Math.cos(a), y: arcCy + sq * Math.sin(a) });
        }
      }

      ridges.push({
        id: 'golden-spiral',
        layer: 'curve',
        label: 'Golden Spiral',
        points: spiralPts,
        heightMm: mainH + 0.35,
        widthMm: 2.2,
        addEndPosts: true,
      });
      break;
    }

    case 'ellipse_foci': {
      const ratioA = Math.max(1.2, cfg.paramA ?? 1.65);
      const ratioB = Math.max(0.7, Math.min(ratioA - 0.25, cfg.paramB ?? 1.0));
      const rx = Math.min(availW * 0.45, (availH * 0.43 * ratioA) / ratioB);
      const ry = (rx * ratioB) / ratioA;
      const cFocus = Math.sqrt(Math.max(0.01, rx * rx - ry * ry));

      // Ellipse loop
      const pts: Point2D[] = [];
      for (let i = 0; i <= 72; i++) {
        const a = (Math.PI * 2 * i) / 72;
        pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
      }
      ridges.push({
        id: 'ellipse-perimeter',
        layer: 'geometry',
        label: 'Ellipse Curve',
        points: pts,
        heightMm: mainH,
        widthMm: 2.1,
        addEndPosts: false,
      });

      // Major & Minor axes
      ridges.push({
        id: 'ellipse-major',
        layer: 'axis',
        label: 'Major Axis',
        points: [
          { x: cx - rx - 4, y: cy },
          { x: cx + rx + 4, y: cy },
        ],
        heightMm: auxH,
        widthMm: 1.2,
        addEndPosts: true,
      });
      ridges.push({
        id: 'ellipse-minor',
        layer: 'axis',
        label: 'Minor Axis',
        points: [
          { x: cx, y: cy - ry - 4 },
          { x: cx, y: cy + ry + 4 },
        ],
        heightMm: auxH,
        widthMm: 1.2,
        addEndPosts: true,
      });

      // Focal rays F1 -> P -> F2
      const phi = ((cfg.angleDeg ?? 55) * Math.PI) / 180;
      const px = cx + rx * Math.cos(phi);
      const py = cy + ry * Math.sin(phi);
      const f1 = { x: cx - cFocus, y: cy };
      const f2 = { x: cx + cFocus, y: cy };

      ridges.push({
        id: 'ellipse-focal-rays',
        layer: 'geometry',
        label: 'Focal Sum Rays F1-P-F2',
        points: [f1, { x: px, y: py }, f2],
        heightMm: auxH + 0.5,
        widthMm: 1.6,
        addEndPosts: true,
      });

      spheres.push(
        { id: 'ellipse-f1', layer: 'geometry', label: 'Focus F1', x: f1.x, y: f1.y, zCenter: baseZ + mainH + 0.5, radius: 1.85 },
        { id: 'ellipse-f2', layer: 'geometry', label: 'Focus F2', x: f2.x, y: f2.y, zCenter: baseZ + mainH + 0.5, radius: 1.85 },
        { id: 'ellipse-p', layer: 'geometry', label: 'Point P', x: px, y: py, zCenter: baseZ + mainH + 0.3, radius: 1.55 },
      );
      break;
    }

    case 'inscribed_angle': {
      const r = Math.min(availW, availH) * 0.43;
      const circlePts: Point2D[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (Math.PI * 2 * i) / 64;
        circlePts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
      }
      ridges.push({
        id: 'inscribed-circle',
        layer: 'geometry',
        label: 'Circle',
        points: circlePts,
        heightMm: mainH,
        widthMm: 2.0,
        addEndPosts: false,
      });

      const a1 = -Math.PI * 0.72;
      const a2 = -Math.PI * 0.25;
      const aTop = Math.PI * 0.58;
      const p1 = { x: cx + r * Math.cos(a1), y: cy + r * Math.sin(a1) };
      const p2 = { x: cx + r * Math.cos(a2), y: cy + r * Math.sin(a2) };
      const pTop = { x: cx + r * Math.cos(aTop), y: cy + r * Math.sin(aTop) };

      ridges.push({
        id: 'inscribed-chord-rays',
        layer: 'geometry',
        label: 'Inscribed Angle Rays',
        points: [p1, pTop, p2],
        heightMm: mainH,
        widthMm: 1.8,
        addEndPosts: true,
      });
      ridges.push({
        id: 'central-angle-rays',
        layer: 'axis',
        label: 'Central Angle Rays',
        points: [p1, { x: cx, y: cy }, p2],
        heightMm: auxH + 0.4,
        widthMm: 1.5,
        addEndPosts: true,
      });

      spheres.push(
        { id: 'ins-center', layer: 'geometry', label: 'Circle Center O', x: cx, y: cy, zCenter: baseZ + mainH, radius: 1.7 },
        { id: 'ins-p1', layer: 'geometry', label: 'Arc Endpoint A', x: p1.x, y: p1.y, zCenter: baseZ + mainH, radius: 1.5 },
        { id: 'ins-p2', layer: 'geometry', label: 'Arc Endpoint B', x: p2.x, y: p2.y, zCenter: baseZ + mainH, radius: 1.5 },
        { id: 'ins-top', layer: 'geometry', label: 'Inscribed Vertex P', x: pTop.x, y: pTop.y, zCenter: baseZ + mainH, radius: 1.6 },
      );
      break;
    }

    case 'parabola_focus': {
      const w = availW * 0.84;
      const h = availH * 0.76;
      const pFocus = h * 0.28;
      const vertexY = cy - h * 0.34;
      const dirY = vertexY - pFocus * 0.65;

      // Directrix
      ridges.push({
        id: 'parabola-directrix',
        layer: 'axis',
        label: 'Directrix Line',
        points: [
          { x: cx - w * 0.5, y: dirY },
          { x: cx + w * 0.5, y: dirY },
        ],
        heightMm: auxH,
        widthMm: 1.4,
        addEndPosts: true,
      });

      // Parabola y = vertexY + dx^2 / (4 * pFocus)
      const paraPts: Point2D[] = [];
      const halfSpan = Math.min(w * 0.46, Math.sqrt(4 * pFocus * (h * 0.75)));
      for (let i = 0; i <= 48; i++) {
        const dx = -halfSpan + (2 * halfSpan * i) / 48;
        const py = vertexY + (dx * dx) / (4 * pFocus);
        paraPts.push({ x: cx + dx, y: py });
      }
      ridges.push({
        id: 'parabola-curve',
        layer: 'curve',
        label: 'Parabola Curve',
        points: paraPts,
        heightMm: mainH,
        widthMm: 2.2,
        addEndPosts: true,
      });

      const focusY = vertexY + pFocus;
      const sampleDx = halfSpan * 0.62;
      const samplePy = vertexY + (sampleDx * sampleDx) / (4 * pFocus);

      ridges.push({
        id: 'parabola-reflection-ray',
        layer: 'geometry',
        label: 'Focal Reflection Ray',
        points: [
          { x: cx + sampleDx, y: dirY },
          { x: cx + sampleDx, y: samplePy },
          { x: cx, y: focusY },
        ],
        heightMm: auxH + 0.45,
        widthMm: 1.5,
        addEndPosts: true,
      });

      spheres.push(
        { id: 'para-focus', layer: 'geometry', label: 'Focus F', x: cx, y: focusY, zCenter: baseZ + mainH + 0.5, radius: 1.9 },
        { id: 'para-vertex', layer: 'geometry', label: 'Vertex', x: cx, y: vertexY, zCenter: baseZ + mainH, radius: 1.4 },
      );
      break;
    }
  }
}

function planCrystalMode(
  cfg: CrystalTactileConfig,
  plotBox: { minX: number; maxX: number; minY: number; maxY: number },
  baseZ: number,
  ridges: PlannedRidge[],
  spheres: PlannedSphere[],
  cylinders: PlannedCylinder[],
): void {
  const cx = (plotBox.minX + plotBox.maxX) * 0.5;
  const cy = (plotBox.minY + plotBox.maxY) * 0.5;
  const availW = Math.max(16, plotBox.maxX - plotBox.minX);
  const availH = Math.max(16, plotBox.maxY - plotBox.minY);
  const rScale = cfg.atomRadiusScale ?? 1.0;

  if (cfg.structure === 'sc' || cfg.structure === 'bcc' || cfg.structure === 'fcc' || cfg.structure === 'nacl') {
    // Non-eclipsing oblique 3D relief projection so no back corner eclipses any face-center site
    const maxEdge = Math.min(availW * 0.52, availH * 0.5, cfg.cellScaleMm ?? 42);
    const ox = maxEdge * 0.3;
    const oy = maxEdge * 0.22;
    const wy = maxEdge * 0.82;
    const zLift = 5.4;

    const mapCell = (u: number, v: number, w: number): Point3D => ({
      x: cx + (u - 0.5) * maxEdge + (v - 0.5) * ox,
      y: cy + (v - 0.5) * oy + (w - 0.5) * wy,
      z: baseZ + 1.4 + w * zLift + (1 - v) * 0.9,
    });

    const corners: Array<[number, number, number]> = [
      [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
      [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
    ];
    const cornerPts = corners.map(([u, v, w]) => mapCell(u, v, w));

    if (cfg.showUnitCellCage ?? true) {
      const edges: Array<[number, number]> = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
      ];
      edges.forEach(([a, b], idx) => {
        cylinders.push({
          id: `cell-edge-${idx}`,
          layer: 'crystal_bond',
          label: `Unit Cell Edge ${idx}`,
          p1: cornerPts[a],
          p2: cornerPts[b],
          radius: 0.78,
        });
      });
    }

    const cornerAtomR = 2.6 * rScale;
    cornerPts.forEach((p, idx) => {
      spheres.push({
        id: `corner-atom-${idx}`,
        layer: 'crystal_atom',
        label: cfg.structure === 'nacl' ? 'Cl- Corner Atom' : `Corner Atom ${idx + 1}`,
        x: p.x,
        y: p.y,
        zCenter: p.z,
        radius: cornerAtomR,
        withSupportPedestal: true,
      });
    });

    if (cfg.structure === 'bcc') {
      const center = mapCell(0.5, 0.5, 0.5);
      center.z += 1.4; // prominent tactile center atom
      spheres.push({
        id: 'bcc-center',
        layer: 'crystal_atom',
        label: 'Body-Centered Atom',
        x: center.x,
        y: center.y,
        zCenter: center.z,
        radius: 3.4 * rScale,
        withSupportPedestal: true,
      });
      // 4 diagonal bonds to visually/tactilely lock body-center coordination
      [0, 2, 5, 7].forEach((ci, idx) => {
        cylinders.push({
          id: `bcc-bond-${idx}`,
          layer: 'crystal_bond',
          label: 'BCC Coordination Bond',
          p1: center,
          p2: cornerPts[ci],
          radius: 0.65,
        });
      });
    } else if (cfg.structure === 'fcc') {
      const faceCenters: Array<[number, number, number]> = [
        [0.5, 0.5, 0],
        [0.5, 0.5, 1],
        [0.5, 0, 0.5],
        [0.5, 1, 0.5],
        [0, 0.5, 0.5],
        [1, 0.5, 0.5],
      ];
      faceCenters.forEach(([u, v, w], idx) => {
        const p = mapCell(u, v, w);
        spheres.push({
          id: `fcc-face-${idx}`,
          layer: 'crystal_atom',
          label: `Face-Centered Atom ${idx + 1}`,
          x: p.x,
          y: p.y,
          zCenter: p.z + 0.35,
          radius: 2.95 * rScale,
          withSupportPedestal: true,
        });
      });
    } else if (cfg.structure === 'nacl') {
      // Na+ at edge midpoints & body center (distinct smaller radius!)
      const naSites: Array<[number, number, number]> = [
        [0.5, 0.5, 0.5],
        [0.5, 0, 0], [0.5, 1, 0], [0.5, 0, 1], [0.5, 1, 1],
        [0, 0.5, 0], [1, 0.5, 0], [0, 0.5, 1], [1, 0.5, 1],
        [0, 0, 0.5], [1, 0, 0.5], [0, 1, 0.5], [1, 1, 0.5],
      ];
      naSites.forEach(([u, v, w], idx) => {
        const p = mapCell(u, v, w);
        spheres.push({
          id: `nacl-na-${idx}`,
          layer: 'crystal_atom',
          label: `Na+ Cation ${idx + 1}`,
          x: p.x,
          y: p.y,
          zCenter: p.z,
          radius: 1.95 * rScale,
          withSupportPedestal: true,
        });
      });
    }
    return;
  }

  if (cfg.structure === 'benzene') {
    const rRing = Math.min(availW, availH) * 0.25;
    const rHyd = rRing * 1.68;
    const cPts: Point2D[] = [];
    const hPts: Point2D[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      cPts.push({ x: cx + rRing * Math.cos(a), y: cy + rRing * Math.sin(a) });
      hPts.push({ x: cx + rHyd * Math.cos(a), y: cy + rHyd * Math.sin(a) });
    }

    // Ring backbone + alternating double bonds
    for (let k = 0; k < 6; k++) {
      const next = (k + 1) % 6;
      const p1 = cPts[k];
      const p2 = cPts[next];
      ridges.push({
        id: `benz-cc-${k}`,
        layer: 'crystal_bond',
        label: `C-C Bond ${k + 1}`,
        points: [p1, p2],
        heightMm: 1.8,
        widthMm: 1.8,
        addEndPosts: false,
      });

      // Conjugated inner double bond bar on alternating edges
      if (k % 2 === 0) {
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const inX = cx - mx;
        const inY = cy - my;
        const inLen = Math.hypot(inX, inY) || 1;
        const off = 3.2;
        const ox = (inX / inLen) * off;
        const oy = (inY / inLen) * off;
        const q1 = { x: p1.x * 0.78 + p2.x * 0.22 + ox, y: p1.y * 0.78 + p2.y * 0.22 + oy };
        const q2 = { x: p1.x * 0.22 + p2.x * 0.78 + ox, y: p1.y * 0.22 + p2.y * 0.78 + oy };
        ridges.push({
          id: `benz-pi-${k}`,
          layer: 'crystal_bond',
          label: `Conjugated Pi Bond ${k + 1}`,
          points: [q1, q2],
          heightMm: 1.4,
          widthMm: 1.3,
          addEndPosts: true,
        });
      }

      // C-H radial bond
      ridges.push({
        id: `benz-ch-${k}`,
        layer: 'crystal_bond',
        label: `C-H Bond ${k + 1}`,
        points: [cPts[k], hPts[k]],
        heightMm: 1.3,
        widthMm: 1.3,
        addEndPosts: false,
      });

      spheres.push(
        {
          id: `benz-c-${k}`,
          layer: 'crystal_atom',
          label: `Carbon C${k + 1}`,
          x: cPts[k].x,
          y: cPts[k].y,
          zCenter: baseZ + 2.1,
          radius: 2.8 * rScale,
          withSupportPedestal: true,
        },
        {
          id: `benz-h-${k}`,
          layer: 'crystal_atom',
          label: `Hydrogen H${k + 1}`,
          x: hPts[k].x,
          y: hPts[k].y,
          zCenter: baseZ + 1.5,
          radius: 1.85 * rScale,
          withSupportPedestal: true,
        },
      );
    }

    // Center aromatic delocalized ring
    const aromaticPts: Point2D[] = [];
    const rArom = rRing * 0.44;
    for (let i = 0; i <= 36; i++) {
      const a = (Math.PI * 2 * i) / 36;
      aromaticPts.push({ x: cx + rArom * Math.cos(a), y: cy + rArom * Math.sin(a) });
    }
    ridges.push({
      id: 'benz-aromatic-ring',
      layer: 'curve',
      label: 'Aromatic Pi Cloud Ring',
      points: aromaticPts,
      heightMm: 1.5,
      widthMm: 1.4,
      addEndPosts: false,
    });
    return;
  }

  if (cfg.structure === 'polymer_lamella') {
    // Semi-crystalline polymer chain-folded lamella (adjacent reentry + amorphous tie chain!)
    const stemCount = 6;
    const pitchX = Math.max(8.5, Math.min(13.5, (availW * 0.78) / (stemCount - 1)));
    const totalSpanW = (stemCount - 1) * pitchX;
    const startX = cx - totalSpanW * 0.5;
    const stemHalfH = Math.min(availH * 0.28, 16);
    const yBot = cy - stemHalfH;
    const yTop = cy + stemHalfH;
    const loopR = pitchX * 0.5;

    const chainPts: Point2D[] = [];
    // Entry amorphous chain tail from bottom-left
    chainPts.push({ x: Math.max(plotBox.minX + 4, startX - 10), y: Math.max(plotBox.minY + 4, yBot - 7) });

    for (let s = 0; s < stemCount; s++) {
      const sx = startX + s * pitchX;
      if (s % 2 === 0) {
        // Going UP along crystalline stem
        chainPts.push({ x: sx, y: yBot });
        chainPts.push({ x: sx, y: yTop });
        if (s < stemCount - 1) {
          // Smooth top fold loop to s+1
          const arcCx = sx + loopR;
          for (let k = 1; k <= 10; k++) {
            const a = Math.PI - (Math.PI * k) / 10;
            chainPts.push({ x: arcCx + loopR * Math.cos(a), y: yTop + loopR * Math.sin(a) });
          }
        }
      } else {
        // Going DOWN along crystalline stem
        chainPts.push({ x: sx, y: yTop });
        chainPts.push({ x: sx, y: yBot });
        if (s < stemCount - 1) {
          // Smooth bottom fold loop to s+1
          const arcCx = sx + loopR;
          for (let k = 1; k <= 10; k++) {
            const a = Math.PI + (Math.PI * k) / 10;
            chainPts.push({ x: arcCx + loopR * Math.cos(a), y: yBot + loopR * Math.sin(a) });
          }
        }
      }
    }

    // Exit tie-chain extending to right amorphous phase
    const lastX = startX + (stemCount - 1) * pitchX;
    chainPts.push({ x: Math.min(plotBox.maxX - 4, lastX + 10), y: Math.max(plotBox.minY + 4, yBot - 7) });

    ridges.push({
      id: 'polymer-folded-chain',
      layer: 'curve',
      label: 'Folded Polymer Chain',
      points: chainPts,
      heightMm: 2.35,
      widthMm: 2.1,
      addEndPosts: true,
    });

    // Subtle lamellar crystal boundary rails (top & bottom crystal-amorphous interface)
    if (cfg.showFoldAnnotations ?? true) {
      ridges.push({
        id: 'lamella-top-interface',
        layer: 'axis',
        label: 'Lamella Top Fold Surface',
        points: [
          { x: startX - 5, y: yTop },
          { x: lastX + 5, y: yTop },
        ],
        heightMm: 0.9,
        widthMm: 1.2,
        addEndPosts: true,
      });
      ridges.push({
        id: 'lamella-bot-interface',
        layer: 'axis',
        label: 'Lamella Bottom Fold Surface',
        points: [
          { x: startX - 5, y: yBot },
          { x: lastX + 5, y: yBot },
        ],
        heightMm: 0.9,
        widthMm: 1.2,
        addEndPosts: true,
      });
    }

    // Monomer tactile beads along stems
    for (let s = 0; s < stemCount; s++) {
      spheres.push({
        id: `stem-node-${s}`,
        layer: 'crystal_atom',
        label: `Crystalline Stem ${s + 1}`,
        x: startX + s * pitchX,
        y: cy,
        zCenter: baseZ + 2.45,
        radius: 1.85 * rScale,
      });
    }
    return;
  }

  if (cfg.structure === 'diamond_sp3') {
    const r = Math.min(availW, availH) * 0.34;
    const center: Point3D = { x: cx, y: cy + r * 0.08, z: baseZ + 3.8 };
    const apex: Point3D = { x: cx, y: cy + r * 0.85, z: baseZ + 5.8 };
    const legAngles = [-Math.PI * 0.85, -Math.PI * 0.5, -Math.PI * 0.15];
    const bases: Point3D[] = legAngles.map((a, idx) => ({
      x: cx + r * 0.92 * Math.cos(a),
      y: cy + r * 0.72 * Math.sin(a),
      z: baseZ + (idx === 1 ? 1.5 : 2.3),
    }));

    const allAtoms = [center, apex, ...bases];
    allAtoms.forEach((p, idx) => {
      spheres.push({
        id: `sp3-c-${idx}`,
        layer: 'crystal_atom',
        label: idx === 0 ? 'Central sp3 Carbon' : `Tetrahedral Neighbor ${idx}`,
        x: p.x,
        y: p.y,
        zCenter: p.z,
        radius: (idx === 0 ? 3.2 : 2.6) * rScale,
        withSupportPedestal: true,
      });
    });

    [apex, ...bases].forEach((nb, idx) => {
      cylinders.push({
        id: `sp3-bond-${idx}`,
        layer: 'crystal_bond',
        label: `Tetrahedral Bond ${idx + 1}`,
        p1: center,
        p2: nb,
        radius: 1.0,
      });
    });
    return;
  }

  // 'graphene': honeycomb 2D sp2 carbon sheet (7 hexagons around center!)
  const aBond = Math.min(availW, availH) * 0.17;
  const hexCenters: Point2D[] = [{ x: cx, y: cy }];
  for (let k = 0; k < 6; k++) {
    const ang = (Math.PI / 3) * k;
    hexCenters.push({
      x: cx + Math.sqrt(3) * aBond * Math.cos(ang),
      y: cy + Math.sqrt(3) * aBond * Math.sin(ang),
    });
  }
  const atomMap = new Map<string, Point2D>();
  const bondMap = new Map<string, [Point2D, Point2D]>();
  const keyOf = (p: Point2D) => `${Math.round(p.x * 10)}_${Math.round(p.y * 10)}`;

  for (const hc of hexCenters) {
    const ring: Point2D[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      const pt = { x: hc.x + aBond * Math.cos(a), y: hc.y + aBond * Math.sin(a) };
      const kStr = keyOf(pt);
      if (!atomMap.has(kStr)) atomMap.set(kStr, pt);
      ring.push(atomMap.get(kStr)!);
    }
    for (let k = 0; k < 6; k++) {
      const pA = ring[k];
      const pB = ring[(k + 1) % 6];
      const ka = keyOf(pA);
      const kb = keyOf(pB);
      const bKey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      if (!bondMap.has(bKey)) bondMap.set(bKey, [pA, pB]);
    }
  }

  let bIdx = 0;
  for (const [pA, pB] of bondMap.values()) {
    ridges.push({
      id: `graph-bond-${bIdx++}`,
      layer: 'crystal_bond',
      label: 'sp2 C-C Bond',
      points: [pA, pB],
      heightMm: 1.7,
      widthMm: 1.5,
      addEndPosts: false,
    });
  }
  let aIdx = 0;
  for (const pt of atomMap.values()) {
    spheres.push({
      id: `graph-atom-${aIdx++}`,
      layer: 'crystal_atom',
      label: 'Carbon Atom',
      x: pt.x,
      y: pt.y,
      zCenter: baseZ + 1.85,
      radius: 2.0 * rScale,
      withSupportPedestal: true,
    });
  }
}

function planBarChartMode(
  cfg: BarChartTactileConfig,
  plotBox: { minX: number; maxX: number; minY: number; maxY: number },
  ridges: PlannedRidge[],
  boxes: PlannedBox[],
  brailleLabels: BrailleEncodingResult[],
  brailleDots: PlacedBrailleDot[],
): void {
  const bars = cfg.bars.length > 0 ? cfg.bars : [{ label: 'A', value: 1 }];
  const n = bars.length;

  // Reserve bottom space for short Braille category markers if enough depth
  const hasShortLabels = bars.some((b) => (b.brailleLabel ?? b.label).trim().length > 0);
  const labelBandHeight = hasShortLabels ? 11.0 : 0;
  const baselineY = plotBox.minY + labelBandHeight + 2.0;
  const topY = plotBox.maxY;
  const axisX = plotBox.minX + 3.0;
  const chartStartX = axisX + 5.5;
  const chartEndX = plotBox.maxX - 2.0;
  const availWidth = Math.max(12, chartEndX - chartStartX);
  const availHeight = Math.max(12, topY - baselineY);

  const maxVal = Math.max(
    1e-6,
    cfg.yMax ?? Math.max(...bars.map((b) => Math.max(0, b.value))) * 1.08,
  );

  // Baseline X & Vertical Y axis
  ridges.push({
    id: 'bar-axis-x',
    layer: 'axis',
    label: 'Chart Baseline',
    points: [
      { x: axisX, y: baselineY },
      { x: chartEndX, y: baselineY },
    ],
    heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm,
    widthMm: 1.4,
    addEndPosts: true,
  });
  ridges.push({
    id: 'bar-axis-y',
    layer: 'axis',
    label: 'Value Axis',
    points: [
      { x: axisX, y: baselineY },
      { x: axisX, y: topY },
    ],
    heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm,
    widthMm: 1.4,
    addEndPosts: true,
  });

  if (cfg.showScaleTicks ?? true) {
    const tickCount = 4;
    for (let t = 1; t <= tickCount; t++) {
      const ty = baselineY + (availHeight * t) / tickCount;
      boxes.push({
        id: `bar-ytick-${t}`,
        layer: 'grid_tick',
        label: `Scale Tick ${t}`,
        cx: axisX,
        cy: ty,
        width: 3.4,
        depth: 1.2,
        heightMm: DEFAULT_PLATE_SPECS.axisRidgeHeightMm * 1.2,
        bevelMm: 0.25,
      });
    }
  }

  // Bar geometry: respect explicit barWidthMm / barGapMm if set, else distribute cleanly
  const gapMm = cfg.barGapMm ?? Math.max(3.5, Math.min(8.0, availWidth / (n * 3)));
  const rawWidth = (availWidth - gapMm * (n - 1)) / n;
  const barWidth = cfg.barWidthMm ?? Math.max(4.5, Math.min(20, rawWidth));
  const usedWidth = n * barWidth + (n - 1) * gapMm;
  const offsetLeft = chartStartX + Math.max(0, (availWidth - usedWidth) * 0.5);

  const barHeightZ = cfg.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.barHeightMm;

  for (let i = 0; i < n; i++) {
    const datum = bars[i];
    const clampedVal = Math.max(0, datum.value);
    const lenY = Math.max(3.5, (clampedVal / maxVal) * (availHeight - 1.0));
    const cx = offsetLeft + i * (barWidth + gapMm) + barWidth * 0.5;
    const cy = baselineY + lenY * 0.5;

    boxes.push({
      id: `bar-${i}`,
      layer: 'bar',
      label: `${datum.label}: ${datum.value}`,
      cx,
      cy,
      width: barWidth,
      depth: lenY,
      heightMm: barHeightZ,
      bevelMm: 0.4,
    });

    if (hasShortLabels) {
      // Compact Braille identifier under each bar that fits cleanly within bar pitch
      const barPitch = barWidth + gapMm;
      const preferred = (datum.brailleLabel ?? datum.label).trim();
      let encoded = preferred ? encodeBraille(preferred.slice(0, 2), { system: 'ueb', maxLineChars: 4 }) : null;
      if (!encoded || encoded.widthMm > barPitch - 2.8) {
        const fallbackLetter = String.fromCharCode(97 + (i % 26));
        encoded = encodeBraille(fallbackLetter, { system: 'ueb', maxLineChars: 4 });
      }
      const labelTopY = baselineY - 3.6;
      const labelOriginX = cx - encoded.widthMm * 0.5;
      brailleLabels.push(encoded);
      brailleDots.push(...placeBrailleBlock(encoded, labelOriginX, labelTopY, `bar-label-${i}`));
    }
  }
}

/**
 * Computes the exact deterministic 2D/3D spatial layout shared by both
 * `compileTactileModel()` and `auditTactileErgonomics()`.
 */
export function buildTactilePlan(config: TactileModelConfig): TactileLayoutPlan {
  const plateWidthMm = Math.max(40, config.plateWidthMm);
  const plateDepthMm = Math.max(40, config.plateDepthMm);
  const baseThicknessMm = Math.max(1.0, config.baseThicknessMm || DEFAULT_PLATE_SPECS.baseThicknessMm);
  const paddingMm = Math.max(4.0, config.paddingMm ?? 7.5);
  const brailleGapMm = config.brailleGapMm ?? 5.5;
  const orientationCornerCutMm =
    config.includeOrientationCut === false ? 0 : DEFAULT_PLATE_SPECS.orientationCornerCutMm;

  // Leave room on top-right for tactile orientation corner chamfer
  const headerAvailW = Math.max(18, plateWidthMm - paddingMm * 2 - orientationCornerCutMm);
  const maxLineChars = Math.max(6, Math.floor((headerAvailW - MARBURG_MEDIUM.dotSpacingMm - MARBURG_MEDIUM.dotDiameterMm) / MARBURG_MEDIUM.cellSpacingMm) + 1);

  const brailleTitle = encodeBraille(config.brailleLabel || config.titleEn, {
    system: config.brailleSystem ?? 'auto',
    maxLineChars,
  });

  const brailleTopY = plateDepthMm - paddingMm;
  const brailleOriginX = paddingMm;
  const brailleDots: PlacedBrailleDot[] = placeBrailleBlock(
    brailleTitle,
    brailleOriginX,
    brailleTopY,
    'title',
  );
  const brailleLabels: BrailleEncodingResult[] = [];

  const brailleBottomY = brailleTitle.dots.length > 0 ? brailleTopY - brailleTitle.heightMm : brailleTopY;
  const plotBox = {
    minX: paddingMm,
    maxX: plateWidthMm - paddingMm,
    minY: paddingMm,
    maxY: Math.max(paddingMm + 12, brailleBottomY - brailleGapMm),
  };

  const ridges: PlannedRidge[] = [];
  const boxes: PlannedBox[] = [];
  const spheres: PlannedSphere[] = [];
  const cylinders: PlannedCylinder[] = [];
  const warnings: string[] = [];

  switch (config.category) {
    case 'function':
      planFunctionMode(config, plotBox, baseThicknessMm, ridges, boxes, spheres, warnings);
      break;
    case 'geometry':
      planGeometryMode(config, plotBox, baseThicknessMm, ridges, spheres);
      break;
    case 'crystal':
      planCrystalMode(config, plotBox, baseThicknessMm, ridges, spheres, cylinders);
      break;
    case 'bar_chart':
      planBarChartMode(config, plotBox, ridges, boxes, brailleLabels, brailleDots);
      break;
  }

  return {
    config,
    plateWidthMm,
    plateDepthMm,
    baseThicknessMm,
    paddingMm,
    brailleGapMm,
    orientationCornerCutMm,
    plotBox,
    brailleTitle,
    brailleLabels,
    brailleDots,
    ridges,
    boxes,
    spheres,
    cylinders,
    warnings,
  };
}
