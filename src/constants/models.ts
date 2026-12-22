import { AppSettings, ExplanationStyle, SubjectCategory, SubjectFilter } from '../types/solver';

export interface ModelPreset {
  id: string;
  label: string;
  description: string;
  recommended?: boolean;
}

export const GEMINI_MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    description: 'Fast & accurate STEM vision',
    recommended: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    description: 'Ultra-fast, lowest cost',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Advanced multi-step reasoning',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    description: 'Deep STEM reasoning',
  },
];

export const OPENAI_MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'gpt-6.1-terra',
    label: 'GPT-6.1 Terra',
    description: 'Fast visual reasoning',
    recommended: true,
  },
  {
    id: 'gpt-6.2-sol',
    label: 'GPT-6.2 Sol',
    description: 'Balanced everyday workhorse',
  },
  {
    id: 'gpt-6-luna',
    label: 'GPT-6 Luna',
    description: 'Lowest cost, high volume',
  },
  {
    id: 'gpt-6.3-astra',
    label: 'GPT-6.3 Astra',
    description: 'Flagship for hardest problems',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  provider: 'gemini',
  geminiModel: 'gemini-3.8-flash',
  openaiModel: 'gpt-6.1-terra',
  defaultSubject: 'auto',
  explanationStyle: 'detailed',
  autoSolveOnCapture: true,
  saveThumbnails: true,
};

export const SUBJECT_OPTIONS: Array<{ value: SubjectFilter; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'math', label: 'Math' },
  { value: 'physics', label: 'Physics' },
  { value: 'chemistry', label: 'Chemistry' },
  { value: 'biology', label: 'Biology' },
  { value: 'general-stem', label: 'STEM' },
];

export const SUBJECT_LABELS: Record<SubjectCategory, string> = {
  math: 'Math',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  'general-stem': 'STEM',
};

export const EXPLANATION_STYLE_OPTIONS: Array<{
  value: ExplanationStyle;
  label: string;
  description: string;
}> = [
  {
    value: 'concise',
    label: 'Concise',
    description: 'Short key steps and final answer',
  },
  {
    value: 'detailed',
    label: 'Detailed',
    description: 'Full derivation with clear explanations',
  },
  {
    value: 'beginner',
    label: 'Beginner',
    description: 'Extra intuition and gentle walkthrough',
  },
];

export interface SampleProblem {
  id: string;
  label: string;
  category: SubjectCategory;
  expression: string;
}

export const SAMPLE_PROBLEMS: SampleProblem[] = [
  {
    id: 'quadratic',
    label: 'Quadratic',
    category: 'math',
    expression: '2x^2 - 7x + 3 = 0',
  },
  {
    id: 'system',
    label: '2x2 System',
    category: 'math',
    expression: '2x + y = 11; x - y = 1',
  },
  {
    id: 'derivative',
    label: 'Derivative',
    category: 'math',
    expression: 'd/dx (3x^3 - 5x^2 + 2x - 8)',
  },
  {
    id: 'physics-force',
    label: 'Physics Force',
    category: 'physics',
    expression: '9.8 m/s^2 * 5 kg',
  },
  {
    id: 'unit-convert',
    label: 'Unit Convert',
    category: 'physics',
    expression: '100 degC to degF',
  },
  {
    id: 'trig-expr',
    label: 'Scientific',
    category: 'math',
    expression: 'sqrt(144) + sin(pi / 2) * 8',
  },
];
