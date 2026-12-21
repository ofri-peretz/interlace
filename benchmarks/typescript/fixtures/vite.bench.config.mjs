// Library build of the corpus entry (BENCH_ENTRY), so Vite bundles the same input as the others.
export default {
  logLevel: 'warn',
  build: {
    outDir: '.bench-out',
    emptyOutDir: true,
    lib: { entry: process.env.BENCH_ENTRY, formats: ['es'], fileName: 'bundle' },
  },
};
