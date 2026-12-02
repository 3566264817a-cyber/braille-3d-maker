import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { TACTILE_PRESETS } from '../data/presets';
import { compileTactileModel } from '../geometry/tactileCompiler';
import {
  exportBinarySTL,
  exportThreeMF,
  generateExportBundle,
  validateTriangleMesh,
} from './meshExporter';

describe('tactileCompiler & meshExporter (Watertight STL, 3MF & 26 Presets)', () => {
  it('compiles all 4 STEM modes into strictly watertight meshes with zero NaNs', () => {
    const sampleIds = ['fn-sine-wave', 'geom-pythagoras', 'crys-bcc', 'bar-multiplication'];
    for (const id of sampleIds) {
      const preset = TACTILE_PRESETS.find((p) => p.id === id)!;
      expect(preset).toBeDefined();
      const compiled = compileTactileModel(preset.config);
      const report = validateTriangleMesh(compiled.combinedMesh);

      expect(report.hasNaN).toBe(false);
      expect(report.degenerateTriangles).toBe(0);
      expect(report.invalidIndices).toBe(0);
      expect(report.nonUnitNormals).toBe(0);
      expect(report.boundaryEdgeCount).toBe(0);
      expect(report.watertight).toBe(true);
      expect(report.signedVolumeMm3).toBeGreaterThan(1000);
      expect(report.valid).toBe(true);
    }
  });

  it('exports valid Binary .stl with exact 80-byte header, triangle count, and finite normals', () => {
    const preset = TACTILE_PRESETS[0];
    const model = compileTactileModel(preset.config);
    const stl = exportBinarySTL(model);

    expect(stl.byteLength).toBe(84 + model.combinedMesh.triangleCount * 50);
    const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength);
    const header = new TextDecoder().decode(stl.slice(0, 80));
    expect(header.startsWith('Braille3DMaker')).toBe(true);

    const triCount = view.getUint32(80, true);
    expect(triCount).toBe(model.combinedMesh.triangleCount);

    // Spot check normals and vertices across triangles for NaN and unit normal length
    for (let t = 0; t < triCount; t += Math.max(1, Math.floor(triCount / 200))) {
      const off = 84 + t * 50;
      const nx = view.getFloat32(off, true);
      const ny = view.getFloat32(off + 4, true);
      const nz = view.getFloat32(off + 8, true);
      const nLen = Math.hypot(nx, ny, nz);
      expect(Number.isFinite(nLen)).toBe(true);
      expect(nLen).toBeCloseTo(1.0, 4);

      for (let k = 12; k < 48; k += 4) {
        expect(Number.isFinite(view.getFloat32(off + k, true))).toBe(true);
      }
    }
  });

  it('exports valid OPC ZIP .3mf containing [Content_Types].xml, _rels/.rels, and 3D/3dmodel.model', () => {
    const preset = TACTILE_PRESETS.find((p) => p.id === 'crys-polymer-lamella')!;
    const model = compileTactileModel(preset.config);
    const threeMf = exportThreeMF(model);

    // ZIP local file header magic bytes: PK\x03\x04
    expect(threeMf[0]).toBe(0x50);
    expect(threeMf[1]).toBe(0x4b);

    const unzipped = unzipSync(threeMf);
    expect(Object.keys(unzipped)).toContain('[Content_Types].xml');
    expect(Object.keys(unzipped)).toContain('_rels/.rels');
    expect(Object.keys(unzipped)).toContain('3D/3dmodel.model');

    const contentTypes = strFromU8(unzipped['[Content_Types].xml']);
    expect(contentTypes).toContain('application/vnd.ms-package.3dmanufacturing-3dmodel+xml');

    const rels = strFromU8(unzipped['_rels/.rels']);
    expect(rels).toContain('/3D/3dmodel.model');

    const modelXml = strFromU8(unzipped['3D/3dmodel.model']);
    expect(modelXml).toContain('unit="millimeter"');
    expect(modelXml).toContain('<basematerials id="1">');
    expect(modelXml).toContain('<vertices>');
    expect(modelXml).toContain('<triangles>');
    expect(modelXml).toContain('<build>');
    expect(modelXml).not.toContain('NaN');
  });

  it('generates complete export bundle with single-extruder 2.0mm swap note and voice guide', () => {
    const model = compileTactileModel(TACTILE_PRESETS[0].config);
    const bundle = generateExportBundle(model);

    expect(bundle.validation.watertight).toBe(true);
    expect(bundle.filamentSwapNoteZh).toContain('2.00 mm');
    expect(bundle.filamentSwapNoteEn).toContain('2.00 mm');
    expect(bundle.audioScriptZh.length).toBeGreaterThan(40);
    expect(bundle.audioScriptEn.length).toBeGreaterThan(40);
    expect(bundle.guideMarkdown).toContain('Marburg Medium');
  });

  it('ships >= 24 built-in STEM presets that ALL pass Marburg, 8mm audit, and watertightness', () => {
    expect(TACTILE_PRESETS.length).toBeGreaterThanOrEqual(24);

    for (const preset of TACTILE_PRESETS) {
      const model = compileTactileModel(preset.config);
      expect(model.audit.marburgCompliant, `${preset.id} Marburg check`).toBe(true);
      expect(
        model.audit.passed,
        `${preset.id} ergonomics check: ${model.audit.issues.map((i) => i.messageEn).join('; ')}`,
      ).toBe(true);

      const meshReport = validateTriangleMesh(model.combinedMesh);
      expect(meshReport.watertight, `${preset.id} watertight: ${meshReport.errors.join('; ')}`).toBe(true);
      expect(meshReport.hasNaN, `${preset.id} NaN check`).toBe(false);
      expect(model.printEstimate.filamentGrams).toBeGreaterThan(5);
      expect(model.printEstimate.estimatedCostRmb).toBeGreaterThan(0);
    }
  });

  it('compiles comparison curves (secondaryExpression) and NaCl rock salt structure watertightly', () => {
    const dualCurve = compileTactileModel({
      category: 'function',
      titleZh: '正弦与余弦对比 & <演示>',
      titleEn: 'Sin & Cos <Compare>',
      brailleLabel: 'sin & cos',
      plateWidthMm: 145,
      plateDepthMm: 100,
      baseThicknessMm: 2.0,
      expression: 'sin(x)',
      secondaryExpression: 'cos(x)',
      xMin: -3.14,
      xMax: 3.14,
      yMin: -1.35,
      yMax: 1.35,
    });
    expect(validateTriangleMesh(dualCurve.combinedMesh).watertight).toBe(true);
    const threeMf = exportThreeMF(dualCurve);
    const xml = strFromU8(unzipSync(threeMf)['3D/3dmodel.model']);
    expect(xml).toContain('Sin &amp; Cos &lt;Compare&gt;');

    const nacl = compileTactileModel({
      category: 'crystal',
      titleZh: '氯化钠晶胞',
      titleEn: 'NaCl Rock Salt',
      brailleLabel: 'NaCl',
      plateWidthMm: 165,
      plateDepthMm: 145,
      baseThicknessMm: 2.0,
      structure: 'nacl',
      cellScaleMm: 56,
      atomRadiusScale: 0.85,
    });
    expect(validateTriangleMesh(nacl.combinedMesh).watertight).toBe(true);
    expect(nacl.audit.passed).toBe(true);
  });
});
