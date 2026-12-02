import { Plus, Trash2 } from 'lucide-react';
import type {
  BrailleSystem,
  CrystalStructureKind,
  GeometryShapeKind,
  MathExpressionCheck,
  TactileModelConfig,
} from '../types';
import { DEFAULT_PLATE_SPECS } from '../types';
import type { I18nStrings, Locale } from './i18n';

interface ParameterInspectorProps {
  config: TactileModelConfig;
  exprCheck: MathExpressionCheck | null;
  secondaryExprCheck: MathExpressionCheck | null;
  onChange: (next: TactileModelConfig) => void;
  locale: Locale;
  t: I18nStrings;
}

const QUICK_EXPRESSIONS = [
  { expr: 'sin(x)', label: 'sin(x)' },
  { expr: 'x^2 - 1', label: 'x² - 1' },
  { expr: 'exp(-x^2)', label: 'e^(-x²)' },
  { expr: 'cos(2*x)', label: 'cos(2x)' },
  { expr: 'abs(x)', label: '|x|' },
  { expr: '0.25*x^3 - x', label: '¼x³ - x' },
];

const GEOMETRY_OPTIONS: Array<{ value: GeometryShapeKind; zh: string; en: string }> = [
  { value: 'pythagoras', zh: '勾股定理直角三角形 (a²+b²=c²)', en: 'Pythagorean Right Triangle' },
  { value: 'unit_circle', zh: '单位圆与正弦/余弦投影', en: 'Unit Circle & Sin/Cos Projection' },
  { value: 'golden_rectangle', zh: '黄金矩形与斐波那契螺旋', en: 'Golden Rectangle & Spiral' },
  { value: 'ellipse_foci', zh: '椭圆与双焦点反射轨迹', en: 'Ellipse & Dual Foci' },
  { value: 'inscribed_angle', zh: '圆周角与圆心角定理', en: 'Inscribed & Central Angle' },
  { value: 'parabola_focus', zh: '抛物线焦点与准线', en: 'Parabola Focus & Directrix' },
];

const CRYSTAL_OPTIONS: Array<{ value: CrystalStructureKind; zh: string; en: string }> = [
  { value: 'sc', zh: '简单立方晶胞 (SC)', en: 'Simple Cubic (SC)' },
  { value: 'bcc', zh: '体心立方晶胞 (BCC · α-Fe)', en: 'Body-Centered Cubic (BCC)' },
  { value: 'fcc', zh: '面心立方晶胞 (FCC · Cu/Al)', en: 'Face-Centered Cubic (FCC)' },
  { value: 'benzene', zh: '苯环共轭骨架 (C₆H₆)', en: 'Benzene Conjugated Ring (C6H6)' },
  { value: 'polymer_lamella', zh: '高分子折叠链片晶', en: 'Polymer Chain-Folded Lamella' },
  { value: 'diamond_sp3', zh: '金刚石 sp³ 四面体骨架', en: 'Diamond sp3 Tetrahedral' },
  { value: 'graphene', zh: '石墨烯蜂窝六元环片层', en: 'Graphene Honeycomb Sheet' },
  { value: 'nacl', zh: '氯化钠离子晶体 (NaCl)', en: 'Sodium Chloride Lattice (NaCl)' },
];

const BRAILLE_SYSTEMS: Array<{ value: BrailleSystem; zh: string; en: string }> = [
  { value: 'auto', zh: '自动识别', en: 'Auto' },
  { value: 'ueb', zh: 'UEB 英文盲文', en: 'UEB English' },
  { value: 'nemeth', zh: 'Nemeth 数学盲文', en: 'Nemeth Math' },
  { value: 'zh_braille', zh: '中文盲文转写', en: 'Chinese Braille' },
];

export function ParameterInspector({
  config,
  exprCheck,
  secondaryExprCheck,
  onChange,
  locale,
  t,
}: ParameterInspectorProps) {
  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    color: 'var(--text-primary)',
    border: '1.5px solid var(--border-subtle)',
  };

  return (
    <section
      aria-label={t.inspectorHeading}
      className="surface-card rounded-2xl p-4 flex flex-col gap-4"
    >
      <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
        {t.inspectorHeading}
      </h2>

      {/* Universal Braille Label + System */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="braille-label-input"
            className="text-xs font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            {t.brailleTextLabel}
          </label>
          <select
            aria-label={locale === 'zh' ? '盲文编码体制' : 'Braille encoding system'}
            value={config.brailleSystem ?? 'auto'}
            onChange={(e) =>
              onChange({
                ...config,
                brailleSystem: e.target.value as BrailleSystem,
              })
            }
            className="text-xs font-semibold rounded-lg px-2 py-1"
            style={inputStyle}
          >
            {BRAILLE_SYSTEMS.map((s) => (
              <option key={s.value} value={s.value}>
                {s[locale]}
              </option>
            ))}
          </select>
        </div>
        <input
          id="braille-label-input"
          type="text"
          value={config.brailleLabel}
          onChange={(e) => onChange({ ...config, brailleLabel: e.target.value })}
          aria-describedby="braille-label-hint"
          className="w-full px-3 py-2 rounded-xl text-sm font-mono font-semibold"
          style={inputStyle}
        />
        <p id="braille-label-hint" className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.brailleTextHint}
        </p>
      </div>

      {/* Category-specific controls */}
      {config.category === 'function' && (
        <div className="flex flex-col gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <label
              htmlFor="math-expr-input"
              className="block text-xs font-bold mb-1"
              style={{ color: 'var(--text-primary)' }}
            >
              {t.functionExprLabel}
            </label>
            <input
              id="math-expr-input"
              type="text"
              value={config.expression}
              onChange={(e) => onChange({ ...config, expression: e.target.value })}
              aria-invalid={exprCheck ? !exprCheck.valid : false}
              aria-describedby="math-expr-hint"
              className="w-full px-3 py-2 rounded-xl text-sm font-mono font-bold"
              style={{
                ...inputStyle,
                borderColor:
                  exprCheck && !exprCheck.valid
                    ? 'var(--accent-danger)'
                    : 'var(--border-subtle)',
              }}
            />
            {exprCheck && !exprCheck.valid && (
              <p
                role="alert"
                className="text-xs font-semibold mt-1"
                style={{ color: 'var(--accent-danger)' }}
              >
                {locale === 'zh' ? exprCheck.errorZh : exprCheck.errorEn}
              </p>
            )}
            <p id="math-expr-hint" className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
              {t.functionExprHint}
            </p>
            {/* Quick formula chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_EXPRESSIONS.map((item) => (
                <button
                  key={item.expr}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...config,
                      expression: item.expr,
                      brailleLabel: `y=${item.expr}`,
                    })
                  }
                  aria-label={`${locale === 'zh' ? '填入公式' : 'Use formula'} ${item.expr}`}
                  className="px-2 py-1 rounded-lg text-xs font-mono font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      config.expression === item.expr
                        ? 'var(--accent-primary)'
                        : 'var(--bg-subtle)',
                    color:
                      config.expression === item.expr
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-primary)',
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional secondary comparison expression */}
          <div>
            <label
              htmlFor="secondary-expr-input"
              className="block text-xs font-bold mb-1"
              style={{ color: 'var(--text-primary)' }}
            >
              {locale === 'zh'
                ? '对比虚点曲线（可选，如 cos(x)）'
                : 'Comparison Curve (Optional, e.g. cos(x))'}
            </label>
            <input
              id="secondary-expr-input"
              type="text"
              value={config.secondaryExpression ?? ''}
              onChange={(e) =>
                onChange({
                  ...config,
                  secondaryExpression: e.target.value.trim() ? e.target.value : undefined,
                })
              }
              placeholder={locale === 'zh' ? '留空则只显示主曲线' : 'Leave blank for single curve'}
              aria-invalid={secondaryExprCheck ? !secondaryExprCheck.valid : false}
              className="w-full px-3 py-1.5 rounded-xl text-xs font-mono"
              style={inputStyle}
            />
            {secondaryExprCheck && !secondaryExprCheck.valid && (
              <p role="alert" className="text-xs mt-1" style={{ color: 'var(--accent-danger)' }}>
                {locale === 'zh' ? secondaryExprCheck.errorZh : secondaryExprCheck.errorEn}
              </p>
            )}
          </div>

          {/* Domain X min / X max */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="xmin-input"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                X min
              </label>
              <input
                id="xmin-input"
                type="number"
                step="0.5"
                value={config.xMin}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val < config.xMax) {
                    onChange({ ...config, xMin: val });
                  }
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-sm font-mono"
                style={inputStyle}
              />
            </div>
            <div>
              <label
                htmlFor="xmax-input"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                X max
              </label>
              <input
                id="xmax-input"
                type="number"
                step="0.5"
                value={config.xMax}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > config.xMin) {
                    onChange({ ...config, xMax: val });
                  }
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-sm font-mono"
                style={inputStyle}
              />
            </div>
          </div>

          {/* Function Checkboxes */}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showAxes ?? true}
                onChange={(e) => onChange({ ...config, showAxes: e.target.checked })}
              />
              <span>{t.showAxesLabel}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showGridTicks ?? true}
                onChange={(e) => onChange({ ...config, showGridTicks: e.target.checked })}
              />
              <span>{t.showTicksLabel}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showExtremaMarkers ?? true}
                onChange={(e) =>
                  onChange({ ...config, showExtremaMarkers: e.target.checked })
                }
              />
              <span>{locale === 'zh' ? '极值圆点标记' : 'Extrema Dots'}</span>
            </label>
          </div>
        </div>
      )}

      {config.category === 'geometry' && (
        <div className="flex flex-col gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <label
              htmlFor="geom-shape-select"
              className="block text-xs font-bold mb-1"
              style={{ color: 'var(--text-primary)' }}
            >
              {t.geometryTypeLabel}
            </label>
            <select
              id="geom-shape-select"
              value={config.shape}
              onChange={(e) =>
                onChange({ ...config, shape: e.target.value as GeometryShapeKind })
              }
              className="w-full px-3 py-2 rounded-xl text-sm font-semibold"
              style={inputStyle}
            >
              {GEOMETRY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt[locale]}
                </option>
              ))}
            </select>
          </div>

          {(config.shape === 'unit_circle' || config.shape === 'inscribed_angle') && (
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <label htmlFor="geom-angle-slider">
                  {locale === 'zh' ? '演示角度' : 'Demonstration Angle'}
                </label>
                <span className="font-mono">{Math.round(config.angleDeg ?? 45)}°</span>
              </div>
              <input
                id="geom-angle-slider"
                type="range"
                min={15}
                max={150}
                step={5}
                value={config.angleDeg ?? 45}
                onChange={(e) => onChange({ ...config, angleDeg: Number(e.target.value) })}
                className="w-full tactile-slider"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showAuxLines ?? true}
                onChange={(e) => onChange({ ...config, showAuxLines: e.target.checked })}
              />
              <span>{locale === 'zh' ? '显示辅助构造线' : 'Auxiliary Lines'}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showAreaTexture ?? false}
                onChange={(e) => onChange({ ...config, showAreaTexture: e.target.checked })}
              />
              <span>{locale === 'zh' ? '面积触觉纹理点' : 'Area Tactile Texture'}</span>
            </label>
          </div>
        </div>
      )}

      {config.category === 'crystal' && (
        <div className="flex flex-col gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <label
              htmlFor="crystal-kind-select"
              className="block text-xs font-bold mb-1"
              style={{ color: 'var(--text-primary)' }}
            >
              {t.crystalTypeLabel}
            </label>
            <select
              id="crystal-kind-select"
              value={config.structure}
              onChange={(e) =>
                onChange({
                  ...config,
                  structure: e.target.value as CrystalStructureKind,
                })
              }
              className="w-full px-3 py-2 rounded-xl text-sm font-semibold"
              style={inputStyle}
            >
              {CRYSTAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt[locale]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <label htmlFor="crystal-atom-scale">
                {locale === 'zh' ? '原子球体大小倍率' : 'Atom Sphere Scale'}
              </label>
              <span className="font-mono">{(config.atomRadiusScale ?? 1.0).toFixed(2)}×</span>
            </div>
            <input
              id="crystal-atom-scale"
              type="range"
              min={0.7}
              max={1.35}
              step={0.05}
              value={config.atomRadiusScale ?? 1.0}
              onChange={(e) =>
                onChange({ ...config, atomRadiusScale: Number(e.target.value) })
              }
              className="w-full tactile-slider"
            />
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showUnitCellCage ?? true}
                onChange={(e) =>
                  onChange({ ...config, showUnitCellCage: e.target.checked })
                }
              />
              <span>{locale === 'zh' ? '显示晶胞棱架 / 骨架键' : 'Unit Cell Cage / Bonds'}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showFoldAnnotations ?? true}
                onChange={(e) =>
                  onChange({ ...config, showFoldAnnotations: e.target.checked })
                }
              />
              <span>{locale === 'zh' ? '折叠 / 特征触觉节点' : 'Feature Nodes'}</span>
            </label>
          </div>
        </div>
      )}

      {config.category === 'bar_chart' && (
        <div className="flex flex-col gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {t.barDataLabel}
            </span>
            <button
              type="button"
              disabled={config.bars.length >= 8}
              onClick={() =>
                onChange({
                  ...config,
                  bars: [
                    ...config.bars,
                    {
                      label: `D${config.bars.length + 1}`,
                      brailleLabel: `${config.bars.length + 1}`,
                      value: 50,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-text)',
              }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.barAddLabel}</span>
            </button>
          </div>

          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {config.bars.map((bar, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={bar.label}
                  aria-label={`${t.barNamePlaceholder} ${idx + 1}`}
                  placeholder={t.barNamePlaceholder}
                  onChange={(e) => {
                    const nextBars = config.bars.map((b, i) =>
                      i === idx
                        ? { ...b, label: e.target.value, brailleLabel: e.target.value.slice(0, 3) }
                        : b,
                    );
                    onChange({ ...config, bars: nextBars });
                  }}
                  className="w-24 px-2 py-1 rounded-lg text-xs font-semibold"
                  style={inputStyle}
                />
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={1}
                  value={bar.value}
                  aria-label={`${bar.label} value`}
                  onChange={(e) => {
                    const num = Math.max(0, Number(e.target.value) || 0);
                    const nextBars = config.bars.map((b, i) =>
                      i === idx ? { ...b, value: num } : b,
                    );
                    onChange({ ...config, bars: nextBars });
                  }}
                  className="flex-1 px-2 py-1 rounded-lg text-xs font-mono font-bold"
                  style={inputStyle}
                />
                <button
                  type="button"
                  disabled={config.bars.length <= 2}
                  aria-label={`${t.barRemoveLabel} ${bar.label}`}
                  onClick={() =>
                    onChange({
                      ...config,
                      bars: config.bars.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1.5 rounded-lg cursor-pointer disabled:opacity-35"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--accent-danger)',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <label htmlFor="bar-gap-slider">
                {locale === 'zh' ? '柱间指尖沟槽间隙 (mm)' : 'Bar Groove Gap (mm)'}
              </label>
              <span className="font-mono">{(config.barGapMm ?? 6).toFixed(1)} mm</span>
            </div>
            <input
              id="bar-gap-slider"
              type="range"
              min={1.5}
              max={12}
              step={0.5}
              value={config.barGapMm ?? 6}
              onChange={(e) => onChange({ ...config, barGapMm: Number(e.target.value) })}
              className="w-full tactile-slider"
            />
          </div>
        </div>
      )}

      {/* Physical Plate Geometry Sliders */}
      <div className="flex flex-col gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <label htmlFor="plate-width-slider">{t.plateWidthLabel}</label>
              <span className="font-mono">{config.plateWidthMm}mm</span>
            </div>
            <input
              id="plate-width-slider"
              type="range"
              min={90}
              max={200}
              step={5}
              value={config.plateWidthMm}
              onChange={(e) =>
                onChange({ ...config, plateWidthMm: Number(e.target.value) })
              }
              className="w-full tactile-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <label htmlFor="plate-depth-slider">{t.plateHeightLabel}</label>
              <span className="font-mono">{config.plateDepthMm}mm</span>
            </div>
            <input
              id="plate-depth-slider"
              type="range"
              min={70}
              max={160}
              step={5}
              value={config.plateDepthMm}
              onChange={(e) =>
                onChange({ ...config, plateDepthMm: Number(e.target.value) })
              }
              className="w-full tactile-slider"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <label htmlFor="base-thick-slider">
                {locale === 'zh' ? '底板/换料层 (mm)' : 'Base / Swap (mm)'}
              </label>
              <span className="font-mono">{config.baseThicknessMm.toFixed(1)}mm</span>
            </div>
            <input
              id="base-thick-slider"
              type="range"
              min={1.4}
              max={3.6}
              step={0.2}
              value={config.baseThicknessMm}
              onChange={(e) =>
                onChange({ ...config, baseThicknessMm: Number(e.target.value) })
              }
              className="w-full tactile-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <label htmlFor="ridge-height-slider">{t.reliefHeightLabel}</label>
              <span className="font-mono">
                {(config.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.curveRidgeHeightMm).toFixed(1)}mm
              </span>
            </div>
            <input
              id="ridge-height-slider"
              type="range"
              min={1.2}
              max={4.0}
              step={0.2}
              value={config.ridgeHeightMm ?? DEFAULT_PLATE_SPECS.curveRidgeHeightMm}
              onChange={(e) =>
                onChange({ ...config, ridgeHeightMm: Number(e.target.value) })
              }
              className="w-full tactile-slider"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={config.includeOrientationCut ?? true}
            onChange={(e) =>
              onChange({ ...config, includeOrientationCut: e.target.checked })
            }
          />
          <span>
            {locale === 'zh'
              ? '右上角 6.5mm 触觉定位切角（盲人摸角即辨正反方向）'
              : 'Top-right 6.5mm tactile orientation corner chamfer'}
          </span>
        </label>
      </div>
    </section>
  );
}
