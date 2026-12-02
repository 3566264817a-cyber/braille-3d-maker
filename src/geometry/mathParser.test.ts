import { describe, expect, it } from 'vitest';
import { compileSafeMathExpression, validateMathExpression } from './mathParser';

describe('safe math expression parser (zero eval)', () => {
  it('evaluates standard STEM expressions and implicit multiplication accurately', () => {
    expect(compileSafeMathExpression('sin(x)')(Math.PI / 2)).toBeCloseTo(1, 6);
    expect(compileSafeMathExpression('x^2')(3)).toBeCloseTo(9, 6);
    expect(compileSafeMathExpression('exp(-x^2)')(0)).toBeCloseTo(1, 6);
    expect(compileSafeMathExpression('exp(-x^2)')(1)).toBeCloseTo(Math.exp(-1), 6);
    expect(compileSafeMathExpression('cos(2x)')(Math.PI / 2)).toBeCloseTo(-1, 6);
    expect(compileSafeMathExpression('2x^2 - 3x + 1')(2)).toBeCloseTo(3, 6);
    expect(compileSafeMathExpression('y = 1/(1+exp(-x))')(0)).toBeCloseTo(0.5, 6);
  });

  it('blocks code injection payloads and dangerous identifiers', () => {
    const payloads = [
      'process.exit(1)',
      'eval("1+1")',
      'new Function("return 1")()',
      'globalThis.fetch("http://evil")',
      'window.alert(1)',
      'constructor.constructor("return 1")()',
      'x; alert(1)',
      '__proto__',
      'Math.sin(x)', // only whitelisted pure tokens allowed
      '"".toString()',
    ];
    for (const p of payloads) {
      const check = validateMathExpression(p);
      expect(check.valid).toBe(false);
      expect(() => compileSafeMathExpression(p)).toThrow();
    }
  });

  it('rejects empty, malformed, and overly deep expressions', () => {
    expect(validateMathExpression('').valid).toBe(false);
    expect(validateMathExpression('sin(').valid).toBe(false);
    expect(validateMathExpression('2 + * 3').valid).toBe(false);
    expect(validateMathExpression('('.repeat(80) + 'x' + ')'.repeat(80)).valid).toBe(false);
  });
});
