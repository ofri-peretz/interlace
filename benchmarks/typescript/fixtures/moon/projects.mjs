// moon links two packages only for a "*" or "workspace:" version; turbo, nx and lage also follow
// "^2.2.4". Write each package's workspace dependencies into its moon.yml, so all four run one graph.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const manifests = new Map(
  readdirSync('packages')
    .filter((d) => existsSync(`packages/${d}/package.json`))
    .map((d) => [d, JSON.parse(readFileSync(`packages/${d}/package.json`, 'utf8'))]),
);
const idOf = new Map([...manifests].map(([dir, m]) => [m.name, dir]));
for (const [dir, m] of manifests) {
  const deps = Object.keys({ ...m.dependencies, ...m.devDependencies, ...m.optionalDependencies });
  const ids = deps.filter((d) => idOf.has(d) && d !== m.name).map((d) => idOf.get(d));
  writeFileSync(`packages/${dir}/moon.yml`, `dependsOn: ${JSON.stringify(ids)}\n`);
}
