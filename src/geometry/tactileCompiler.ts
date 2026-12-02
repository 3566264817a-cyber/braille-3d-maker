import {
  CompiledTactileModel,
  DEFAULT_PLATE_SPECS,
  MARBURG_MEDIUM,
  MeshLayerKind,
  ModelBounds,
  PrintEstimate,
  TaggedMeshPart,
  TactileModelConfig,
  TriangleMesh,
} from '../types';
import { auditTactileErgonomics } from './ergonomicsAudit';
import { buildTactilePlan, TactileLayoutPlan } from './layoutPlan';
import {
  createBrailleDome,
  createRoundedBeveledPlate,
  createTactileCylinder,
  createTactilePrismBox,
  createTactileRidgePolyline,
  createTactileSphere,
  mergeMeshes,
} from './meshPrimitives';

export function computeMeshBounds(mesh: TriangleMesh): ModelBounds {
  const pos = mesh.positions;
  if (pos.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, widthMm: 0, depthMm: 0, heightMm: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  return {
    minX: Number(minX.toFixed(3)),
    maxX: Number(maxX.toFixed(3)),
    minY: Number(minY.toFixed(3)),
    maxY: Number(maxY.toFixed(3)),
    minZ: Number(minZ.toFixed(3)),
    maxZ: Number(maxZ.toFixed(3)),
    widthMm: Number((maxX - minX).toFixed(2)),
    depthMm: Number((maxY - minY).toFixed(2)),
    heightMm: Number((maxZ - minZ).toFixed(2)),
  };
}

export function computeSignedVolumeMm3(mesh: TriangleMesh): number {
  const pos = mesh.positions;
  const idx = mesh.indices;
  let vol6 = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;

    const ax = pos[a];
    const ay = pos[a + 1];
    const az = pos[a + 2];
    const bx = pos[b];
    const by = pos[b + 1];
    const bz = pos[b + 2];
    const cx = pos[c];
    const cy = pos[c + 1];
    const cz = pos[c + 2];

    vol6 +=
      ax * (by * cz - bz * cy) -
      ay * (bx * cz - bz * cx) +
      az * (bx * cy - by * cx);
  }
  return vol6 / 6.0;
}

function buildGuidesAndScripts(
  plan: TactileLayoutPlan,
  bounds: ModelBounds,
  estimate: PrintEstimate,
): { guideTextZh: string; guideTextEn: string; audioScriptZh: string; audioScriptEn: string } {
  const cfg = plan.config;
  const swapLayer = estimate.swapLayerNumber;
  const swapH = estimate.colorSwapHeightMm.toFixed(2);
  const totalH = bounds.heightMm.toFixed(2);
  const brailleUnicode = plan.brailleTitle.unicodeBraille.replace(/\n/g, ' / ');

  let contentDetailZh = '';
  let contentDetailEn = '';

  if (cfg.category === 'function') {
    contentDetailZh =
      `数学表达式 y = ${cfg.expression}，定义域 [${cfg.xMin}, ${cfg.xMax}]。` +
      `底板上较矮的横纵棱线（高 1.0 mm）为坐标轴与刻度，最高的主凸脊（高 ${(cfg.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.curveRidgeHeightMm).toFixed(1)} mm）为函数曲线。`;
    contentDetailEn =
      `Function y = ${cfg.expression} over [${cfg.xMin}, ${cfg.xMax}]. ` +
      `Lower ridges (1.0 mm) mark axes and ticks; the taller primary ridge (${(cfg.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.curveRidgeHeightMm).toFixed(1)} mm) traces the curve.`;
  } else if (cfg.category === 'geometry') {
    contentDetailZh =
      `几何模型（${cfg.titleZh}）：粗主棱线勾勒几何轮廓与投影线，圆顶标点标记关键顶点、圆心或焦点。`;
    contentDetailEn =
      `Geometry model (${cfg.titleEn}): primary ridges trace shapes and projections; raised dome beads mark vertices, centers, or foci.`;
  } else if (cfg.category === 'crystal') {
    contentDetailZh =
      `晶体与化学模型（${cfg.titleZh}）：球体按原子半径与空间高度分层立体凸起，圆柱棒表示化学键或晶胞棱边，下方均带免支撑打印立柱。`;
    contentDetailEn =
      `Crystal/chemical model (${cfg.titleEn}): elevated spheres represent atom sites at distinct heights; rods show bonds or unit cell edges with support-free pedestals.`;
  } else {
    const barSummaryZh = cfg.bars.map((b) => `${b.label}=${b.value}${cfg.unit ?? ''}`).join('，');
    const barSummaryEn = cfg.bars.map((b) => `${b.label}=${b.value}${cfg.unit ?? ''}`).join(', ');
    contentDetailZh =
      `无障碍触觉柱状图：从左到右共有 ${cfg.bars.length} 根实体柱体（${barSummaryZh}），底部带对应盲文短标签，左侧纵轴带有刻度标记。`;
    contentDetailEn =
      `Tactile bar chart with ${cfg.bars.length} bars (${barSummaryEn}), Braille tags along the bottom baseline, and left scale ticks.`;
  }

  const guideTextZh = [
    `# ${cfg.titleZh} (${cfg.titleEn}) — 3D 触觉教具打印与教学导览卡`,
    ``,
    `## 1. 教具尺寸与国际 Marburg Medium 盲文规格`,
    `- 成品尺寸：${bounds.widthMm} × ${bounds.depthMm} × ${bounds.heightMm} mm`,
    `- 盲文内容：「${plan.brailleTitle.input}」（点字：${brailleUnicode}，译码体系：${plan.brailleTitle.systemUsed}）`,
    `- 盲文规范：点距 ${MARBURG_MEDIUM.dotSpacingMm} mm / 字胞距 ${MARBURG_MEDIUM.cellSpacingMm} mm / 行距 ${MARBURG_MEDIUM.lineSpacingMm} mm / 圆球顶 Ø${MARBURG_MEDIUM.dotDiameterMm} mm × 高 ${MARBURG_MEDIUM.dotHeightMm} mm`,
    ``,
    `## 2. 单喷头双色换料打印指南（无需多色AMS，普通桌面打印机通用！）`,
    `- 推荐层高：${estimate.recommendedLayerHeightMm.toFixed(2)} mm（建议在 ${swapH} mm 以上开启可变层高 0.12 mm 让盲文球顶更温润圆滑）`,
    `- 0.00 – ${swapH} mm（第 1–${swapLayer} 层）：使用 **黑色/深灰哑光 PLA** 打印防滑底板`,
    `- **在 Z = ${swapH} mm（第 ${swapLayer + 1} 层开始前）插入 Pause / M600 暂停换料**`,
    `- ${swapH} – ${totalH} mm：换为 **象牙白 / 明黄 PLA** 打印盲文球顶与触觉凸起（高对比度同时照顾低视力学生）`,
    `- 预估耗材与成本：约 **${estimate.filamentGrams} g PLA**（材料成本约 **¥${estimate.estimatedCostRmb}**，打印耗时约 ${estimate.estimatedPrintMinutes} 分钟）`,
    ``,
    `## 3. 课堂触觉摸读动线`,
    `- 方向定位：先用手指触摸底板**右上角 45° 斜切缺口**确认教具正放方向。`,
    `- 盲文标题：左上角读取本教具的 Marburg 标准盲文名称。`,
    `- 核心结构：${contentDetailZh}`,
  ].join('\n');

  const guideTextEn = [
    `# ${cfg.titleEn} (${cfg.titleZh}) — 3D Tactile Print & Teaching Card`,
    ``,
    `## 1. Dimensions & Marburg Medium Braille Standard`,
    `- Dimensions: ${bounds.widthMm} × ${bounds.depthMm} × ${bounds.heightMm} mm`,
    `- Braille Title: "${plan.brailleTitle.input}" (${brailleUnicode}, system: ${plan.brailleTitle.systemUsed})`,
    `- Marburg Medium Spec: 2.5 mm dot pitch, 6.0 mm cell pitch, 10.0 mm line pitch, 1.5 mm smooth spherical dome × 0.6 mm height`,
    ``,
    `## 2. Single-Extruder Two-Color Filament Swap Guide`,
    `- Layer height: ${estimate.recommendedLayerHeightMm.toFixed(2)} mm (tip: use 0.12 mm adaptive layers above ${swapH} mm for silky Braille domes)`,
    `- 0.00 – ${swapH} mm (Layers 1–${swapLayer}): Matte Black PLA baseplate`,
    `- **Insert Pause / M600 color swap at Z = ${swapH} mm (before Layer ${swapLayer + 1})**`,
    `- ${swapH} – ${totalH} mm: Ivory White or High-Contrast Yellow PLA for Braille & tactile features`,
    `- Estimated filament: ~${estimate.filamentGrams} g PLA (~$${estimate.estimatedCostUsd} / ~¥${estimate.estimatedCostRmb}), ~${estimate.estimatedPrintMinutes} min`,
    ``,
    `## 3. Tactile Exploration Guide`,
    `- Orientation: Locate the 45-degree chamfer cut at the top-right corner to verify upright orientation.`,
    `- Header: Read the Marburg Medium Braille title along the top-left margin.`,
    `- Main diagram: ${contentDetailEn}`,
  ].join('\n');

  const audioScriptZh =
    `正在为你导览触觉教具：${cfg.titleZh}。` +
    `请先用右手触摸底板右上角的斜切缺口，确认教具已经朝上摆正。` +
    `底板左上角刻有国际标准圆顶盲文标题：${cfg.brailleLabel}。` +
    `向下移动指腹即可摸到主图区：${contentDetailZh}` +
    `整块教具尺寸为 ${bounds.widthMm} 乘 ${bounds.depthMm} 毫米，预估打印耗材仅 ${estimate.filamentGrams} 克，成本约 ${estimate.estimatedCostRmb} 元人民币。`;

  const audioScriptEn =
    `Audio guide for tactile model: ${cfg.titleEn}. ` +
    `First locate the top-right chamfered corner notch with your fingertips to confirm the plate is upright. ` +
    `Along the top-left header is the Marburg Medium Braille title: ${cfg.brailleLabel}. ` +
    `${contentDetailEn} ` +
    `Plate size is ${bounds.widthMm} by ${bounds.depthMm} millimeters, using about ${estimate.filamentGrams} grams of PLA.`;

  return { guideTextZh, guideTextEn, audioScriptZh, audioScriptEn };
}

/**
 * Compiles any TactileModelConfig (function, geometry, crystal, bar_chart)
 * into watertight 3D triangle meshes, Marburg Braille domes, print estimates,
 * 8mm fingertip ergonomics audit results, and teaching/audio scripts.
 */
export function compileTactileModel(config: TactileModelConfig): CompiledTactileModel {
  const plan = buildTactilePlan(config);
  const embed = 0.1;
  const zBaseTop = plan.baseThicknessMm;
  const zBottom = zBaseTop - embed;

  const baseplateMesh = createRoundedBeveledPlate(
    plan.plateWidthMm,
    plan.plateDepthMm,
    plan.baseThicknessMm,
    DEFAULT_PLATE_SPECS.cornerRadiusMm,
    DEFAULT_PLATE_SPECS.edgeBevelMm,
    plan.orientationCornerCutMm,
  );

  const layerBuckets = new Map<MeshLayerKind, TriangleMesh[]>();
  const pushToBucket = (layer: MeshLayerKind, mesh: TriangleMesh) => {
    if (mesh.triangleCount === 0) return;
    const arr = layerBuckets.get(layer) ?? [];
    arr.push(mesh);
    layerBuckets.set(layer, arr);
  };

  for (const ridge of plan.ridges) {
    const mesh = createTactileRidgePolyline(
      ridge.points,
      zBottom,
      zBaseTop + ridge.heightMm,
      ridge.widthMm,
      ridge.addEndPosts ?? true,
    );
    pushToBucket(ridge.layer, mesh);
  }

  for (const box of plan.boxes) {
    const mesh = createTactilePrismBox(
      box.cx,
      box.cy,
      box.width,
      box.depth,
      zBottom,
      zBaseTop + box.heightMm,
      box.bevelMm,
      0.5,
    );
    pushToBucket(box.layer, mesh);
  }

  for (const sp of plan.spheres) {
    const mesh = createTactileSphere(sp.x, sp.y, sp.zCenter, sp.radius, 16, 10);
    pushToBucket(sp.layer, mesh);
    if (sp.withSupportPedestal && sp.zCenter > zBaseTop + 0.3) {
      // Support-free pedestal column connecting elevated atom solidly into baseplate
      const pedRadius = Math.max(0.9, sp.radius * 0.44);
      const pedestal = createTactileCylinder(
        { x: sp.x, y: sp.y, z: zBottom },
        { x: sp.x, y: sp.y, z: sp.zCenter },
        pedRadius,
        12,
      );
      pushToBucket('crystal_bond', pedestal);
    }
  }

  for (const cyl of plan.cylinders) {
    const mesh = createTactileCylinder(cyl.p1, cyl.p2, cyl.radius, 12);
    pushToBucket(cyl.layer, mesh);
  }

  const brailleH = config.brailleHeightMm ?? MARBURG_MEDIUM.dotHeightMm;
  for (const dot of plan.brailleDots) {
    const dome = createBrailleDome(
      dot.plateX,
      dot.plateY,
      zBaseTop,
      dot.diameterMm,
      brailleH,
      12,
      5,
      embed,
    );
    pushToBucket('braille_dot', dome);
  }

  const parts: TaggedMeshPart[] = [
    {
      id: 'part-baseplate',
      layer: 'baseplate',
      colorSlot: 'base',
      label: 'Beveled Baseplate (Black PLA)',
      mesh: baseplateMesh,
    },
  ];

  const tactileMeshes: TriangleMesh[] = [];
  const orderedLayers: MeshLayerKind[] = [
    'axis',
    'grid_tick',
    'geometry',
    'crystal_bond',
    'crystal_atom',
    'bar',
    'curve',
    'secondary_curve',
    'braille_dot',
  ];

  for (const layer of orderedLayers) {
    const list = layerBuckets.get(layer);
    if (!list || list.length === 0) continue;
    const merged = mergeMeshes(list);
    tactileMeshes.push(merged);
    parts.push({
      id: `part-${layer}`,
      layer,
      colorSlot: 'tactile',
      label: layer,
      mesh: merged,
    });
  }

  const tactileMesh = mergeMeshes(tactileMeshes);
  const combinedMesh = mergeMeshes([baseplateMesh, tactileMesh]);
  const bounds = computeMeshBounds(combinedMesh);

  const baseVolumeMm3 = Math.max(0, computeSignedVolumeMm3(baseplateMesh));
  const tactileVolumeMm3 = Math.max(0, computeSignedVolumeMm3(tactileMesh));
  const volumeMm3 = baseVolumeMm3 + tactileVolumeMm3;

  // Typical PLA 25% gyroid infill + 4 top/bottom solid shells yields ~0.78 effective volume fraction
  const effectiveVolumeCm3 = (volumeMm3 * 0.78) / 1000;
  const filamentGrams = Number((effectiveVolumeCm3 * 1.24).toFixed(1));
  const estimatedCostRmb = Number(Math.max(0.5, filamentGrams * 0.075).toFixed(2));
  const estimatedCostUsd = Number(Math.max(0.08, filamentGrams * 0.019).toFixed(2));
  const recommendedLayerHeightMm = 0.2;
  const swapLayerNumber = Math.max(1, Math.round(zBaseTop / recommendedLayerHeightMm));
  const estimatedPrintMinutes = Math.max(12, Math.round(filamentGrams * 2.2));

  const printEstimate: PrintEstimate = {
    volumeMm3: Number(volumeMm3.toFixed(1)),
    baseVolumeMm3: Number(baseVolumeMm3.toFixed(1)),
    tactileVolumeMm3: Number(tactileVolumeMm3.toFixed(1)),
    filamentGrams,
    estimatedCostRmb,
    estimatedCostUsd,
    estimatedPrintMinutes,
    colorSwapHeightMm: Number(zBaseTop.toFixed(2)),
    recommendedLayerHeightMm,
    swapLayerNumber,
  };

  const audit = auditTactileErgonomics(config, plan);
  const scripts = buildGuidesAndScripts(plan, bounds, printEstimate);

  return {
    config,
    brailleTitle: plan.brailleTitle,
    brailleLabels: plan.brailleLabels,
    parts,
    baseplateMesh,
    tactileMesh,
    combinedMesh,
    bounds,
    printEstimate,
    audit,
    warnings: plan.warnings,
    ...scripts,
  };
}
