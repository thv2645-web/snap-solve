import { SUBJECT_LABELS } from '../constants/models';
import { SolveResult, SolverProvider } from '../types/solver';

export function formatProviderLabel(provider: SolverProvider): string {
  if (provider === 'gemini') return 'Gemini';
  if (provider === 'openai') return 'OpenAI';
  return 'Offline Math';
}

export function formatSolutionAsText(result: SolveResult): string {
  const lines: string[] = [
    `SnapSolve Solution (${SUBJECT_LABELS[result.subject]} — ${result.topic})`,
    '',
    `Problem: ${result.problemText}`,
    `Final Answer: ${result.finalAnswer}`,
    '',
    'Steps:',
  ];

  for (const step of result.steps) {
    lines.push(`${step.stepNumber}. ${step.title}`);
    if (step.expression) {
      lines.push(`   ${step.expression}`);
    }
    lines.push(`   ${step.explanation}`);
  }

  if (result.verification) {
    lines.push('', `Check: ${result.verification}`);
  }

  if (result.keyConcepts.length > 0) {
    lines.push('', `Key concepts: ${result.keyConcepts.join(', ')}`);
  }

  lines.push(
    '',
    `Solved with: ${formatProviderLabel(result.solverUsed.provider)} (${result.solverUsed.model})`
  );

  return lines.join('\n');
}

export function formatRelativeTime(isoDate: string): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 45) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  const d = new Date(timestamp);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
