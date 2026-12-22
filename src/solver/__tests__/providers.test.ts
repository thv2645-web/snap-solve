import { afterEach, describe, expect, it, vi } from 'vitest';
import { solveWithGemini } from '../geminiProvider';
import { extractOpenAIText, solveWithOpenAI } from '../openaiProvider';
import { SolverError } from '../../types/solver';

const VALID_JSON_SOLUTION = JSON.stringify({
  readable: true,
  problemText: '2x + 3 = 7',
  subject: 'math',
  topic: 'Linear Equations',
  finalAnswer: 'x = 2',
  steps: [
    { stepNumber: 1, title: 'Subtract 3', expression: '2x = 4', explanation: 'Isolate 2x.' },
    { stepNumber: 2, title: 'Divide by 2', expression: 'x = 2', explanation: 'Solve for x.' },
  ],
  keyConcepts: ['Inverse Operations'],
  verification: '2(2) + 3 = 7',
  confidence: 'high',
});

describe('Vision AI providers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends Gemini x-goog-api-key header, inline_data, JSON mode, and omits temperature', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: VALID_JSON_SOLUTION }] } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await solveWithGemini({
      apiKey: 'gem-test-key',
      model: 'gemini-3.8-flash',
      style: 'detailed',
      subjectHint: 'math',
      image: { base64: 'AAAA', mimeType: 'image/jpeg' },
    });

    expect(result.finalAnswer).toBe('x = 2');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain('/models/gemini-3.8-flash:generateContent');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'gem-test-key'
    );

    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    const genCfg = body.generationConfig as Record<string, unknown>;
    expect(genCfg.responseMimeType).toBe('application/json');
    expect(genCfg.temperature).toBeUndefined();

    const contents = body.contents as Array<{ parts: Array<Record<string, unknown>> }>;
    expect(contents[0].parts[1]).toEqual({
      inline_data: { mime_type: 'image/jpeg', data: 'AAAA' },
    });
  });

  it('sends OpenAI Responses API request with high-detail data URL and parses output[]', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          output: [
            {
              type: 'message',
              content: [{ type: 'output_text', text: VALID_JSON_SOLUTION }],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await solveWithOpenAI({
      apiKey: 'sk-test-key',
      model: 'gpt-6.1-terra',
      style: 'concise',
      subjectHint: 'auto',
      image: { base64: 'BBBB', mimeType: 'image/jpeg' },
    });

    expect(result.finalAnswer).toBe('x = 2');
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe('https://api.openai.com/v1/responses');
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer sk-test-key'
    );

    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    const input = body.input as Array<{ content: Array<Record<string, unknown>> }>;
    expect(input[0].content[1]).toEqual({
      type: 'input_image',
      image_url: 'data:image/jpeg;base64,BBBB',
      detail: 'high',
    });
  });

  it('supports OpenAI top-level output_text shorthand', () => {
    expect(extractOpenAIText({ output_text: '  hello  ' })).toBe('hello');
  });

  it('maps HTTP 401, 404, 429, and network errors to typed SolverError codes', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'bad key' } }), { status: 401 })
    );
    await expect(
      solveWithGemini({
        apiKey: 'bad',
        model: 'gemini-3.8-flash',
        style: 'concise',
        subjectHint: 'auto',
        problemText: '2+2',
      })
    ).rejects.toMatchObject({ code: 'AUTH_ERROR' });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'missing model' } }), { status: 404 })
    );
    await expect(
      solveWithOpenAI({
        apiKey: 'k',
        model: 'unknown-model',
        style: 'concise',
        subjectHint: 'auto',
        problemText: '2+2',
      })
    ).rejects.toMatchObject({ code: 'INVALID_MODEL' });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'slow down' } }), { status: 429 })
    );
    await expect(
      solveWithOpenAI({
        apiKey: 'k',
        model: 'gpt-6.1-terra',
        style: 'concise',
        subjectHint: 'auto',
        problemText: '2+2',
      })
    ).rejects.toMatchObject({ code: 'RATE_LIMIT' });

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
    await expect(
      solveWithGemini({
        apiKey: 'k',
        model: 'gemini-3.8-flash',
        style: 'concise',
        subjectHint: 'auto',
        problemText: '2+2',
      })
    ).rejects.toBeInstanceOf(SolverError);
  });
});
