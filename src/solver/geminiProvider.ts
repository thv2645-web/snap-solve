import {
  ExplanationStyle,
  PreparedImage,
  SolveResult,
  SolverError,
  SubjectFilter,
  VisionSolvePayload,
} from '../types/solver';
import {
  buildFollowUpPrompt,
  buildPhotoUserPrompt,
  buildSystemPrompt,
  buildTextUserPrompt,
} from './prompts';
import { parseVisionSolveResponse } from './responseParser';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 45000;

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

interface GeminiResponseBody {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
  error?: {
    message?: string;
    status?: string;
    code?: number;
  };
}

function mapGeminiHttpError(status: number, bodyText: string, model: string): SolverError {
  let apiMessage = '';
  try {
    const parsed = JSON.parse(bodyText) as GeminiResponseBody;
    apiMessage = parsed.error?.message || '';
  } catch {
    apiMessage = bodyText.slice(0, 200);
  }

  const lower = apiMessage.toLowerCase();
  if (status === 401 || status === 403 || (status === 400 && lower.includes('api key'))) {
    return new SolverError(
      'AUTH_ERROR',
      apiMessage || 'Invalid or unauthorized Gemini API key. Check your key in Settings.',
      status
    );
  }
  if (status === 404 || (status === 400 && lower.includes('model'))) {
    return new SolverError(
      'INVALID_MODEL',
      apiMessage || `Gemini model "${model}" was not found. Pick a supported model in Settings.`,
      status
    );
  }
  if (status === 429) {
    return new SolverError(
      'RATE_LIMIT',
      apiMessage || 'Gemini rate limit reached. Wait a moment and try again.',
      status
    );
  }
  return new SolverError(
    'API_ERROR',
    apiMessage || `Gemini API returned HTTP ${status}.`,
    status
  );
}

function extractGeminiText(data: GeminiResponseBody): string {
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();

  if (!text) {
    throw new SolverError(
      'API_ERROR',
      'Gemini returned an empty response. Please try again with a clearer photo.'
    );
  }
  return text;
}

async function callGemini(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<GeminiResponseBody> {
  const cleanModel = model.trim();
  const url = `${GEMINI_BASE_URL}/${encodeURIComponent(cleanModel)}:generateContent`;

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw mapGeminiHttpError(response.status, errorText, cleanModel);
    }

    return (await response.json()) as GeminiResponseBody;
  } catch (err) {
    if (err instanceof SolverError) throw err;
    if (timedOut) {
      throw new SolverError(
        'NETWORK_ERROR',
        'Gemini request timed out. Check your internet connection and try again.'
      );
    }
    if (signal?.aborted) {
      throw new SolverError('NETWORK_ERROR', 'Solve request was cancelled.');
    }
    const message = err instanceof Error ? err.message : 'Network request failed.';
    throw new SolverError(
      'NETWORK_ERROR',
      `Could not reach Gemini API: ${message}`
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface GeminiSolveParams {
  apiKey: string;
  model: string;
  style: ExplanationStyle;
  subjectHint: SubjectFilter;
  image?: PreparedImage;
  problemText?: string;
  signal?: AbortSignal;
}

export async function solveWithGemini(
  params: GeminiSolveParams
): Promise<VisionSolvePayload> {
  const parts: GeminiPart[] = [
    {
      text: params.image
        ? buildPhotoUserPrompt(params.subjectHint)
        : buildTextUserPrompt(params.problemText || '', params.subjectHint),
    },
  ];

  if (params.image) {
    parts.push({
      inline_data: {
        mime_type: params.image.mimeType,
        data: params.image.base64,
      },
    });
  }

  // Intentionally omit temperature so Gemini 3.x / 4.x models keep their reasoning defaults.
  const body = {
    system_instruction: {
      parts: [{ text: buildSystemPrompt(params.style) }],
    },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
    },
  };

  const data = await callGemini(params.apiKey, params.model, body, params.signal);
  return parseVisionSolveResponse(extractGeminiText(data));
}

export async function askFollowUpGemini(params: {
  apiKey: string;
  model: string;
  result: SolveResult;
  question: string;
  style: ExplanationStyle;
  signal?: AbortSignal;
}): Promise<string> {
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: buildFollowUpPrompt(params.result, params.question, params.style),
          },
        ],
      },
    ],
  };

  const data = await callGemini(params.apiKey, params.model, body, params.signal);
  return extractGeminiText(data);
}

export async function testGeminiConnection(
  apiKey: string,
  model: string
): Promise<{ ok: true; message: string }> {
  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: 'Reply with only: OK' }],
      },
    ],
  };

  await callGemini(apiKey, model, body);
  return { ok: true, message: `Connected to Gemini (${model.trim()}).` };
}
