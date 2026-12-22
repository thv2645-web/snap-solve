import {
  ApiKeyMap,
  AppSettings,
  PreparedImage,
  SolveResult,
  SolverError,
  SolverProvider,
  SubjectFilter,
  VisionSolvePayload,
} from '../types/solver';
import { askFollowUpGemini, solveWithGemini } from './geminiProvider';
import { solveOfflineMath } from './offlineMathSolver';
import { askFollowUpOpenAI, solveWithOpenAI } from './openaiProvider';

function createId(): string {
  return `ss_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildResult(
  payload: VisionSolvePayload,
  provider: SolverProvider,
  model: string,
  imageUri?: string
): SolveResult {
  return {
    id: createId(),
    createdAt: new Date().toISOString(),
    ...(imageUri ? { imageUri } : {}),
    problemText: payload.problemText,
    subject: payload.subject,
    topic: payload.topic,
    finalAnswer: payload.finalAnswer,
    steps: payload.steps,
    keyConcepts: payload.keyConcepts,
    ...(payload.verification ? { verification: payload.verification } : {}),
    confidence: payload.confidence,
    solverUsed: { provider, model },
    isFavorite: false,
    followUps: [],
  };
}

export interface SolvePhotoParams {
  image: PreparedImage;
  settings: AppSettings;
  apiKeys: ApiKeyMap;
  subjectHint?: SubjectFilter;
  signal?: AbortSignal;
}

export async function solvePhotoProblem(
  params: SolvePhotoParams
): Promise<SolveResult> {
  const { settings, apiKeys, image, signal } = params;
  const subjectHint = params.subjectHint ?? settings.defaultSubject;

  if (settings.provider === 'offline') {
    throw new SolverError(
      'NO_API_KEY',
      'Offline mode cannot read photos automatically. Type the equation below to solve offline, or enable Gemini / OpenAI in Settings.'
    );
  }

  const key = settings.provider === 'gemini' ? apiKeys.gemini : apiKeys.openai;
  if (!key || !key.trim()) {
    const providerLabel = settings.provider === 'gemini' ? 'Gemini' : 'OpenAI';
    throw new SolverError(
      'NO_API_KEY',
      `No ${providerLabel} API key configured yet. Type the equation below to solve offline, or add a key in Settings for automatic photo solving.`
    );
  }

  const model =
    settings.provider === 'gemini' ? settings.geminiModel : settings.openaiModel;

  const payload =
    settings.provider === 'gemini'
      ? await solveWithGemini({
          apiKey: key,
          model,
          style: settings.explanationStyle,
          subjectHint,
          image,
          signal,
        })
      : await solveWithOpenAI({
          apiKey: key,
          model,
          style: settings.explanationStyle,
          subjectHint,
          image,
          signal,
        });

  return buildResult(payload, settings.provider, model, image.uri);
}

export interface SolveTextParams {
  problemText: string;
  settings: AppSettings;
  apiKeys: ApiKeyMap;
  subjectHint?: SubjectFilter;
  imageUri?: string;
  preferOffline?: boolean;
  signal?: AbortSignal;
}

export async function solveTextProblem(
  params: SolveTextParams
): Promise<SolveResult> {
  const { settings, apiKeys, problemText, imageUri, preferOffline, signal } = params;
  const subjectHint = params.subjectHint ?? settings.defaultSubject;

  const activeKey =
    settings.provider === 'gemini'
      ? apiKeys.gemini
      : settings.provider === 'openai'
      ? apiKeys.openai
      : null;

  if (preferOffline || settings.provider === 'offline' || !activeKey?.trim()) {
    const payload = solveOfflineMath(problemText);
    return buildResult(payload, 'offline', 'mathjs-local', imageUri);
  }

  const model =
    settings.provider === 'gemini' ? settings.geminiModel : settings.openaiModel;

  try {
    const payload =
      settings.provider === 'gemini'
        ? await solveWithGemini({
            apiKey: activeKey,
            model,
            style: settings.explanationStyle,
            subjectHint,
            problemText,
            signal,
          })
        : await solveWithOpenAI({
            apiKey: activeKey,
            model,
            style: settings.explanationStyle,
            subjectHint,
            problemText,
            signal,
          });

    return buildResult(payload, settings.provider, model, imageUri);
  } catch (err) {
    if (err instanceof SolverError && err.code === 'NETWORK_ERROR' && !signal?.aborted) {
      try {
        const offlinePayload = solveOfflineMath(problemText);
        return buildResult(
          {
            ...offlinePayload,
            verification: `${offlinePayload.verification ? `${offlinePayload.verification} ` : ''}(Solved offline because the AI provider was unreachable.)`,
          },
          'offline',
          'mathjs-local',
          imageUri
        );
      } catch {
        throw err;
      }
    }
    throw err;
  }
}

export async function askFollowUpQuestion(params: {
  result: SolveResult;
  question: string;
  settings: AppSettings;
  apiKeys: ApiKeyMap;
  signal?: AbortSignal;
}): Promise<string> {
  const { settings, apiKeys, result, question, signal } = params;

  if (settings.provider === 'offline') {
    throw new SolverError(
      'NO_API_KEY',
      'Follow-up tutor answers require a Gemini or OpenAI API key configured in Settings.'
    );
  }

  const key = settings.provider === 'gemini' ? apiKeys.gemini : apiKeys.openai;
  if (!key || !key.trim()) {
    const providerLabel = settings.provider === 'gemini' ? 'Gemini' : 'OpenAI';
    throw new SolverError(
      'NO_API_KEY',
      `Add a ${providerLabel} API key in Settings to ask follow-up questions.`
    );
  }

  const model =
    settings.provider === 'gemini' ? settings.geminiModel : settings.openaiModel;

  return settings.provider === 'gemini'
    ? askFollowUpGemini({
        apiKey: key,
        model,
        result,
        question,
        style: settings.explanationStyle,
        signal,
      })
    : askFollowUpOpenAI({
        apiKey: key,
        model,
        result,
        question,
        style: settings.explanationStyle,
        signal,
      });
}
