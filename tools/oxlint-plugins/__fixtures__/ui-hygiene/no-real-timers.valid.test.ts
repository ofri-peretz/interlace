import { it, vi } from 'vitest';
it('uses fake timers', () => {
  vi.useFakeTimers();
  setTimeout(() => {}, 50);
  vi.advanceTimersByTime(50);
  vi.useRealTimers();
});
