import { describe, expect, it } from 'vitest';
import { BarChartTactileConfig, CrystalTactileConfig, FunctionTactileConfig } from '../types';
import { auditTactileErgonomics, autoReflowConfig } from './ergonomicsAudit';

describe('8mm fingertip groove ergonomics audit and auto-reflow', () => {
  it('flags narrow bar spacing (< 2.5 mm) with exact coordinates and fixes via autoReflowConfig', () => {
    const crampedBar: BarChartTactileConfig = {
      category: 'bar_chart',
      titleZh: '过挤柱状图',
      titleEn: 'Cramped Bar Chart',
      brailleLabel: 'bars',
      plateWidthMm: 100,
      plateDepthMm: 90,
      baseThicknessMm: 2.0,
      bars: [
        { label: 'A', value: 10 },
        { label: 'B', value: 25 },
        { label: 'C', value: 40 },
        { label: 'D', value: 30 },
      ],
      barWidthMm: 14,
      barGapMm: 1.2, // < 2.5 mm!
    };

    const auditBefore = auditTactileErgonomics(crampedBar);
    expect(auditBefore.passed).toBe(false);
    expect(auditBefore.minClearanceMm).toBeLessThan(2.5);
    expect(auditBefore.issues.some((i) => i.kind === 'bar_spacing')).toBe(true);
    expect(auditBefore.issues[0].position.x).toBeGreaterThan(0);

    const reflowed = autoReflowConfig(crampedBar);
    expect(reflowed.changed).toBe(true);
    const auditAfter = auditTactileErgonomics(reflowed.config);
    expect(auditAfter.passed).toBe(true);
    expect(auditAfter.minClearanceMm).toBeGreaterThanOrEqual(2.5);
  });

  it('flags high-frequency oscillating curves with < 2.5 mm valleys and reflows safely', () => {
    const denseWave: FunctionTactileConfig = {
      category: 'function',
      titleZh: '过密高频波',
      titleEn: 'Dense Wave',
      brailleLabel: 'sin(10*x)',
      plateWidthMm: 95,
      plateDepthMm: 80,
      baseThicknessMm: 2.0,
      expression: 'sin(10*x)',
      xMin: -3.14,
      xMax: 3.14,
      yMin: -1.2,
      yMax: 1.2,
      samples: 220,
    };

    const auditBefore = auditTactileErgonomics(denseWave);
    expect(auditBefore.passed).toBe(false);
    expect(auditBefore.issues.some((i) => i.kind === 'groove_too_narrow')).toBe(true);

    const reflowed = autoReflowConfig(denseWave);
    expect(reflowed.changed).toBe(true);
    const auditAfter = auditTactileErgonomics(reflowed.config);
    expect(auditAfter.passed).toBe(true);
  });

  it('flags Braille header overlap when brailleGapMm is negative/cramped and repairs it', () => {
    const overlapCfg: FunctionTactileConfig = {
      category: 'function',
      titleZh: '盲文贴近曲线',
      titleEn: 'Cramped Braille',
      brailleLabel: 'y=sin(x) long header label',
      plateWidthMm: 100,
      plateDepthMm: 52,
      baseThicknessMm: 2.0,
      brailleGapMm: 0.5,
      expression: 'sin(x)',
      xMin: -3,
      xMax: 3,
      yMin: -1.2,
      yMax: 1.2,
    };

    const auditBefore = auditTactileErgonomics(overlapCfg);
    expect(auditBefore.passed).toBe(false);
    expect(auditBefore.issues.some((i) => i.kind === 'braille_clearance')).toBe(true);

    const reflowed = autoReflowConfig(overlapCfg);
    const auditAfter = auditTactileErgonomics(reflowed.config);
    expect(auditAfter.passed).toBe(true);
  });

  it('flags cramped non-bonded crystal atoms and fixes via autoReflowConfig', () => {
    const crampedFcc: CrystalTactileConfig = {
      category: 'crystal',
      titleZh: '过小FCC',
      titleEn: 'Tiny FCC',
      brailleLabel: 'FCC',
      plateWidthMm: 85,
      plateDepthMm: 80,
      baseThicknessMm: 2.0,
      structure: 'fcc',
      cellScaleMm: 22,
      atomRadiusScale: 1.35,
    };

    const auditBefore = auditTactileErgonomics(crampedFcc);
    expect(auditBefore.passed).toBe(false);
    expect(auditBefore.issues.some((i) => i.kind === 'crystal_clearance')).toBe(true);

    const reflowed = autoReflowConfig(crampedFcc);
    const auditAfter = auditTactileErgonomics(reflowed.config);
    expect(auditAfter.passed).toBe(true);
  });
});
