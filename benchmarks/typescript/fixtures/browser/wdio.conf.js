export const config = {
  runner: 'local',
  specs: ['./tasks.wdio.spec.js'],
  maxInstances: 1,
  capabilities: [
    { browserName: 'chrome', 'goog:chromeOptions': { args: ['headless=new', 'no-sandbox'] } },
  ],
  baseUrl: process.env.BENCH_URL,
  logLevel: 'error',
  framework: 'mocha',
  reporters: ['spec'],
};
