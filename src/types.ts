/**
 * Core contracts for Braille3DMaker (视障盲文 3D 教具生成器).
 * Strictly encodes international Marburg Medium tactile ergonomics and
 * defines the shared interface between the geometry kernel and accessible UI.
 */

export const MARBURG_MEDIUM = {
  /** Intra-cell center-to-center dot pitch (horizontal & vertical). */
  dotSpacingMm: 2.5,
  /** Center-to-center pitch between consecutive Braille cells. */
  cellSpacingMm: 6.0,
  /** Vertical baseline-to-baseline distance between Braille lines. */
  lineSpacingMm: 10.0,
  /** Spherical dome base diameter (smooth rounded cap, never sharp). */
  dotDiameterMm: 1.5,
  /** Spherical dome radius (half of dotDiameterMm). */
  dotRadiusMm: 0.75,
  /** Spherical dome protrusion height above the baseplate top surface. */
  dotHeightMm: 0.6,
  /** Minimum surface-to-surface groove clearance for an 8 mm fingertip pad. */
  minGrooveClearanceMm: 2.5,
  /** Reference adult/student fingertip contact pad width. */
  fingertipPadMm: 8.0,
} as const;

export const DEFAULT_PLATE_SPECS = {
  baseThicknessMm: 2.0,
  cornerRadiusMm: 4.0,
  edgeBevelMm: 0.5,
  orientationCornerCutMm: 6.5,
  curveRidgeHeightMm: 2.2,
  curveRidgeWidthMm: 2.2,
  axisRidgeHeightMm: 1.0,
  axisRidgeWidthMm: 1.4,
  barHeightMm: 2.2,
  geometryRidgeHeightMm: 2.0,
  geometryAuxRidgeHeightMm: 1.1,
} as const;

export type BrailleSystem = 'auto' | 'ueb' | 'nemeth' | 'zh_braille';

export interface BrailleCell {
  index: number;
  line: number;
  col: number;
  sourceToken: string;
  /** 1-based Braille dot indices (1..6). */
  dots: number[];
  /** 6-bit Unicode Braille mask (0..63). */
  mask: number;
  /** Unicode Braille Pattern character (U+2800..U+283F). */
  unicode: string;
  /** Local top-left origin X of this cell in mm. */
  xMm: number;
  /** Local top-left origin Y (downward from line 0 top) in mm. */
  yMm: number;
}

export interface BrailleDot2D {
  /** Local X center of dot relative to text block origin in mm. */
  xMm: number;
  /** Local Y center of dot downward from line 0 top in mm. */
  yMm: number;
  cellIndex: number;
  /** 1..6 */
  dotNumber: number;
  line: number;
  diameterMm: number;
  heightMm: number;
}

export interface BrailleEncodingResult {
  input: string;
  systemUsed: Exclude<BrailleSystem, 'auto'>;
  /** Human-readable transliteration / Pinyin / Nemeth breakdown. */
  transliteration: string;
  /** Unicode Braille string across lines (separated by '\n'). */
  unicodeBraille: string;
  cells: BrailleCell[];
  dots: BrailleDot2D[];
  widthMm: number;
  heightMm: number;
  lineCount: number;
  cellCount: number;
}

export type TactileCategory = 'function' | 'geometry' | 'crystal' | 'bar_chart';

export interface BaseTactileConfig {
  id?: string;
  titleZh: string;
  titleEn: string;
  /** Text embossed on the plate header in Marburg Medium Braille. */
  brailleLabel: string;
  brailleSystem?: BrailleSystem;
  /** Total plate width in mm (X axis). */
  plateWidthMm: number;
  /** Total plate depth/height in mm (Y axis). */
  plateDepthMm: number;
  /** Baseplate thickness in mm (Z axis, also single-extruder swap height). */
  baseThicknessMm: number;
  /** Override Braille dot height (defaults to MARBURG_MEDIUM.dotHeightMm = 0.6). */
  brailleHeightMm?: number;
  /** Primary tactile ridge height above the baseplate top surface in mm. */
  ridgeHeightMm?: number;
  /** Outer margin between plate edge and tactile features in mm. */
  paddingMm?: number;
  /** Clearance gap between Braille header block and graphic plot region in mm. */
  brailleGapMm?: number;
  /** Chamfer the top-right corner by ~6.5mm so blind readers orient the plate by touch. */
  includeOrientationCut?: boolean;
}

export interface FunctionTactileConfig extends BaseTactileConfig {
  category: 'function';
  /** Safe math expression in variable x (e.g. 'sin(x)', 'x^2', 'exp(-x^2)'). */
  expression: string;
  /** Optional comparison curve (rendered as tactile beaded/secondary ridge). */
  secondaryExpression?: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  autoY?: boolean;
  showAxes?: boolean;
  showGridTicks?: boolean;
  showExtremaMarkers?: boolean;
  samples?: number;
}

export type GeometryShapeKind =
  | 'pythagoras'
  | 'unit_circle'
  | 'golden_rectangle'
  | 'ellipse_foci'
  | 'inscribed_angle'
  | 'parabola_focus';

export interface GeometryTactileConfig extends BaseTactileConfig {
  category: 'geometry';
  shape: GeometryShapeKind;
  paramA?: number;
  paramB?: number;
  angleDeg?: number;
  showAreaTexture?: boolean;
  showAuxLines?: boolean;
}

export type CrystalStructureKind =
  | 'sc'
  | 'bcc'
  | 'fcc'
  | 'benzene'
  | 'polymer_lamella'
  | 'diamond_sp3'
  | 'graphene'
  | 'nacl';

export interface CrystalTactileConfig extends BaseTactileConfig {
  category: 'crystal';
  structure: CrystalStructureKind;
  cellScaleMm?: number;
  atomRadiusScale?: number;
  showUnitCellCage?: boolean;
  showFoldAnnotations?: boolean;
}

export interface BarChartDatum {
  label: string;
  brailleLabel?: string;
  value: number;
}

export interface BarChartTactileConfig extends BaseTactileConfig {
  category: 'bar_chart';
  bars: BarChartDatum[];
  unit?: string;
  yMax?: number;
  barWidthMm?: number;
  barGapMm?: number;
  showScaleTicks?: boolean;
}

export type TactileModelConfig =
  | FunctionTactileConfig
  | GeometryTactileConfig
  | CrystalTactileConfig
  | BarChartTactileConfig;

export type MeshLayerKind =
  | 'baseplate'
  | 'axis'
  | 'grid_tick'
  | 'curve'
  | 'secondary_curve'
  | 'geometry'
  | 'crystal_atom'
  | 'crystal_bond'
  | 'bar'
  | 'braille_dot';

export interface TriangleMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

export interface TaggedMeshPart {
  id: string;
  layer: MeshLayerKind;
  colorSlot: 'base' | 'tactile';
  label: string;
  mesh: TriangleMesh;
}

export interface ModelBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface PrintEstimate {
  volumeMm3: number;
  baseVolumeMm3: number;
  tactileVolumeMm3: number;
  filamentGrams: number;
  estimatedCostRmb: number;
  estimatedCostUsd: number;
  estimatedPrintMinutes: number;
  colorSwapHeightMm: number;
  recommendedLayerHeightMm: number;
  swapLayerNumber: number;
}

export type ErgonomicSeverity = 'critical' | 'warning';

export type ErgonomicIssueKind =
  | 'braille_clearance'
  | 'groove_too_narrow'
  | 'bar_spacing'
  | 'crystal_clearance'
  | 'border_clearance'
  | 'marburg_violation';

export interface ErgonomicIssue {
  id: string;
  severity: ErgonomicSeverity;
  kind: ErgonomicIssueKind;
  elementA: string;
  elementB: string;
  clearanceMm: number;
  requiredMm: number;
  /** Exact 3D location (mm) in plate coordinates for visual X-ray highlight. */
  position: { x: number; y: number; z: number };
  radiusMm: number;
  messageZh: string;
  messageEn: string;
}

export interface ErgonomicsAuditResult {
  passed: boolean;
  marburgCompliant: boolean;
  minClearanceMm: number;
  requiredMinClearanceMm: number;
  issueCount: number;
  criticalCount: number;
  issues: ErgonomicIssue[];
  summaryZh: string;
  summaryEn: string;
}

export interface AutoReflowResult {
  config: TactileModelConfig;
  changed: boolean;
  iterations: number;
  adjustmentsZh: string[];
  adjustmentsEn: string[];
}

export interface CompiledTactileModel {
  config: TactileModelConfig;
  brailleTitle: BrailleEncodingResult;
  brailleLabels: BrailleEncodingResult[];
  parts: TaggedMeshPart[];
  baseplateMesh: TriangleMesh;
  tactileMesh: TriangleMesh;
  combinedMesh: TriangleMesh;
  bounds: ModelBounds;
  printEstimate: PrintEstimate;
  audit: ErgonomicsAuditResult;
  warnings: string[];
  guideTextZh: string;
  guideTextEn: string;
  audioScriptZh: string;
  audioScriptEn: string;
}

export type GradeLevel = 'k12_elementary' | 'k12_middle' | 'k12_high' | 'university';

export interface TactilePreset {
  id: string;
  category: TactileCategory;
  gradeLevel: GradeLevel;
  tags: string[];
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  descriptionZh: string;
  descriptionEn: string;
  teachingTipZh: string;
  teachingTipEn: string;
  config: TactileModelConfig;
}

export interface MeshValidationReport {
  valid: boolean;
  hasNaN: boolean;
  degenerateTriangles: number;
  invalidIndices: number;
  nonUnitNormals: number;
  boundaryEdgeCount: number;
  watertight: boolean;
  signedVolumeMm3: number;
  errors: string[];
}

export interface ExportBundleResult {
  stlBytes: Uint8Array;
  threeMfBytes: Uint8Array;
  guideMarkdown: string;
  filamentSwapNoteZh: string;
  filamentSwapNoteEn: string;
  audioScriptZh: string;
  audioScriptEn: string;
  validation: MeshValidationReport;
}

export interface MathExpressionCheck {
  valid: boolean;
  normalized: string;
  errorZh?: string;
  errorEn?: string;
}
