// Vite looks for dependencies in every .html file by default; the corpus has hundreds of example
// pages, so it is pointed at the one page the other dev servers serve.
export default {
  cacheDir: '.bench-cache/vite',
  optimizeDeps: { entries: ['bench-dev/index.html'] },
  server: { port: Number(process.env.BENCH_PORT), strictPort: true },
};
