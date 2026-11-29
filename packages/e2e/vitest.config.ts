import { defineConfig } from 'vitest/config';

/**
 * The kit's pure and node-only modules are held at 100%: a file is in the glob at 100 or it is out.
 * `model.ts` decides everything that can be decided from values; `routes.ts`, `build-stamp.ts`,
 * `global-setup.ts` and `cli.ts` touch the file system or a process and are tested against real
 * temporary directories, not mocks. The files that need a browser (`test.ts`, `define.ts`,
 * `checks/`) are out of this glob on purpose and are proven by `npm run selftest`: each check is
 * shown red on a broken fixture page and green on a clean one, in the pinned Playwright image.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['__tests__/**/*.test.ts'],
    passWithNoTests: false,
    coverage: {
      enabled: true,
      provider: 'v8',
      include: ['src/{model,routes,build-stamp,global-setup,cli}.ts'],
      thresholds: { lines: 100, statements: 100, functions: 100, branches: 100 },
      reportsDirectory: './coverage',
      reporter: ['text-summary'],
    },
  },
});
