export default {
  video: false,
  screenshotOnRunFailure: false,
  e2e: {
    baseUrl: process.env.BENCH_URL,
    specPattern: 'tasks.cypress.cy.js',
    supportFile: false,
  },
  // What the spec reads to switch on the planted failure, or to run only its first test.
  expose: { PLANT: process.env.BENCH_PLANT, ONE: process.env.BENCH_ONE },
};
