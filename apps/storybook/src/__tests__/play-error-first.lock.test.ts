import { describe, expect, it, vi } from 'vitest';

/**
 * When a story's play function throws, the test-runner still calls our
 * `postVisit` (with `hasFailure: true`) and rethrows the play error only if
 * the hook returns. If the hook throws instead, its error is the one CI
 * prints. #569: NoteBoard's play failed on the first frame of a fade, axe then
 * scanned the half-faded note, and CI reported a contrast violation for four
 * days while the real error stayed hidden.
 */
// A string path: the config lives outside src, beside Storybook's own files.
const CONFIG = '../../.storybook/test-runner.ts';
const { default: config } = await import(CONFIG);

const context = { id: 'games-noteboard--adding', title: 'Games/NoteBoard', name: 'Adding' };

function fakePage() {
  const calls: string[] = [];
  const page = {
    evaluate: async () => {
      calls.push('evaluate');
      throw new Error('postVisit touched the page');
    },
  };
  return { page, calls };
}

describe('test-runner postVisit', () => {
  it('leaves a failed play alone, so its own error is the one reported', async () => {
    const { page, calls } = fakePage();
    await expect(config.postVisit(page, { ...context, hasFailure: true })).resolves.toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('still checks a story whose play passed', async () => {
    const { page, calls } = fakePage();
    await expect(config.postVisit(page, context)).rejects.toThrow('postVisit touched the page');
    expect(calls.length).toBeGreaterThan(0);
  });
});

describe('test-runner preVisit', () => {
  // getStoryContext and the globals switch are both page.evaluate calls; only the first sends an id.
  async function manualFor(parameters: unknown) {
    let manual: unknown;
    const page = {
      evaluate: async (_fn: unknown, arg: unknown) => {
        if (typeof arg !== 'boolean') return { parameters };
        manual = arg;
      },
      emulateMedia: async () => {},
    };
    vi.stubEnv('SB_REDUCED_MOTION', '1');
    await config.preVisit(page, context);
    vi.unstubAllEnvs();
    return manual;
  }

  it('turns off the addon scan that ran before the story settled', async () => {
    expect(await manualFor({})).toBe(true);
  });

  it('keeps it for a story postVisit skips, so the story is still scanned', async () => {
    expect(await manualFor({ a11y: { skip: true } })).toBe(false);
  });
});
