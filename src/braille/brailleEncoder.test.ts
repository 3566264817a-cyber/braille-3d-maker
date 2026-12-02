import { describe, expect, it } from 'vitest';
import { MARBURG_MEDIUM } from '../types';
import { encodeBraille, validateMarburgSpacing } from './brailleEncoder';

describe('brailleEncoder (Marburg Medium Standard)', () => {
  it('enforces exact international Marburg Medium dot, cell, and line pitches', () => {
    const res = encodeBraille('ab\ncd', { system: 'ueb' });
    // Cell 0 = 'a' (dot 1), Cell 1 = 'b' (dots 1,2), Line 1 Cell 0 = 'c' (dots 1,4), Cell 1 = 'd' (dots 1,4,5)
    const dotA1 = res.dots.find((d) => d.line === 0 && d.cellIndex === 0 && d.dotNumber === 1)!;
    const dotB1 = res.dots.find((d) => d.line === 0 && d.cellIndex === 1 && d.dotNumber === 1)!;
    const dotB2 = res.dots.find((d) => d.line === 0 && d.cellIndex === 1 && d.dotNumber === 2)!;
    const dotC1 = res.dots.find((d) => d.line === 1 && d.cellIndex === 2 && d.dotNumber === 1)!;
    const dotC4 = res.dots.find((d) => d.line === 1 && d.cellIndex === 2 && d.dotNumber === 4)!;

    expect(dotB2.yMm - dotB1.yMm).toBeCloseTo(MARBURG_MEDIUM.dotSpacingMm, 5); // 2.5 mm
    expect(dotC4.xMm - dotC1.xMm).toBeCloseTo(MARBURG_MEDIUM.dotSpacingMm, 5); // 2.5 mm
    expect(dotB1.xMm - dotA1.xMm).toBeCloseTo(MARBURG_MEDIUM.cellSpacingMm, 5); // 6.0 mm
    expect(dotC1.yMm - dotA1.yMm).toBeCloseTo(MARBURG_MEDIUM.lineSpacingMm, 5); // 10.0 mm
    expect(dotA1.diameterMm).toBeCloseTo(1.5, 5);
    expect(dotA1.heightMm).toBeCloseTo(0.6, 5);

    const check = validateMarburgSpacing(res);
    expect(check.compliant).toBe(true);
    expect(check.minDotPitchMm).toBeGreaterThanOrEqual(2.5 - 1e-4);
    expect(check.minCellPitchMm).toBeGreaterThanOrEqual(6.0 - 1e-4);
    expect(check.minLinePitchMm).toBeGreaterThanOrEqual(10.0 - 1e-4);
  });

  it('encodes English UEB text with capital and numeric indicators', () => {
    const res = encodeBraille('Hi 2026', { system: 'ueb' });
    expect(res.systemUsed).toBe('ueb');
    expect(res.cells[0].dots).toEqual([6]); // Capital indicator for H
    expect(res.cells[1].dots).toEqual([1, 2, 5]); // h
    expect(res.cells[2].dots).toEqual([2, 4]); // i
    expect(res.cells[3].dots).toEqual([]); // space
    expect(res.cells[4].dots).toEqual([3, 4, 5, 6]); // number sign
    expect(res.cells[5].dots).toEqual([1, 2]); // 2
    expect(validateMarburgSpacing(res).compliant).toBe(true);
  });

  it('encodes Nemeth mathematical symbols (+ - = x y ^ 2 sin cos π ())', () => {
    const res = encodeBraille('y=sin(x)+cos(π)-x^2', { system: 'nemeth' });
    expect(res.systemUsed).toBe('nemeth');
    // '=' in Nemeth is [4,6] [1,3]
    expect(res.cells.some((c) => c.sourceToken === '=' && c.dots.join(',') === '1,3')).toBe(true);
    // '+' is [3,4,6]
    expect(res.cells.some((c) => c.sourceToken === '+' && c.dots.join(',') === '3,4,6')).toBe(true);
    // '-' is [3,6]
    expect(res.cells.some((c) => c.sourceToken === '-' && c.dots.join(',') === '3,6')).toBe(true);
    // '(' is [1,2,3,5,6], ')' is [2,3,4,5,6]
    expect(res.cells.some((c) => c.sourceToken === '(' && c.dots.join(',') === '1,2,3,5,6')).toBe(true);
    expect(res.cells.some((c) => c.sourceToken === ')' && c.dots.join(',') === '2,3,4,5,6')).toBe(true);
    // '^' is [4,5], superscript '2' in Nemeth is [2,3]
    expect(res.cells.some((c) => c.sourceToken === '^' && c.dots.join(',') === '4,5')).toBe(true);
    expect(res.cells.some((c) => c.sourceToken === '2' && c.dots.join(',') === '2,3')).toBe(true);
    // π uses Greek indicator [4,6] + p [1,2,3,4]
    expect(res.cells.some((c) => c.sourceToken === 'π' && c.dots.join(',') === '1,2,3,4')).toBe(true);
    expect(validateMarburgSpacing(res).compliant).toBe(true);
  });

  it('encodes Chinese STEM titles and mixed Chinese + math into GB/T 15720 Braille', () => {
    const res = encodeBraille('勾股定理');
    expect(res.systemUsed).toBe('zh_braille');
    expect(res.transliteration).toContain('gou');
    expect(res.transliteration).toContain('ding');
    expect(res.dots.length).toBeGreaterThan(8);
    expect(validateMarburgSpacing(res).compliant).toBe(true);

    const mixed = encodeBraille('苯环 C6H6');
    expect(mixed.systemUsed).toBe('zh_braille');
    expect(mixed.cellCount).toBeGreaterThan(6);
    expect(validateMarburgSpacing(mixed).compliant).toBe(true);
  });

  it('wraps long Braille titles onto new Marburg lines cleanly', () => {
    const res = encodeBraille('unit circle sine projection', { maxLineChars: 12 });
    expect(res.lineCount).toBeGreaterThanOrEqual(2);
    expect(validateMarburgSpacing(res).compliant).toBe(true);
  });
});
