// Runs one browser test tool on the ten to-do page tests: node run.mjs <tool command...>.
// The tests are copied beside the installed tools, so their imports resolve as in a normal project,
// and the page is served from here, so no tool's own web server is part of the time.
import { spawn } from 'node:child_process';
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

const here = import.meta.dirname;
const cwd = join(here, '../../.tools/bench-browser');
rmSync(cwd, { recursive: true, force: true });
cpSync(here, cwd, { recursive: true });

const server = createServer((req, res) => {
  const js = req.url.startsWith('/app.js');
  res.setHeader('content-type', js ? 'text/javascript' : 'text/html');
  res.end(readFileSync(join(here, 'app', js ? 'app.js' : 'index.html')));
});
await new Promise((up) => server.listen(0, up));
const [bin, ...args] = process.argv.slice(2);
const child = spawn(bin, args, {
  cwd,
  stdio: 'inherit',
  env: { ...process.env, BENCH_URL: `http://localhost:${server.address().port}` },
});
process.exitCode = await new Promise((done) => child.on('exit', (code) => done(code ?? 1)));
server.close();
server.closeAllConnections();
