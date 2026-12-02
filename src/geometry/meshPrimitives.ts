import { TriangleMesh } from '../types';

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Accumulates triangles and computes smooth/valid vertex normals.
 * All builders using this class produce closed, outward-oriented meshes.
 */
export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly idx: number[] = [];

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  addVertex(x: number, y: number, z: number): number {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new Error(`Non-finite vertex coordinate: (${x}, ${y}, ${z})`);
    }
    const id = this.pos.length / 3;
    this.pos.push(x, y, z);
    return id;
  }

  addTri(a: number, b: number, c: number): void {
    if (a === b || b === c || c === a) return;
    this.idx.push(a, b, c);
  }

  appendMesh(mesh: TriangleMesh): void {
    const offset = this.vertexCount;
    for (let i = 0; i < mesh.positions.length; i++) {
      this.pos.push(mesh.positions[i]);
    }
    for (let i = 0; i < mesh.indices.length; i++) {
      this.idx.push(mesh.indices[i] + offset);
    }
  }

  build(): TriangleMesh {
    const vCount = this.pos.length / 3;
    const positions = new Float32Array(this.pos);
    const indices = new Uint32Array(this.idx);
    const normals = new Float32Array(this.pos.length);

    for (let i = 0; i < indices.length; i += 3) {
      const i0 = indices[i] * 3;
      const i1 = indices[i + 1] * 3;
      const i2 = indices[i + 2] * 3;

      const ax = positions[i0];
      const ay = positions[i0 + 1];
      const az = positions[i0 + 2];

      const abx = positions[i1] - ax;
      const aby = positions[i1 + 1] - ay;
      const abz = positions[i1 + 2] - az;

      const acx = positions[i2] - ax;
      const acy = positions[i2 + 1] - ay;
      const acz = positions[i2 + 2] - az;

      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;

      normals[i0] += nx;
      normals[i0 + 1] += ny;
      normals[i0 + 2] += nz;

      normals[i1] += nx;
      normals[i1 + 1] += ny;
      normals[i1 + 2] += nz;

      normals[i2] += nx;
      normals[i2 + 1] += ny;
      normals[i2 + 2] += nz;
    }

    for (let v = 0; v < vCount; v++) {
      const k = v * 3;
      const nx = normals[k];
      const ny = normals[k + 1];
      const nz = normals[k + 2];
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-12) {
        normals[k] = nx / len;
        normals[k + 1] = ny / len;
        normals[k + 2] = nz / len;
      } else {
        normals[k] = 0;
        normals[k + 1] = 0;
        normals[k + 2] = 1;
      }
    }

    return {
      positions,
      normals,
      indices,
      vertexCount: vCount,
      triangleCount: indices.length / 3,
    };
  }
}

export function mergeMeshes(meshes: TriangleMesh[]): TriangleMesh {
  const builder = new MeshBuilder();
  for (const m of meshes) {
    if (m.triangleCount > 0) {
      builder.appendMesh(m);
    }
  }
  return builder.build();
}

/**
 * Generates a CCW 2D perimeter for a rounded rectangle with an optional
 * top-right tactile orientation corner cut (accessibility standard).
 */
export function buildRoundedPlateContour(
  width: number,
  depth: number,
  cornerRadius: number,
  orientationCornerCutMm: number,
  arcSegs = 5,
): Point2D[] {
  const r = Math.min(cornerRadius, width * 0.2, depth * 0.2);
  const cut = Math.min(Math.max(0, orientationCornerCutMm), width * 0.25, depth * 0.25);
  const pts: Point2D[] = [];

  const pushArc = (cx: number, cy: number, startAngle: number, endAngle: number) => {
    for (let i = 0; i <= arcSegs; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / arcSegs;
      pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  };

  // Bottom-left corner (pi .. 1.5pi)
  pushArc(r, r, Math.PI, Math.PI * 1.5);
  // Bottom-right corner (1.5pi .. 2pi)
  pushArc(width - r, r, Math.PI * 1.5, Math.PI * 2);

  // Top-right corner: tactile 45-degree chamfer cut or rounded arc
  if (cut > 0.5) {
    pts.push({ x: width, y: depth - cut });
    pts.push({ x: width - cut, y: depth });
  } else {
    pushArc(width - r, depth - r, 0, Math.PI * 0.5);
  }

  // Top-left corner (0.5pi .. pi)
  pushArc(r, depth - r, Math.PI * 0.5, Math.PI);

  return deduplicateContour(pts);
}

function deduplicateContour(pts: Point2D[]): Point2D[] {
  const clean: Point2D[] = [];
  for (const p of pts) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1e-4) {
      clean.push(p);
    }
  }
  if (clean.length > 2) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 1e-4) {
      clean.pop();
    }
  }
  return clean;
}

/**
 * Extrudes any convex CCW 2D contour from zBottom to zTop with a smooth top bevel.
 * Produces a strictly closed manifold solid.
 */
export function createBeveledContourSolid(
  contourCCW: Point2D[],
  zBottom: number,
  zTop: number,
  bevelMm: number,
): TriangleMesh {
  const pts = deduplicateContour(contourCCW);
  const n = pts.length;
  if (n < 3) {
    throw new Error('Contour must have at least 3 distinct points');
  }

  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= n;
  cy /= n;

  const height = Math.max(0.1, zTop - zBottom);
  const bevel = Math.min(Math.max(0, bevelMm), height * 0.45);
  const zBevelStart = zTop - bevel;

  // Inset contour along vertex-averaged inward normals for crisp chamfer
  const insetPts: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const e1x = curr.x - prev.x;
    const e1y = curr.y - prev.y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    // Inward normal of CCW edge is (-ey, ex)
    const n1x = -e1y / l1;
    const n1y = e1x / l1;

    const e2x = next.x - curr.x;
    const e2y = next.y - curr.y;
    const l2 = Math.hypot(e2x, e2y) || 1;
    const n2x = -e2y / l2;
    const n2y = e2x / l2;

    let nx = n1x + n2x;
    let ny = n1y + n2y;
    const nLen = Math.hypot(nx, ny);
    if (nLen > 1e-6) {
      nx /= nLen;
      ny /= nLen;
    } else {
      nx = n1x;
      ny = n1y;
    }
    const cosHalf = Math.max(0.45, nx * n1x + ny * n1y);
    const dist = Math.min(bevel / cosHalf, Math.hypot(cx - curr.x, cy - curr.y) * 0.35);
    insetPts.push({ x: curr.x + nx * dist, y: curr.y + ny * dist });
  }

  const mb = new MeshBuilder();

  // Separate bottom cap vertices for crisp flat downward normal
  const botCenter = mb.addVertex(cx, cy, zBottom);
  const botCapRing = pts.map((p) => mb.addVertex(p.x, p.y, zBottom));

  // Side walls (ring0 at zBottom, ring1 at zBevelStart, ring2 inset at zTop)
  const ring0 = pts.map((p) => mb.addVertex(p.x, p.y, zBottom));
  const ring1 = pts.map((p) => mb.addVertex(p.x, p.y, zBevelStart));
  const ring2 = insetPts.map((p) => mb.addVertex(p.x, p.y, zTop));

  // Separate top cap vertices for crisp flat upward normal
  const topCenter = mb.addVertex(cx, cy, zTop);
  const topCapRing = insetPts.map((p) => mb.addVertex(p.x, p.y, zTop));

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;

    // Bottom cap (normal -Z)
    mb.addTri(botCenter, botCapRing[next], botCapRing[i]);

    // Vertical wall
    mb.addTri(ring0[i], ring0[next], ring1[next]);
    mb.addTri(ring0[i], ring1[next], ring1[i]);

    // Top bevel chamfer
    if (bevel > 1e-4) {
      mb.addTri(ring1[i], ring1[next], ring2[next]);
      mb.addTri(ring1[i], ring2[next], ring2[i]);
    }

    // Top cap (normal +Z)
    mb.addTri(topCenter, topCapRing[i], topCapRing[next]);
  }

  return mb.build();
}

export function createRoundedBeveledPlate(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius = 4.0,
  bevelSize = 0.5,
  orientationCornerCutMm = 6.5,
): TriangleMesh {
  const contour = buildRoundedPlateContour(width, depth, cornerRadius, orientationCornerCutMm, 5);
  return createBeveledContourSolid(contour, 0, thickness, bevelSize);
}

export function createTactilePrismBox(
  cx: number,
  cy: number,
  width: number,
  depth: number,
  zBottom: number,
  zTop: number,
  bevelMm = 0.3,
  cornerRadiusMm = 0.5,
): TriangleMesh {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(cornerRadiusMm, hw * 0.35, hd * 0.35);

  const contour: Point2D[] =
    r > 0.1
      ? [
          { x: cx - hw + r, y: cy - hd },
          { x: cx + hw - r, y: cy - hd },
          { x: cx + hw, y: cy - hd + r },
          { x: cx + hw, y: cy + hd - r },
          { x: cx + hw - r, y: cy + hd },
          { x: cx - hw + r, y: cy + hd },
          { x: cx - hw, y: cy + hd - r },
          { x: cx - hw, y: cy - hd + r },
        ]
      : [
          { x: cx - hw, y: cy - hd },
          { x: cx + hw, y: cy - hd },
          { x: cx + hw, y: cy + hd },
          { x: cx - hw, y: cy + hd },
        ];

  return createBeveledContourSolid(contour, zBottom, zTop, bevelMm);
}

/**
 * Creates a smooth Marburg Medium spherical-cap Braille dome.
 * Base sits slightly embedded at zPlateTop - embedDepth, while the tactile dome
 * rises cleanly from zPlateTop to zPlateTop + height with diameter at zPlateTop.
 */
export function createBrailleDome(
  cx: number,
  cy: number,
  zPlateTop: number,
  diameter = 1.5,
  height = 0.6,
  radialSegs = 12,
  ringSegs = 5,
  embedDepth = 0.08,
): TriangleMesh {
  const r = diameter * 0.5;
  const h = height;
  const zSkirt = zPlateTop - embedDepth;

  // Spherical cap radius R = (r^2 + h^2) / (2h)
  const capRadius = (r * r + h * h) / (2 * h);
  const sphereCenterZ = zPlateTop + h - capRadius;
  const phiMax = Math.asin(Math.min(0.9999, r / capRadius));

  const mb = new MeshBuilder();
  const botCenter = mb.addVertex(cx, cy, zSkirt);
  const skirtRing: number[] = [];
  const domeRings: number[][] = [];

  for (let s = 0; s < radialSegs; s++) {
    const theta = (Math.PI * 2 * s) / radialSegs;
    skirtRing.push(mb.addVertex(cx + r * Math.cos(theta), cy + r * Math.sin(theta), zSkirt));
  }

  for (let ringIdx = 0; ringIdx < ringSegs; ringIdx++) {
    const t = ringIdx / ringSegs;
    const phi = phiMax * (1 - t);
    const ringR = ringIdx === 0 ? r : capRadius * Math.sin(phi);
    const ringZ = ringIdx === 0 ? zPlateTop : sphereCenterZ + capRadius * Math.cos(phi);
    const ring: number[] = [];
    for (let s = 0; s < radialSegs; s++) {
      const theta = (Math.PI * 2 * s) / radialSegs;
      ring.push(mb.addVertex(cx + ringR * Math.cos(theta), cy + ringR * Math.sin(theta), ringZ));
    }
    domeRings.push(ring);
  }

  const apex = mb.addVertex(cx, cy, zPlateTop + h);

  // Bottom cap & skirt
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs;
    mb.addTri(botCenter, skirtRing[next], skirtRing[s]);
    mb.addTri(skirtRing[s], skirtRing[next], domeRings[0][next]);
    mb.addTri(skirtRing[s], domeRings[0][next], domeRings[0][s]);
  }

  // Spherical cap bands
  for (let rIdx = 0; rIdx < domeRings.length - 1; rIdx++) {
    const a = domeRings[rIdx];
    const b = domeRings[rIdx + 1];
    for (let s = 0; s < radialSegs; s++) {
      const next = (s + 1) % radialSegs;
      mb.addTri(a[s], a[next], b[next]);
      mb.addTri(a[s], b[next], b[s]);
    }
  }

  // Apex fan
  const topRing = domeRings[domeRings.length - 1];
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs;
    mb.addTri(topRing[s], topRing[next], apex);
  }

  return mb.build();
}

/**
 * Watertight UV sphere for crystal atoms and tactile anchor beads.
 */
export function createTactileSphere(
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  segs = 16,
  rings = 10,
): TriangleMesh {
  const mb = new MeshBuilder();
  const south = mb.addVertex(cx, cy, cz - radius);
  const latRings: number[][] = [];

  for (let r = 1; r < rings; r++) {
    const phi = Math.PI * (1 - r / rings); // pi -> 0 (south to north)
    const ringZ = cz + radius * Math.cos(phi);
    const ringR = radius * Math.sin(phi);
    const ring: number[] = [];
    for (let s = 0; s < segs; s++) {
      const theta = (Math.PI * 2 * s) / segs;
      ring.push(mb.addVertex(cx + ringR * Math.cos(theta), cy + ringR * Math.sin(theta), ringZ));
    }
    latRings.push(ring);
  }

  const north = mb.addVertex(cx, cy, cz + radius);

  const first = latRings[0];
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    mb.addTri(south, first[next], first[s]);
  }

  for (let r = 0; r < latRings.length - 1; r++) {
    const a = latRings[r];
    const b = latRings[r + 1];
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      mb.addTri(a[s], a[next], b[next]);
      mb.addTri(a[s], b[next], b[s]);
    }
  }

  const last = latRings[latRings.length - 1];
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    mb.addTri(last[s], last[next], north);
  }

  return mb.build();
}

/**
 * Watertight closed cylinder between any two 3D points p1 and p2.
 */
export function createTactileCylinder(
  p1: Point3D,
  p2: Point3D,
  radius: number,
  segs = 12,
): TriangleMesh {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dz = p2.z - p1.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) {
    return createTactileSphere(p1.x, p1.y, p1.z, radius, segs, 6);
  }

  const wx = dx / len;
  const wy = dy / len;
  const wz = dz / len;

  // Pick non-parallel axis to build orthonormal basis (u, v, w)
  const refX = Math.abs(wz) < 0.9 ? 0 : 1;
  const refY = 0;
  const refZ = Math.abs(wz) < 0.9 ? 1 : 0;

  let ux = refY * wz - refZ * wy;
  let uy = refZ * wx - refX * wz;
  let uz = refX * wy - refY * wx;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = wy * uz - wz * uy;
  const vy = wz * ux - wx * uz;
  const vz = wx * uy - wy * ux;

  const mb = new MeshBuilder();
  const c1 = mb.addVertex(p1.x, p1.y, p1.z);
  const c2 = mb.addVertex(p2.x, p2.y, p2.z);

  const ring1: number[] = [];
  const ring2: number[] = [];

  for (let s = 0; s < segs; s++) {
    const a = (Math.PI * 2 * s) / segs;
    const ca = Math.cos(a) * radius;
    const sa = Math.sin(a) * radius;
    const ox = ca * ux + sa * vx;
    const oy = ca * uy + sa * vy;
    const oz = ca * uz + sa * vz;
    ring1.push(mb.addVertex(p1.x + ox, p1.y + oy, p1.z + oz));
    ring2.push(mb.addVertex(p2.x + ox, p2.y + oy, p2.z + oz));
  }

  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    mb.addTri(c1, ring1[next], ring1[s]);
    mb.addTri(ring1[s], ring1[next], ring2[next]);
    mb.addTri(ring1[s], ring2[next], ring2[s]);
    mb.addTri(c2, ring2[s], ring2[next]);
  }

  return mb.build();
}

/**
 * Watertight vertical rounded post with domed cap (used for smooth joints & ticks).
 */
export function createRoundedPost(
  cx: number,
  cy: number,
  zBottom: number,
  zTop: number,
  radius: number,
  segs = 12,
): TriangleMesh {
  const capH = Math.min(radius * 0.55, Math.max(0.15, (zTop - zBottom) * 0.3));
  const zCylinderTop = Math.max(zBottom + 0.05, zTop - capH);
  const mb = new MeshBuilder();

  const botCenter = mb.addVertex(cx, cy, zBottom);
  const rBot: number[] = [];
  const rMid: number[] = [];
  const rShoulder: number[] = [];

  for (let s = 0; s < segs; s++) {
    const a = (Math.PI * 2 * s) / segs;
    const c = Math.cos(a);
    const si = Math.sin(a);
    rBot.push(mb.addVertex(cx + radius * c, cy + radius * si, zBottom));
    rMid.push(mb.addVertex(cx + radius * c, cy + radius * si, zCylinderTop));
    rShoulder.push(mb.addVertex(cx + radius * 0.55 * c, cy + radius * 0.55 * si, zTop - capH * 0.2));
  }

  const apex = mb.addVertex(cx, cy, zTop);

  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    mb.addTri(botCenter, rBot[next], rBot[s]);
    mb.addTri(rBot[s], rBot[next], rMid[next]);
    mb.addTri(rBot[s], rMid[next], rMid[s]);
    mb.addTri(rMid[s], rMid[next], rShoulder[next]);
    mb.addTri(rMid[s], rShoulder[next], rShoulder[s]);
    mb.addTri(rShoulder[s], rShoulder[next], apex);
  }

  return mb.build();
}

/**
 * Splits a 2D polyline at sharp bends (> ~42 deg) and sweeps each smooth
 * piece into a closed rounded-arch tactile ridge, placing rounded joints at corners.
 */
export function createTactileRidgePolyline(
  rawPoints: Point2D[],
  zBottom: number,
  zTop: number,
  baseWidth: number,
  addEndPosts = true,
): TriangleMesh {
  // Filter duplicate consecutive points
  const pts: Point2D[] = [];
  for (const p of rawPoints) {
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.05) {
      pts.push(p);
    }
  }
  if (pts.length === 0) {
    return new MeshBuilder().build();
  }
  if (pts.length === 1) {
    return createRoundedPost(pts[0].x, pts[0].y, zBottom, zTop, baseWidth * 0.5);
  }

  // Split into smooth sub-polylines wherever turn angle exceeds ~42 deg
  const segments: Point2D[][] = [];
  const cornerPosts: Point2D[] = [];
  let current: Point2D[] = [pts[0]];

  for (let i = 1; i < pts.length - 1; i++) {
    const pPrev = pts[i - 1];
    const pCurr = pts[i];
    const pNext = pts[i + 1];

    const d1x = pCurr.x - pPrev.x;
    const d1y = pCurr.y - pPrev.y;
    const l1 = Math.hypot(d1x, d1y) || 1;

    const d2x = pNext.x - pCurr.x;
    const d2y = pNext.y - pCurr.y;
    const l2 = Math.hypot(d2x, d2y) || 1;

    const dot = (d1x * d2x + d1y * d2y) / (l1 * l2);
    current.push(pCurr);
    if (dot < 0.74) {
      segments.push(current);
      cornerPosts.push(pCurr);
      current = [pCurr];
    }
  }
  current.push(pts[pts.length - 1]);
  segments.push(current);

  const mb = new MeshBuilder();
  for (const seg of segments) {
    if (seg.length >= 2) {
      mb.appendMesh(sweepSmoothRidge(seg, zBottom, zTop, baseWidth));
    }
  }

  if (addEndPosts) {
    const postRadius = baseWidth * 0.5;
    mb.appendMesh(createRoundedPost(pts[0].x, pts[0].y, zBottom, zTop, postRadius));
    const last = pts[pts.length - 1];
    if (Math.hypot(last.x - pts[0].x, last.y - pts[0].y) > 0.2) {
      mb.appendMesh(createRoundedPost(last.x, last.y, zBottom, zTop, postRadius));
    }
    for (const cp of cornerPosts) {
      mb.appendMesh(createRoundedPost(cp.x, cp.y, zBottom, zTop, postRadius));
    }
  }

  return mb.build();
}

function sweepSmoothRidge(
  pts: Point2D[],
  zBottom: number,
  zTop: number,
  baseWidth: number,
): TriangleMesh {
  const n = pts.length;
  const h = Math.max(0.2, zTop - zBottom);
  const hwBase = baseWidth * 0.5;
  const hwMid = hwBase * 0.82;
  const hwTop = hwBase * 0.36;
  const zMid = zBottom + h * 0.55;
  const zShoulder = zBottom + h * 0.9;

  // 7-point rounded-arch cross section in (u, z) where +u is left normal (-ty, tx)
  const profile: Array<[number, number]> = [
    [-hwBase, zBottom],
    [-hwMid, zMid],
    [-hwTop, zShoulder],
    [0, zTop],
    [hwTop, zShoulder],
    [hwMid, zMid],
    [hwBase, zBottom],
  ];
  const pLen = profile.length;

  const mb = new MeshBuilder();
  const stations: number[][] = [];
  const cZ = (zBottom + zTop) * 0.5;

  for (let i = 0; i < n; i++) {
    let tx = 0;
    let ty = 0;

    if (i === 0) {
      tx = pts[1].x - pts[0].x;
      ty = pts[1].y - pts[0].y;
    } else if (i === n - 1) {
      tx = pts[n - 1].x - pts[n - 2].x;
      ty = pts[n - 1].y - pts[n - 2].y;
    } else {
      const dx1 = pts[i].x - pts[i - 1].x;
      const dy1 = pts[i].y - pts[i - 1].y;
      const l1 = Math.hypot(dx1, dy1) || 1;
      const dx2 = pts[i + 1].x - pts[i].x;
      const dy2 = pts[i + 1].y - pts[i].y;
      const l2 = Math.hypot(dx2, dy2) || 1;
      tx = dx1 / l1 + dx2 / l2;
      ty = dy1 / l1 + dy2 / l2;
    }

    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;

    // Left normal (-ty, tx)
    const nx = -ty;
    const ny = tx;

    // Miter scale clamp so tight bends never self-intersect
    let miterScale = 1.0;
    if (i > 0 && i < n - 1) {
      const dx1 = pts[i].x - pts[i - 1].x;
      const dy1 = pts[i].y - pts[i - 1].y;
      const l1 = Math.hypot(dx1, dy1) || 1;
      const n1x = -dy1 / l1;
      const n1y = dx1 / l1;
      const cosHalf = Math.max(0.55, nx * n1x + ny * n1y);
      miterScale = Math.min(1.5, 1 / cosHalf);
    }

    const ring: number[] = [];
    for (const [u, z] of profile) {
      const su = u * miterScale;
      ring.push(mb.addVertex(pts[i].x + nx * su, pts[i].y + ny * su, z));
    }
    stations.push(ring);
  }

  // Sweep side quads along polyline
  for (let i = 0; i < n - 1; i++) {
    const sA = stations[i];
    const sB = stations[i + 1];
    for (let k = 0; k < pLen; k++) {
      const next = (k + 1) % pLen;
      mb.addTri(sA[k], sB[k], sB[next]);
      mb.addTri(sA[k], sB[next], sA[next]);
    }
  }

  // Start cap (normal -t)
  const startCenter = mb.addVertex(pts[0].x, pts[0].y, cZ);
  const s0 = stations[0];
  for (let k = 0; k < pLen; k++) {
    const next = (k + 1) % pLen;
    mb.addTri(startCenter, s0[k], s0[next]);
  }

  // End cap (normal +t)
  const endCenter = mb.addVertex(pts[n - 1].x, pts[n - 1].y, cZ);
  const sLast = stations[n - 1];
  for (let k = 0; k < pLen; k++) {
    const next = (k + 1) % pLen;
    mb.addTri(endCenter, sLast[next], sLast[k]);
  }

  return mb.build();
}
