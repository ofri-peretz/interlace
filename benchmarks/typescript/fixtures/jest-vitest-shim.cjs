// The Vitest names linegauge's tests import, taken from Jest's own globals.
const g = require('@jest/globals');
module.exports = { ...g, vi: g.jest };
