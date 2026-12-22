import { describe, expect, it } from 'vitest';
import {
  normalizeMathInput,
  solveOfflineMath,
} from '../offlineMathSolver';
import { SolverError } from '../../types/solver';

describe('normalizeMathInput', () => {
  it('normalizes Unicode math operators and strips solve prefixes', () => {
    expect(normalizeMathInput('Solve 2×(x² − 4) ÷ 2 + √16 − π')).toBe(
      '2*(x^2 - 4) / 2 + sqrt(16) - pi'
    );
  });
});

describe('solveOfflineMath', () => {
  it('evaluates arithmetic, roots, and trig expressions', () => {
    const res = solveOfflineMath('sqrt(144) + sin(pi / 2) * 8');
    expect(res.subject).toBe('math');
    expect(res.finalAnswer).toBe('20');
    expect(res.steps.length).toBeGreaterThanOrEqual(2);
  });

  it('solves linear equations including parentheses and negative terms', () => {
    const res = solveOfflineMath('3(x - 2) = 2x + 5');
    expect(res.topic).toBe('Linear Equations');
    expect(res.finalAnswer).toBe('x = 11');
    expect(res.verification).toContain('0');
  });

  it('solves quadratic equations with two real roots', () => {
    const res = solveOfflineMath('2x^2 - 7x + 3 = 0');
    expect(res.topic).toBe('Quadratic Equations');
    expect(res.finalAnswer).toBe('x = 0.5, 3');
  });

  it('solves quadratic equations with a repeated root', () => {
    const res = solveOfflineMath('x^2 - 6x + 9 = 0');
    expect(res.finalAnswer).toBe('x = 3');
  });

  it('solves quadratic equations with complex roots', () => {
    const res = solveOfflineMath('x^2 + 4 = 0');
    expect(res.topic).toContain('Complex');
    expect(res.finalAnswer).toBe('x = 0 ± 2i');
  });

  it('handles identity and no-solution equations', () => {
    expect(solveOfflineMath('2x + 4 = 2(x + 2)').finalAnswer).toBe(
      'Infinitely many solutions'
    );
    expect(solveOfflineMath('x + 3 = x - 5').finalAnswer).toBe('No solution');
  });

  it('solves 2x2 linear systems via Cramer rule', () => {
    const res = solveOfflineMath('2x + y = 11; x - y = 1');
    expect(res.topic).toBe('Linear Systems (2×2)');
    expect(res.finalAnswer).toBe('x = 4, y = 3');
  });

  it('detects inconsistent 2x2 systems', () => {
    const res = solveOfflineMath('x + y = 2; x + y = 5');
    expect(res.finalAnswer).toBe('No solution');
  });

  it('computes symbolic derivatives', () => {
    const res = solveOfflineMath('d/dx (3x^3 - 5x^2 + 2x - 8)');
    expect(res.topic).toContain('Derivatives');
    expect(res.finalAnswer.replace(/\s+/g, '')).toContain('9*x^2');
  });

  it('handles unit conversions and physics expressions', () => {
    const conv = solveOfflineMath('100 degC to degF');
    expect(conv.topic).toBe('Unit Conversion');
    expect(conv.finalAnswer).toContain('212');

    const force = solveOfflineMath('9.8 m/s^2 * 5 kg');
    expect(force.subject).toBe('physics');
    expect(force.finalAnswer).toContain('49');
  });

  it('rejects non-math word problems with UNREADABLE_PROBLEM', () => {
    expect(() =>
      solveOfflineMath('A train leaves Chicago at 8am traveling 60 mph...')
    ).toThrowError(SolverError);
  });
});
