import { strToU8, zipSync } from 'fflate';
import {
  CompiledTactileModel,
  ExportBundleResult,
  MeshValidationReport,
  TriangleMesh,
} from '../types';
import { computeSignedVolumeMm3 } from '../geometry/tactileCompiler';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function quantizeVertexKey(x: number, y: number, z: number): string {
  return `${Math.round(x * 10000)},${Math.round(y * 10000)},${Math.round(z * 10000)}`;
}

/**
 * Validates triangle mesh integrity: zero NaN, valid indices, unit normals,
 * zero degenerate triangles, positive outward volume, and closed watertight edge pairing.
 */
export function validateTriangleMesh(mesh: TriangleMesh): MeshValidationReport {
  const errors: string[] = [];
  let hasNaN = false;
  let invalidIndices = 0;
  let nonUnitNormals = 0;
  let degenerateTriangles = 0;

  const { positions, normals, indices, vertexCount, triangleCount } = mesh;

  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i])) {
      hasNaN = true;
      break;
    }
  }
  for (let i = 0; i < normals.length; i++) {
    if (!Number.isFinite(normals[i])) {
      hasNaN = true;
      break;
    }
  }

  for (let v = 0; v < vertexCount; v++) {
    const k = v * 3;
    const len = Math.hypot(normals[k], normals[k + 1], normals[k + 2]);
    if (Math.abs(len - 1.0) > 0.05) {
      nonUnitNormals++;
    }
  }

  const edgeCounts = new Map<string, number>();

  for (let t = 0; t < triangleCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];

    if (i0 >= vertexCount || i1 >= vertexCount || i2 >= vertexCount) {
      invalidIndices++;
      continue;
    }

    const p0 = i0 * 3;
    const p1 = i1 * 3;
    const p2 = i2 * 3;

    const ax = positions[p0];
    const ay = positions[p0 + 1];
    const az = positions[p0 + 2];
    const bx = positions[p1];
    const by = positions[p1 + 1];
    const bz = positions[p1 + 2];
    const cx = positions[p2];
    const cy = positions[p2 + 1];
    const cz = positions[p2 + 2];

    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;

    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const doubleArea = Math.hypot(nx, ny, nz);

    if (!Number.isFinite(doubleArea) || doubleArea <= 1e-7) {
      degenerateTriangles++;
    }

    const k0 = quantizeVertexKey(ax, ay, az);
    const k1 = quantizeVertexKey(bx, by, bz);
    const k2 = quantizeVertexKey(cx, cy, cz);

    if (k0 === k1 || k1 === k2 || k2 === k0) {
      degenerateTriangles++;
      continue;
    }

    const edges: Array<[string, string]> = [
      [k0, k1],
      [k1, k2],
      [k2, k0],
    ];
    for (const [u, v] of edges) {
      const forward = `${u}->${v}`;
      edgeCounts.set(forward, (edgeCounts.get(forward) ?? 0) + 1);
    }
  }

  let boundaryEdgeCount = 0;
  for (const [edge, count] of edgeCounts.entries()) {
    const [u, v] = edge.split('->');
    const reverseCount = edgeCounts.get(`${v}->${u}`) ?? 0;
    if (count !== reverseCount) {
      boundaryEdgeCount += Math.abs(count - reverseCount);
    }
  }

  const signedVolumeMm3 = hasNaN ? 0 : computeSignedVolumeMm3(mesh);
  const watertight =
    !hasNaN &&
    triangleCount > 0 &&
    invalidIndices === 0 &&
    degenerateTriangles === 0 &&
    boundaryEdgeCount === 0 &&
    signedVolumeMm3 > 0;

  if (hasNaN) errors.push('Mesh contains NaN or Infinity coordinates');
  if (invalidIndices > 0) errors.push(`Mesh has ${invalidIndices} out-of-range vertex index references`);
  if (degenerateTriangles > 0) errors.push(`Mesh contains ${degenerateTriangles} degenerate triangles`);
  if (nonUnitNormals > 0) errors.push(`Mesh contains ${nonUnitNormals} non-unit vertex normals`);
  if (boundaryEdgeCount > 0) errors.push(`Mesh is not watertight (${boundaryEdgeCount} unpaired boundary half-edges)`);
  if (signedVolumeMm3 <= 0) errors.push(`Mesh signed volume must be positive, got ${signedVolumeMm3.toFixed(3)}`);

  return {
    valid: errors.length === 0,
    hasNaN,
    degenerateTriangles,
    invalidIndices,
    nonUnitNormals,
    boundaryEdgeCount,
    watertight,
    signedVolumeMm3: Number(signedVolumeMm3.toFixed(2)),
    errors,
  };
}

/**
 * Exports a compiled tactile model as a validated Binary .stl buffer.
 * Layout: 80-byte ASCII header + uint32 triangle count + 50 bytes per triangle.
 */
export function exportBinarySTL(model: CompiledTactileModel): Uint8Array {
  const mesh = model.combinedMesh;
  const triCount = mesh.triangleCount;
  const totalBytes = 84 + triCount * 50;
  const buffer = new ArrayBuffer(totalBytes);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  const headerText = `Braille3DMaker Watertight STL | ${model.config.titleEn} | Marburg Medium`;
  bytes.fill(0x20, 0, 80);
  for (let i = 0; i < Math.min(80, headerText.length); i++) {
    const code = headerText.charCodeAt(i);
    bytes[i] = code >= 32 && code <= 126 ? code : 0x20;
  }

  view.setUint32(80, triCount, true);

  const pos = mesh.positions;
  const idx = mesh.indices;

  for (let t = 0; t < triCount; t++) {
    const offset = 84 + t * 50;
    const i0 = idx[t * 3] * 3;
    const i1 = idx[t * 3 + 1] * 3;
    const i2 = idx[t * 3 + 2] * 3;

    const ax = pos[i0];
    const ay = pos[i0 + 1];
    const az = pos[i0 + 2];
    const bx = pos[i1];
    const by = pos[i1 + 1];
    const bz = pos[i1 + 2];
    const cx = pos[i2];
    const cy = pos[i2 + 1];
    const cz = pos[i2 + 2];

    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;

    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      nx /= len;
      ny /= len;
      nz /= len;
    } else {
      nx = 0;
      ny = 0;
      nz = 1;
    }

    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);

    view.setFloat32(offset + 12, ax, true);
    view.setFloat32(offset + 16, ay, true);
    view.setFloat32(offset + 20, az, true);

    view.setFloat32(offset + 24, bx, true);
    view.setFloat32(offset + 28, by, true);
    view.setFloat32(offset + 32, bz, true);

    view.setFloat32(offset + 36, cx, true);
    view.setFloat32(offset + 40, cy, true);
    view.setFloat32(offset + 44, cz, true);

    view.setUint16(offset + 48, 0, true);
  }

  return bytes;
}

function serializeMeshTo3mfObjectXml(
  objectId: number,
  name: string,
  materialGroupId: number,
  materialIndex: number,
  mesh: TriangleMesh,
): string {
  const vertexMap = new Map<string, number>();
  const verticesXml: string[] = [];
  const trianglesXml: string[] = [];
  const remappedIdx = new Uint32Array(mesh.vertexCount);

  for (let v = 0; v < mesh.vertexCount; v++) {
    const k = v * 3;
    const x = mesh.positions[k];
    const y = mesh.positions[k + 1];
    const z = mesh.positions[k + 2];
    const key = quantizeVertexKey(x, y, z);
    let mapped = vertexMap.get(key);
    if (mapped === undefined) {
      mapped = verticesXml.length;
      vertexMap.set(key, mapped);
      verticesXml.push(`<vertex x="${x.toFixed(4)}" y="${y.toFixed(4)}" z="${z.toFixed(4)}"/>`);
    }
    remappedIdx[v] = mapped;
  }

  for (let t = 0; t < mesh.triangleCount; t++) {
    const v1 = remappedIdx[mesh.indices[t * 3]];
    const v2 = remappedIdx[mesh.indices[t * 3 + 1]];
    const v3 = remappedIdx[mesh.indices[t * 3 + 2]];
    if (v1 !== v2 && v2 !== v3 && v3 !== v1) {
      trianglesXml.push(`<triangle v1="${v1}" v2="${v2}" v3="${v3}"/>`);
    }
  }

  return [
    `    <object id="${objectId}" name="${escapeXml(name)}" type="model" pid="${materialGroupId}" pindex="${materialIndex}">`,
    `      <mesh>`,
    `        <vertices>`,
    `          ${verticesXml.join('\n          ')}`,
    `        </vertices>`,
    `        <triangles>`,
    `          ${trianglesXml.join('\n          ')}`,
    `        </triangles>`,
    `      </mesh>`,
    `    </object>`,
  ].join('\n');
}

/**
 * Exports a standard OPC ZIP .3mf package containing:
 * - [Content_Types].xml
 * - _rels/.rels
 * - 3D/3dmodel.model (dual-material baseplate + tactile/Braille assembly)
 */
export function exportThreeMF(model: CompiledTactileModel): Uint8Array {
  const contentTypesXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>',
    '</Types>',
  ].join('\n');

  const relsXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2015/02/3dmodel"/>',
    '</Relationships>',
  ].join('\n');

  const objectsXml: string[] = [];
  const buildItemsXml: string[] = [];

  if (model.baseplateMesh.triangleCount > 0) {
    objectsXml.push(
      serializeMeshTo3mfObjectXml(2, 'Baseplate (Matte Black PLA)', 1, 0, model.baseplateMesh),
    );
    buildItemsXml.push('    <item objectid="2"/>');
  }

  if (model.tactileMesh.triangleCount > 0) {
    objectsXml.push(
      serializeMeshTo3mfObjectXml(3, 'Tactile & Marburg Braille (Ivory White PLA)', 1, 1, model.tactileMesh),
    );
    buildItemsXml.push('    <item objectid="3"/>');
  }

  const swapNote =
    `Single-extruder color swap at Z=${model.printEstimate.colorSwapHeightMm.toFixed(2)}mm ` +
    `(Layer ${model.printEstimate.swapLayerNumber + 1} @ ${model.printEstimate.recommendedLayerHeightMm.toFixed(2)}mm layer height).`;

  const modelXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    `  <metadata name="Title">${escapeXml(model.config.titleEn)}</metadata>`,
    `  <metadata name="Designer">Braille3DMaker (Marburg Medium Tactile Compiler)</metadata>`,
    `  <metadata name="Description">${escapeXml(swapNote)}</metadata>`,
    '  <resources>',
    '    <basematerials id="1">',
    '      <base name="Matte Black PLA (Baseplate)" displaycolor="#1D2029FF"/>',
    '      <base name="Ivory White PLA (Tactile &amp; Braille)" displaycolor="#F7F3EAFF"/>',
    '    </basematerials>',
    ...objectsXml,
    '  </resources>',
    '  <build>',
    ...buildItemsXml,
    '  </build>',
    '</model>',
  ].join('\n');

  return zipSync(
    {
      '[Content_Types].xml': strToU8(contentTypesXml),
      '_rels/.rels': strToU8(relsXml),
      '3D/3dmodel.model': strToU8(modelXml),
    },
    { level: 6 },
  );
}

/**
 * Generates the complete downloadable production bundle (STL, 3MF, print guide, audio script, validation).
 */
export function generateExportBundle(model: CompiledTactileModel): ExportBundleResult {
  const validation = validateTriangleMesh(model.combinedMesh);
  const stlBytes = exportBinarySTL(model);
  const threeMfBytes = exportThreeMF(model);

  const swapH = model.printEstimate.colorSwapHeightMm.toFixed(2);
  const swapLayer = model.printEstimate.swapLayerNumber;
  const filamentSwapNoteZh =
    `单喷头换料方案：0–${swapH} mm 用黑色 PLA 打印底板；在 Z = ${swapH} mm（第 ${swapLayer + 1} 层）暂停换为白色 PLA 打印凸起曲线与球顶盲文。`;
  const filamentSwapNoteEn =
    `Single-extruder filament swap: 0–${swapH} mm Black PLA baseplate; pause at Z = ${swapH} mm (Layer ${swapLayer + 1}) and swap to White PLA for tactile ridges & Braille domes.`;

  return {
    stlBytes,
    threeMfBytes,
    guideMarkdown: `${model.guideTextZh}\n\n---\n\n${model.guideTextEn}`,
    filamentSwapNoteZh,
    filamentSwapNoteEn,
    audioScriptZh: model.audioScriptZh,
    audioScriptEn: model.audioScriptEn,
    validation,
  };
}
