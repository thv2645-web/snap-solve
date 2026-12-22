import { ExplanationStyle, SolveResult, SubjectFilter } from '../types/solver';

const STYLE_INSTRUCTIONS: Record<ExplanationStyle, string> = {
  concise:
    'Keep each step crisp and efficient (1 short sentence per explanation), focusing on key transformations and the exact final answer.',
  detailed:
    'Provide a clear, thorough step-by-step derivation showing every intermediate formula, algebraic manipulation, and unit conversion.',
  beginner:
    'Explain every step gently as if tutoring a student seeing the topic for the first time, defining key rules and explaining why each move works.',
};

export function buildSystemPrompt(style: ExplanationStyle): string {
  return [
    'You are SnapSolve, an expert Math and STEM tutor built into a mobile camera app.',
    'Analyze the provided problem carefully (from photo or text), transcribe it accurately, solve it step by step, and double-check all arithmetic, signs, and units before responding.',
    STYLE_INSTRUCTIONS[style],
    'Use clean Unicode math notation (e.g., x², √, ×, ÷, ±, π, θ, Δ, →, ≤, ≥, ≠) instead of raw LaTeX backslashes so formulas render nicely in plain mobile text.',
    'Return ONLY a single valid JSON object matching this exact schema (no markdown fences, no commentary outside JSON):',
    '{',
    '  "readable": true,',
    '  "unreadableReason": null,',
    '  "problemText": "Exact transcribed problem statement",',
    '  "subject": "math | physics | chemistry | biology | general-stem",',
    '  "topic": "Short topic label (e.g. Quadratic Equations, Newton\'s Laws, Stoichiometry)",',
    '  "finalAnswer": "Clear final answer with units if applicable",',
    '  "steps": [',
    '    {',
    '      "stepNumber": 1,',
    '      "title": "Short step title",',
    '      "expression": "Optional equation/formula for this step",',
    '      "explanation": "Clear explanation of what happened and why"',
    '    }',
    '  ],',
    '  "keyConcepts": ["Concept or formula 1", "Concept or formula 2"],',
    '  "verification": "Quick independent check confirming the final answer",',
    '  "confidence": "high | medium | low"',
    '}',
    'If the image does NOT contain a legible Math/STEM problem (too blurry, blank, or unrelated), return {"readable": false, "unreadableReason": "Concise helpful tip to retake the photo"}.',
  ].join('\n');
}

export function buildPhotoUserPrompt(subjectHint: SubjectFilter): string {
  const hint =
    subjectHint === 'auto'
      ? 'Auto-detect the STEM subject.'
      : `Subject hint: ${subjectHint}.`;
  return `Read the problem in this photo and solve it completely step by step. ${hint} If multiple problems appear, solve the clearest primary one in the center and mention that in verification. Return only the JSON object.`;
}

export function buildTextUserPrompt(
  problemText: string,
  subjectHint: SubjectFilter
): string {
  const hint =
    subjectHint === 'auto'
      ? 'Auto-detect the STEM subject.'
      : `Subject hint: ${subjectHint}.`;
  return `Solve this STEM problem completely step by step. ${hint}\n\nProblem:\n${problemText.trim()}\n\nReturn only the JSON object.`;
}

export function buildFollowUpPrompt(
  result: SolveResult,
  question: string,
  style: ExplanationStyle
): string {
  const stepSummary = result.steps
    .map(
      (s) =>
        `${s.stepNumber}. ${s.title}${s.expression ? ` [${s.expression}]` : ''}: ${s.explanation}`
    )
    .join('\n');

  return [
    'You are SnapSolve, an expert Math and STEM tutor answering a follow-up question about a solved problem.',
    STYLE_INSTRUCTIONS[style],
    'Use clean Unicode math notation instead of raw LaTeX backslashes. Respond in plain, well-structured text (no JSON needed).',
    '',
    `Original problem: ${result.problemText}`,
    `Subject / Topic: ${result.subject} — ${result.topic}`,
    `Final Answer: ${result.finalAnswer}`,
    'Steps shown earlier:',
    stepSummary,
    '',
    `Student follow-up question: ${question.trim()}`,
  ].join('\n');
}
