export type SubjectCategory =
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'general-stem';

export type SubjectFilter = 'auto' | SubjectCategory;

export type ExplanationStyle = 'concise' | 'detailed' | 'beginner';

export type SolverProvider = 'gemini' | 'openai' | 'offline';

export type VisionProvider = 'gemini' | 'openai';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface SolveStep {
  stepNumber: number;
  title: string;
  expression?: string;
  explanation: string;
}

export interface FollowUpEntry {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface SolveResult {
  id: string;
  createdAt: string;
  imageUri?: string;
  problemText: string;
  subject: SubjectCategory;
  topic: string;
  finalAnswer: string;
  steps: SolveStep[];
  keyConcepts: string[];
  verification?: string;
  confidence: ConfidenceLevel;
  solverUsed: {
    provider: SolverProvider;
    model: string;
  };
  isFavorite: boolean;
  followUps?: FollowUpEntry[];
}

export interface VisionSolvePayload {
  problemText: string;
  subject: SubjectCategory;
  topic: string;
  finalAnswer: string;
  steps: SolveStep[];
  keyConcepts: string[];
  verification?: string;
  confidence: ConfidenceLevel;
}

export interface AppSettings {
  provider: SolverProvider;
  geminiModel: string;
  openaiModel: string;
  defaultSubject: SubjectFilter;
  explanationStyle: ExplanationStyle;
  autoSolveOnCapture: boolean;
  saveThumbnails: boolean;
}

export type SolverErrorCode =
  | 'NO_API_KEY'
  | 'AUTH_ERROR'
  | 'RATE_LIMIT'
  | 'INVALID_MODEL'
  | 'NETWORK_ERROR'
  | 'UNREADABLE_PROBLEM'
  | 'API_ERROR';

export class SolverError extends Error {
  public readonly code: SolverErrorCode;
  public readonly status?: number;

  constructor(code: SolverErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'SolverError';
    this.code = code;
    this.status = status;
  }
}

export interface PreparedImage {
  base64: string;
  mimeType: string;
  uri?: string;
}

export interface ApiKeyMap {
  gemini: string | null;
  openai: string | null;
}
