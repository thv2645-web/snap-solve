import {
  ConfidenceLevel,
  SolveStep,
  SolverError,
  SubjectCategory,
  VisionSolvePayload,
} from '../types/solver';

const VALID_SUBJECTS: SubjectCategory[] = [
  'math',
  'physics',
  'chemistry',
  'biology',
  'general-stem',
];

const VALID_CONFIDENCE: ConfidenceLevel[] = ['high', 'medium', 'low'];

/**
 * Strips optional markdown code fences and extracts the first balanced JSON object.
 */
export function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new SolverError('API_ERROR', 'The AI provider returned an empty response.');
  }

  // Strip fenced markdown blocks like ```json ... ```
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const start = candidate.indexOf('{');
  if (start === -1) {
    throw new SolverError(
      'API_ERROR',
      'The AI response did not contain a valid JSON solution object.'
    );
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return candidate.slice(start, i + 1);
      }
    }
  }

  throw new SolverError(
    'API_ERROR',
    'The AI response JSON appears truncated. Please try solving again.'
  );
}

function normalizeSubject(value: unknown): SubjectCategory {
  if (typeof value !== 'string') return 'general-stem';
  const normalized = value.trim().toLowerCase().replace(/\s+/g, '-');
  if (VALID_SUBJECTS.includes(normalized as SubjectCategory)) {
    return normalized as SubjectCategory;
  }
  if (normalized.includes('math') || normalized.includes('algebra') || normalized.includes('calc') || normalized.includes('geom')) {
    return 'math';
  }
  if (normalized.includes('phys') || normalized.includes('mech') || normalized.includes('elec')) {
    return 'physics';
  }
  if (normalized.includes('chem') || normalized.includes('stoich')) {
    return 'chemistry';
  }
  if (normalized.includes('bio') || normalized.includes('genet')) {
    return 'biology';
  }
  return 'general-stem';
}

function normalizeConfidence(value: unknown): ConfidenceLevel {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (VALID_CONFIDENCE.includes(normalized as ConfidenceLevel)) {
      return normalized as ConfidenceLevel;
    }
  }
  return 'medium';
}

function toCleanString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

export function parseVisionSolveResponse(rawText: string): VisionSolvePayload {
  const jsonText = extractJsonObject(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new SolverError(
      'API_ERROR',
      'Could not parse the AI solution response as JSON. Please try again.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SolverError('API_ERROR', 'Unexpected AI response format.');
  }

  const record = parsed as Record<string, unknown>;

  if (record.readable === false) {
    const reason =
      toCleanString(record.unreadableReason) ||
      'No legible Math or STEM problem was detected. Try moving closer with good lighting and retake the photo.';
    throw new SolverError('UNREADABLE_PROBLEM', reason);
  }

  const finalAnswer = toCleanString(record.finalAnswer);
  const problemText = toCleanString(record.problemText);

  if (!finalAnswer) {
    throw new SolverError(
      'API_ERROR',
      'The AI response did not include a final answer. Please try again.'
    );
  }

  const rawSteps = Array.isArray(record.steps) ? record.steps : [];
  const steps: SolveStep[] = rawSteps
    .map((entry, idx) => {
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (!text) return null;
        return {
          stepNumber: idx + 1,
          title: `Step ${idx + 1}`,
          explanation: text,
        } satisfies SolveStep;
      }
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return null;
      }
      const s = entry as Record<string, unknown>;
      const title = toCleanString(s.title) || `Step ${idx + 1}`;
      const explanation = toCleanString(s.explanation);
      const expression = toCleanString(s.expression);
      if (!explanation && !expression) return null;
      return {
        stepNumber: idx + 1,
        title,
        ...(expression ? { expression } : {}),
        explanation: explanation || title,
      } satisfies SolveStep;
    })
    .filter((s): s is SolveStep => s !== null)
    .map((step, index) => ({ ...step, stepNumber: index + 1 }));

  if (steps.length === 0) {
    steps.push({
      stepNumber: 1,
      title: 'Solution',
      expression: finalAnswer,
      explanation: 'Final result derived from the given problem.',
    });
  }

  const rawConcepts = Array.isArray(record.keyConcepts) ? record.keyConcepts : [];
  const keyConcepts = rawConcepts
    .map(toCleanString)
    .filter((c) => c.length > 0)
    .slice(0, 8);

  const verification = toCleanString(record.verification);
  const subject = normalizeSubject(record.subject);
  const topic = toCleanString(record.topic) || 'Problem Solving';

  return {
    problemText: problemText || 'Captured STEM problem',
    subject,
    topic,
    finalAnswer,
    steps,
    keyConcepts,
    ...(verification ? { verification } : {}),
    confidence: normalizeConfidence(record.confidence),
  };
}
