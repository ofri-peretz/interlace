#!/usr/bin/env node
/*
 * The package contract: what a consumer of a published package actually gets (Hyrum's Law,
 * QUALITY.md practice 4). For each published (non-private) workspace package:
 *
 *   1. `npm pack` it (prepack builds it), once, into a temp dir.
 *   2. publint on that tarball: `exports`, `main`, `bin`, `files` point at files that ship.
 *   3. attw on that tarball, when the package has type entrypoints.
 *   4. Install the tarball into an empty temp project, then `import` every `exports` subpath
 *      (and `require` it where a `require` condition exists), and run every `bin` with --version.
 *
 * Usage:
 *   node scripts/package-contract.mjs --base origin/main   only packages whose files changed
 *   node scripts/package-contract.mjs --all                every published package
 *   node scripts/package-contract.mjs <dir>...             these package dirs (fixtures, debugging)
 *
 * Exits 1 on any finding. Each package prints its wall clock; FAST-CI.md budgets 5 minutes.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SELF = "scripts/package-contract.mjs";
const BUDGET_MS = 5 * 60_000;

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const publishedPackages = () =>
  ["apps", "packages"]
    .flatMap((group) =>
      readdirSync(path.join(root, group), { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(root, group, d.name)),
    )
    .filter(
      (dir) =>
        existsSync(path.join(dir, "package.json")) &&
        readJson(path.join(dir, "package.json")).private !== true,
    );

const changedFiles = (base) =>
  execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);

/** Every subpath in `exports`, with whether it has a `require` condition. Patterns are skipped. */
export const exportEntries = (pkg) => {
  const { exports } = pkg;
  if (exports === undefined)
    return pkg.main === undefined
      ? []
      : [{ subpath: ".", require: pkg.type !== "module" }];
  const map =
    typeof exports === "string" ||
    Array.isArray(exports) ||
    !Object.keys(exports).some((k) => k.startsWith("."))
      ? { ".": exports }
      : exports;
  const hasRequire = (target) =>
    target !== null && typeof target === "object" && !Array.isArray(target)
      ? Object.entries(target).some(
          ([k, v]) => k === "require" || hasRequire(v),
        )
      : false;
  return Object.entries(map)
    .filter(
      ([subpath, target]) =>
        !subpath.includes("*") &&
        subpath !== "./package.json" &&
        target !== null,
    )
    .map(([subpath, target]) => ({
      subpath,
      require:
        hasRequire(target) ||
        (pkg.type !== "module" &&
          typeof target === "string" &&
          !target.endsWith(".mjs")),
    }));
};

const hasTypes = (pkg) =>
  pkg.types !== undefined ||
  pkg.typings !== undefined ||
  JSON.stringify(pkg.exports ?? {}).includes('"types"');

const run = (cmd, args, opts) =>
  spawnSync(cmd, args, { encoding: "utf8", ...opts });
const firstError = (stderr) =>
  stderr.split("\n").find((l) => /Error/.test(l)) ?? stderr.trim();

const checkPackage = async (dir) => {
  const started = Date.now();
  const pkg = readJson(path.join(dir, "package.json"));
  const failures = [];
  const work = mkdtempSync(path.join(tmpdir(), "package-contract-"));
  try {
    // 1. Pack once; every check below reads this tarball, which is what npm would publish.
    const pack = run("npm", ["pack", "--json", "--pack-destination", work], {
      cwd: dir,
    });
    if (pack.status !== 0) return [`npm pack failed:\n${pack.stderr}`];
    const tarball = path.join(
      work,
      JSON.parse(pack.stdout.slice(pack.stdout.indexOf("[")))[0].filename,
    );

    // 2. publint, on the packed tarball.
    const { publint } = await import("publint");
    const { formatMessage } = await import("publint/utils");
    const buf = readFileSync(tarball);
    const lint = await publint({
      pack: {
        tarball: buf.buffer.slice(
          buf.byteOffset,
          buf.byteOffset + buf.byteLength,
        ),
      },
      level: "warning",
      strict: true,
    });
    for (const m of lint.messages)
      failures.push(
        `publint ${m.type}: ${formatMessage(m, lint.pkg) ?? m.code}`,
      );

    // 3. attw, on the same tarball. A bin-only package has no types to resolve.
    if (hasTypes(pkg)) {
      const esmOnly =
        pkg.type === "module" &&
        !JSON.stringify(pkg.exports ?? {}).includes('"require"');
      const attw = run(path.join(root, "node_modules/.bin/attw"), [
        tarball,
        "--format",
        "ascii",
        ...(esmOnly ? ["--profile", "esm-only"] : []),
      ]);
      if (attw.status !== 0)
        failures.push(`attw:\n${attw.stdout}${attw.stderr}`);
    }

    // 4. Install the tarball where a consumer would, then load each entry and run each bin.
    const consumer = path.join(work, "consumer");
    mkdirSync(consumer);
    writeFileSync(
      path.join(consumer, "package.json"),
      '{"private":true,"type":"module"}\n',
    );
    const install = run(
      "npm",
      ["install", tarball, "--no-audit", "--no-fund", "--no-package-lock"],
      { cwd: consumer },
    );
    if (install.status !== 0) {
      failures.push(`npm install <tarball> failed:\n${install.stderr}`);
    } else {
      for (const { subpath, require } of exportEntries(pkg)) {
        const spec =
          subpath === "." ? pkg.name : `${pkg.name}/${subpath.slice(2)}`;
        const imp = run(
          "node",
          [
            "--input-type=module",
            "-e",
            `await import(${JSON.stringify(spec)})`,
          ],
          { cwd: consumer },
        );
        if (imp.status !== 0)
          failures.push(`import('${spec}') failed: ${firstError(imp.stderr)}`);
        if (require) {
          const req = run(
            "node",
            ["--input-type=commonjs", "-e", `require(${JSON.stringify(spec)})`],
            { cwd: consumer },
          );
          if (req.status !== 0)
            failures.push(
              `require('${spec}') failed: ${firstError(req.stderr)}`,
            );
        }
      }
      const bins =
        typeof pkg.bin === "string"
          ? { [pkg.name.split("/").pop()]: pkg.bin }
          : (pkg.bin ?? {});
      for (const name of Object.keys(bins)) {
        const bin = run(
          path.join(consumer, "node_modules/.bin", name),
          ["--version"],
          { cwd: consumer },
        );
        if (bin.status !== 0)
          failures.push(
            `bin ${name} --version exited ${bin.status ?? bin.error?.code}:\n${bin.stderr}`,
          );
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  const ms = Date.now() - started;
  if (ms > BUDGET_MS)
    failures.push(
      `took ${Math.round(ms / 1000)}s, over the 5-minute budget (docs/ai-sdlc/FAST-CI.md)`,
    );
  console.log(
    `${failures.length === 0 ? "ok  " : "FAIL"} ${pkg.name} (${(ms / 1000).toFixed(1)}s)`,
  );
  return failures;
};

const main = async (argv) => {
  const baseAt = argv.indexOf("--base");
  let dirs;
  if (argv.includes("--all")) {
    dirs = publishedPackages();
  } else if (baseAt !== -1) {
    const changed = changedFiles(argv[baseAt + 1]);
    dirs = changed.includes(SELF)
      ? publishedPackages()
      : publishedPackages().filter((dir) =>
          changed.some((f) => f.startsWith(`${path.relative(root, dir)}/`)),
        );
  } else {
    dirs = argv.map((d) => path.resolve(d));
  }
  if (dirs.length === 0) {
    console.log("package-contract: no published package changed");
    return 0;
  }
  let failed = 0;
  for (const dir of dirs) {
    const failures = await checkPackage(dir);
    for (const f of failures)
      console.error(`  ${f.replaceAll("\n", "\n    ")}`);
    if (failures.length > 0) failed += 1;
  }
  return failed === 0 ? 0 : 1;
};

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = await main(process.argv.slice(2));
}
