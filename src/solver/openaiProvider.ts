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

const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const REQUEST_TIMEOUT_MS = 45000;

interface OpenAIOutputContent {
  type?: string;
  text?: string;
}

interface OpenAIResponseBody {
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: OpenAIOutputContent[];
  }>;
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

function mapOpenAIHttpError(status: number, bodyText: string, model: string): SolverError {
  let apiMessage = '';
  try {
    const parsed = JSON.parse(bodyText) as OpenAIResponseBody;
    apiMessage = parsed.error?.message || '';
  } catch {
    apiMessage = bodyText.slice(0, 200);
  }

  const lower = apiMessage.toLowerCase();
  if (status === 401 || status === 403) {
    return new SolverError(
      'AUTH_ERROR',
      apiMessage || 'Invalid or unauthorized OpenAI API key. Check your key in Settings.',
      status
    );
  }
  if (status === 404 || (status === 400 && lower.includes('model'))) {
    return new SolverError(
      'INVALID_MODEL',
      apiMessage || `OpenAI model "${model}" was not found. Pick a supported model in Settings.`,
      status
    );
  }
  if (status === 429) {
    return new SolverError(
      'RATE_LIMIT',
      apiMessage || 'OpenAI rate limit or quota reached. Check your account and try again.',
      status
    );
  }
  return new SolverError(
    'API_ERROR',
    apiMessage || `OpenAI API returned HTTP ${status}.`,
    status
  );
}

export function extractOpenAIText(data: OpenAIResponseBody): string {
  if (typeof data.output_text === 'string' && data.output_text.trim().length > 0) {
    return data.output_text.trim();
  }

  const chunks: string[] = [];
  for (const item of data.output ?? []) {
    for (const part of item.content ?? []) {
      if (part.type === 'output_text' && typeof part.text === 'string') {
        chunks.push(part.text);
      }
    }
  }

  const combined = chunks.join('').trim();
  if (!combined) {
    throw new SolverError(
      'API_ERROR',
      'OpenAI returned an empty response. Please try again with a clearer photo.'
    );
  }
  return combined;
}

async function callOpenAI(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<OpenAIResponseBody> {
  const cleanModel = model.trim();
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw mapOpenAIHttpError(response.status, errorText, cleanModel);
    }

    return (await response.json()) as OpenAIResponseBody;
  } catch (err) {
    if (err instanceof SolverError) throw err;
    if (timedOut) {
      throw new SolverError(
        'NETWORK_ERROR',
        'OpenAI request timed out. Check your internet connection and try again.'
      );
    }
    if (signal?.aborted) {
      throw new SolverError('NETWORK_ERROR', 'Solve request was cancelled.');
    }
    const message = err instanceof Error ? err.message : 'Network request failed.';
    throw new SolverError(
      'NETWORK_ERROR',
      `Could not reach OpenAI API: ${message}`
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface OpenAISolveParams {
  apiKey: string;
  model: string;
  style: ExplanationStyle;
  subjectHint: SubjectFilter;
  image?: PreparedImage;
  problemText?: string;
  signal?: AbortSignal;
}

export async function solveWithOpenAI(
  params: OpenAISolveParams
): Promise<VisionSolvePayload> {
  const content: Array<Record<string, unknown>> = [
    {
      type: 'input_text',
      text: params.image
        ? buildPhotoUserPrompt(params.subjectHint)
        : buildTextUserPrompt(params.problemText || '', params.subjectHint),
    },
  ];

  if (params.image) {
    content.push({
      type: 'input_image',
      image_url: `data:${params.image.mimeType};base64,${params.image.base64}`,
      detail: 'high',
    });
  }

  const body = {
    model: params.model.trim(),
    instructions: buildSystemPrompt(params.style),
    input: [{ role: 'user', content }],
    text: {
      format: {
        type: 'json_object',
      },
    },
  };

  const data = await callOpenAI(params.apiKey, params.model, body, params.signal);
  return parseVisionSolveResponse(extractOpenAIText(data));
}

export async function askFollowUpOpenAI(params: {
  apiKey: string;
  model: string;
  result: SolveResult;
  question: string;
  style: ExplanationStyle;
  signal?: AbortSignal;
}): Promise<string> {
  const body = {
    model: params.model.trim(),
    input: [
      {
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: buildFollowUpPrompt(params.result, params.question, params.style),
          },
        ],
      },
    ],
  };

  const data = await callOpenAI(params.apiKey, params.model, body, params.signal);
  return extractOpenAIText(data);
}

export async function testOpenAIConnection(
  apiKey: string,
  model: string
): Promise<{ ok: true; message: string }> {
  const body = {
    model: model.trim(),
    input: 'Reply with only: OK',
  };

  await callOpenAI(apiKey, model, body);
  return { ok: true, message: `Connected to OpenAI (${model.trim()}).` };
}
