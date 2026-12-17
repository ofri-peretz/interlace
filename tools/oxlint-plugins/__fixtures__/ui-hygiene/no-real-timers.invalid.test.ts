import { it } from 'vitest';
it('waits on the real clock', async () => {
  await new Promise((r) => setTimeout(r, 50));
});
