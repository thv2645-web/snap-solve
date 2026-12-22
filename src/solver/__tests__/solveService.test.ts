import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../constants/models';
import { solvePhotoProblem, solveTextProblem } from '../solveService';

describe('solveService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws NO_API_KEY for photo solving when API key is missing', async () => {
    await expect(
      solvePhotoProblem({
        image: { base64: 'AAA', mimeType: 'image/jpeg' },
        settings: DEFAULT_SETTINGS,
        apiKeys: { gemini: null, openai: null },
      })
    ).rejects.toMatchObject({ code: 'NO_API_KEY' });
  });

  it('throws NO_API_KEY for photo solving in offline-only mode', async () => {
    await expect(
      solvePhotoProblem({
        image: { base64: 'AAA', mimeType: 'image/jpeg' },
        settings: { ...DEFAULT_SETTINGS, provider: 'offline' },
        apiKeys: { gemini: 'key', openai: 'key' },
      })
    ).rejects.toMatchObject({ code: 'NO_API_KEY' });
  });

  it('routes text problems offline when no key is configured', async () => {
    const res = await solveTextProblem({
      problemText: '3x + 6 = 15',
      settings: DEFAULT_SETTINGS,
      apiKeys: { gemini: null, openai: null },
    });
    expect(res.solverUsed.provider).toBe('offline');
    expect(res.finalAnswer).toBe('x = 3');
  });

  it('automatically falls back to offline math solver when AI network fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('No network'));

    const res = await solveTextProblem({
      problemText: 'x^2 - 9 = 0',
      settings: DEFAULT_SETTINGS,
      apiKeys: { gemini: 'fake-key', openai: null },
    });

    expect(res.solverUsed.provider).toBe('offline');
    expect(res.finalAnswer).toBe('x = -3, 3');
    expect(res.verification).toContain('offline');
  });
});
