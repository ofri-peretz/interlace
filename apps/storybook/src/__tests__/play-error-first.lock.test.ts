import { describe, expect, it } from 'vitest';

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
