// lage pipeline mirroring burgee's turbo.json: typecheck and test need this package's and its
// dependencies' builds.
module.exports = {
  npmClient: 'npm',
  pipeline: { build: ['^build'], typecheck: ['build', '^build'], test: ['build', '^build'] },
};
