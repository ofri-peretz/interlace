import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { settle } from '../../visual/settle';

/** The few parts of an Animation `settle` reads. */
function animation(playState: string) {
  let finish = () => {};
  const finished = new Promise<void>((done) => (finish = done));
  const it = { playState, finished, effect: { getComputedTiming: () => ({ endTime: 600 }) } };
  return Object.assign(it, {
    end() {
      it.playState = 'finished';
      finish();
    },
  });
}

function settling(...animations: unknown[]) {
  vi.stubGlobal('document', {
    fonts: { ready: Promise.resolve() },
    getAnimations: () => animations,
  });
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 16));
  const done = vi.fn();
  void settle().then(done);
  return done;
}

describe('settle', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does not wait for a paused animation, which never finishes', async () => {
    const done = settling(animation('paused'));
    await vi.advanceTimersByTimeAsync(500);
    expect(done).toHaveBeenCalled();
  });

  it('still waits for a running one beside it', async () => {
    const running = animation('running');
    const done = settling(animation('paused'), running);
    await vi.advanceTimersByTimeAsync(500);
    expect(done).not.toHaveBeenCalled();
    running.end();
    await vi.advanceTimersByTimeAsync(500);
    expect(done).toHaveBeenCalled();
  });
});
