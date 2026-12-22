// The rules every linter in contenders/lint.json runs, whatever the codebase's own config says.
// Warnings, not errors: the exit code then says whether the linter ran, not what it found.
import { execFileSync } from 'node:child_process';
import { createRequire, registerHooks } from 'node:module';
// typescript-eslint 8 refuses TypeScript 7, so it gets the TypeScript 6 installed beside it.
registerHooks({
  resolve: (id, ctx, next) =>
    next(id === 'typescript' ? 'typescript-6' : id.replace(/^typescript\//, 'typescript-6/'), ctx),
});
const require = createRequire(new URL('../../.tools/package.json', import.meta.url));
const tseslint = require('typescript-eslint');
const typed = process.env.BENCH_LINT === 'typed';
const git = (...args) =>
  execFileSync('git', ['ls-files', '-z', '--exclude-standard', ...args], { maxBuffer: 1 << 28 })
    .toString()
    .split('\0')
    .filter(Boolean);

// One program over the codebase: a project service holds every tsconfig's program at once and ran
// out of an 8 GB heap on burgee, and it refuses files no tsconfig includes.
const program = () => {
  const ts = require('typescript-6');
  return ts.createProgram(
    git('-co')
      .filter((f) => /\.[mc]?tsx?$/.test(f))
      .map((f) => `${process.cwd()}/${f}`),
    {
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.Preserve,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      allowImportingTsExtensions: true,
    },
  );
};

export default [
  { ignores: git('-oi', '--directory').map((f) => f.replace(/[[\](){}!*?\\]/g, '\\$&')) },
  // Codebases carry disable comments for rules this config does not load.
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' } },
  {
    files: [typed ? '**/*.{ts,tsx,mts,cts}' : '**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: typed ? { programs: [program()] } : {},
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: typed
      ? { '@typescript-eslint/no-floating-promises': 'warn' }
      : { 'no-debugger': 'warn', '@typescript-eslint/no-unused-vars': 'warn', eqeqeq: 'warn' },
  },
];
