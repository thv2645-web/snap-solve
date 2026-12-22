import { describe, expect, it } from 'vitest';
import {
  extractJsonObject,
  parseVisionSolveResponse,
} from '../responseParser';
import { SolverError } from '../../types/solver';

describe('extractJsonObject', () => {
  it('strips markdown fences and extracts JSON cleanly', () => {
    const raw = '```json\n{"finalAnswer":"42"}\n```';
    expect(extractJsonObject(raw)).toBe('{"finalAnswer":"42"}');
  });

  it('extracts balanced JSON surrounded by prose', () => {
    const raw = 'Sure! Here is the answer: {"a": "{nested}", "b": 1} hope that helps.';
    expect(extractJsonObject(raw)).toBe('{"a": "{nested}", "b": 1}');
  });

  it('throws on empty text', () => {
    expect(() => extractJsonObject('   ')).toThrowError(SolverError);
  });
});

describe('parseVisionSolveResponse', () => {
  it('parses valid payload, normalizes subject, and renumbers steps', () => {
    const raw = JSON.stringify({
      readable: true,
      problemText: 'F = m * a',
      subject: 'Classical Mechanics / Physics',
      topic: "Newton's Second Law",
      finalAnswer: '20 N',
      steps: [
        { stepNumber: 10, title: 'Substitute', expression: 'F = 4 * 5', explanation: 'Plug in mass and acceleration.' },
        { stepNumber: 99, title: 'Multiply', explanation: '4 times 5 equals 20.' },
      ],
      keyConcepts: ['F = ma', 'SI Units'],
      verification: 'kg·m/s² = N',
      confidence: 'HIGH',
    });

    const parsed = parseVisionSolveResponse(raw);
    expect(parsed.subject).toBe('physics');
    expect(parsed.confidence).toBe('high');
    expect(parsed.steps.map((s) => s.stepNumber)).toEqual([1, 2]);
    expect(parsed.finalAnswer).toBe('20 N');
  });

  it('throws UNREADABLE_PROBLEM when readable is false', () => {
    const raw = JSON.stringify({
      readable: false,
      unreadableReason: 'Image is too blurry.',
    });
    expect(() => parseVisionSolveResponse(raw)).toThrowError('Image is too blurry.');
  });
});
