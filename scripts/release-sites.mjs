// Deploy the sites that changed since their live commit, and nothing else.
//
//   VERCEL_TOKEN=... node scripts/release-sites.mjs            report only
//   VERCEL_TOKEN=... node scripts/release-sites.mjs --deploy   deploy what changed
//     --app <name>  this site, changed or not
//     --shared      count the lockfile and root config too (the Monday run)
//
// Vercel builds the commit itself from GitHub, so the production env vars (several are
// "sensitive", which Vercel never hands to an outside build) reach the build as before.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TEAM = 'team_sZpUs6MAa1BKXZJY6Hq2nfnh';
const POLL_MS = 10_000;
const DEPLOY_TIMEOUT_MS = 900_000;

// Project ids are public identifiers. `reads` is every folder the build takes files from.
export const SITES = {
  landing: {
    project: 'prj_Xa4DRymy0VuqiAGhIb5MaNCgGRE3',
    name: 'interlace-landing',
    reads: ['apps/landing/'],
  },
  registry: {
    project: 'prj_veNDMyIAMCyi7fSLVo0ebphyaFoe',
    name: 'ds-interlace-tools',
    reads: ['apps/registry/', 'packages/ui/'],
  },
  storybook: {
    project: 'prj_JyWHBGJ5K3UOeBbRyNIZA6MoRGkf',
    name: 'storybook-interlace-tools',
    reads: ['apps/storybook/', 'packages/ui/'],
  },
  npm: {
    project: 'prj_xOIGQFa5BCtJ5ktphPuQiQ8hmnTl',
    name: 'npm-interlace-tools',
    reads: ['apps/npm/', 'packages/ui/'],
  },
  'typescript-benchmarks': {
    project: 'prj_TsXTngp3wpnzcJ4MUjORpWzHJYud',
    name: 'typescript-benchmarks',
    reads: ['apps/typescript-benchmarks/', 'benchmarks/typescript/'],
  },
};

const SHARED = ['package-lock.json', 'package.json', 'turbo.json', 'tsconfig.base.json', '.nvmrc'];
const UNSHIPPED = /(?:^|\/)__tests__\/|\.test\.[cm]?[jt]sx?$|^apps\/storybook\/visual\//u;

/** The first changed file that this site ships, or undefined. */
export function changedFile(site, files, shared = false) {
  return files.find(
    (file) =>
      (shared && SHARED.includes(file)) ||
      (!UNSHIPPED.test(file) && site.reads.some((folder) => file.startsWith(folder))),
  );
}

async function vercel(path, body, retries = body ? 0 : 3) {
  const response = await fetch(
    `https://api.vercel.com${path}${path.includes('?') ? '&' : '?'}teamId=${TEAM}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
        'Content-Type': 'application/json',
      },
      ...(body && { body: JSON.stringify(body) }),
    },
  ).catch((error) => {
    if (retries === 0) throw error;
  });
  // Reads are retried after a dropped connection; a deploy request never is, it could start two.
  if (!response) return vercel(path, body, retries - 1);
  const json = await response.json();
  if (!response.ok)
    throw new Error(`Vercel ${response.status} on ${path.split('?')[0]}: ${json.error?.message}`);
  return json;
}

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 67_108_864 }).trim();

/** Why this site should deploy, or undefined when what is live is current. */
async function reason(site, shared) {
  const project = await vercel(`/v9/projects/${site.project}`);
  const live = project.targets?.production?.meta?.githubCommitSha;
  let files;
  try {
    files = git('diff', '--name-only', '--no-renames', live, 'HEAD').split('\n');
  } catch {
    return `live commit unknown (${live})`; // deploy rather than silently never ship
  }
  return changedFile(site, files, shared);
}

async function deploy(site, sha) {
  const { id } = await vercel('/v13/deployments?forceNew=1', {
    name: site.name,
    project: site.project,
    target: 'production',
    gitSource: { type: 'github', org: 'ofri-peretz', repo: 'interlace', ref: 'main', sha },
  });
  const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { readyState } = await vercel(`/v13/deployments/${id}`);
    if (readyState === 'READY') return;
    if (readyState === 'ERROR' || readyState === 'CANCELED')
      throw new Error(`${site.name}: ${id} ended ${readyState}`);
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  throw new Error(`${site.name}: ${id} was not ready in time`);
}

async function main(argv) {
  const forced = argv.includes('--app') ? argv[argv.indexOf('--app') + 1] : '';
  if (forced && !Object.keys(SITES).includes(forced)) {
    throw new Error(`unknown site "${forced}"; one of: ${Object.keys(SITES).join(', ')}`);
  }
  const sha = git('rev-parse', 'HEAD');
  const results = await Promise.allSettled(
    Object.entries(SITES)
      .filter(([key]) => !forced || key === forced)
      .map(async ([key, site]) => {
        const why = forced ? 'asked for' : await reason(site, argv.includes('--shared'));
        console.log(`${key}: ${why ? `deploy (${why})` : 'current'}`);
        if (!why || !argv.includes('--deploy')) return;
        await deploy(site, sha);
        console.log(`${key}: live at ${sha.slice(0, 9)}`);
      }),
  );
  for (const { reason: error } of results.filter((result) => result.status === 'rejected')) {
    console.log(`::error::${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
