export default {
  testMatch: 'tasks.playwright.spec.js',
  workers: 1,
  reporter: 'list',
  use: { baseURL: process.env.BENCH_URL, channel: 'chrome' },
};
