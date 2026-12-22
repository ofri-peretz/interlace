// Times one language server the way an editor uses it, over stdio:
//   BENCH_S       start the server and open a file, until it reports the planted error
//   BENCH_EDIT_S  add a line above it, until the error is reported one line lower
//   BENCH_RSS_MB  memory of the server and its children at that point
// Exits 1 if either never happens, so a server that says nothing cannot be timed.
//   node lsp-driver.mjs <file> <server command...>
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [file, bin, ...args] = process.argv.slice(2);
const uri = pathToFileURL(resolve(file)).href;
const root = pathToFileURL(process.cwd()).href;
const text = readFileSync(file, 'utf8').replace(/\n*$/, '\n');
// One line that is wrong for a type checker and for a linter alike.
const line = text.split('\n').length - 1;
const bad = "export function __p(): number { debugger; return 'x'; }\n";

const t0 = performance.now();
const child = spawn(bin, args, {
  detached: true,
  stdio: ['pipe', 'pipe', 'ignore'],
});
const stop = () => {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // already gone
  }
};
const fail = (why) => {
  console.error(why);
  stop();
  process.exit(1);
};
const LIMIT_S = +(process.env.BENCH_LSP_LIMIT_S ?? 120);
const limit = setTimeout(() => fail(`no answer in ${LIMIT_S} s`), LIMIT_S * 1000);
child.on('exit', (c) => fail(`server exited ${c}`));

const waiting = new Map();
let id = 0;
let pushed = () => {};
const send = (m) => {
  const body = JSON.stringify({ jsonrpc: '2.0', ...m });
  child.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
const request = (method, params) =>
  new Promise((ok) => {
    waiting.set(++id, ok);
    send({ id, method, params });
  });

let buf = Buffer.alloc(0);
child.stdout.on('data', (d) => {
  buf = Buffer.concat([buf, d]);
  for (;;) {
    const end = buf.indexOf('\r\n\r\n');
    if (end < 0) return;
    const n = +/Content-Length: (\d+)/i.exec(buf.subarray(0, end).toString())[1];
    if (buf.length < end + 4 + n) return;
    const m = JSON.parse(buf.subarray(end + 4, end + 4 + n).toString());
    buf = buf.subarray(end + 4 + n);
    if (m.method && m.id != null) {
      // The server asks the editor something: no settings, and yes to every registration.
      const result = m.method === 'workspace/configuration' ? m.params.items.map(() => null) : null;
      send({ id: m.id, result });
    } else if (m.method === 'textDocument/publishDiagnostics' && m.params.uri === uri) {
      pushed(m.params.diagnostics);
    } else if (m.id != null) {
      waiting.get(m.id)?.(m.result);
      waiting.delete(m.id);
    }
  }
});

const init = await request('initialize', {
  processId: process.pid,
  rootUri: root,
  workspaceFolders: [{ uri: root, name: 'corpus' }],
  capabilities: {
    workspace: { configuration: true, workspaceFolders: true },
    textDocument: { publishDiagnostics: {}, diagnostic: {}, synchronization: {} },
  },
});
const pull = !!init.capabilities.diagnosticProvider;
const onLine = (ds, n) => ds.some((d) => d.range.start.line === n);

// Resolves once the server reports an error on line `n`.
async function until(n) {
  if (!pull) return new Promise((ok) => (pushed = (ds) => onLine(ds, n) && ok()));
  for (;;) {
    const r = await request('textDocument/diagnostic', { textDocument: { uri } });
    if (r?.items && onLine(r.items, n)) return;
    await new Promise((ok) => setTimeout(ok, 5));
  }
}

send({ method: 'initialized', params: {} });
const opened = until(line);
send({
  method: 'textDocument/didOpen',
  params: {
    textDocument: {
      uri,
      languageId: /\.[cm]?js$/.test(file) ? 'javascript' : 'typescript',
      version: 1,
      text: text + bad,
    },
  },
});
await opened;
const t1 = performance.now();
const moved = until(line + 1);
send({
  method: 'textDocument/didChange',
  params: { textDocument: { uri, version: 2 }, contentChanges: [{ text: `${text}\n${bad}` }] },
});
await moved;
const t2 = performance.now();
clearTimeout(limit);
// `detached` gave the server its own session, so -g finds every process it started.
const rss = spawnSync('ps', ['-o', 'rss=', '-g', String(child.pid)], { encoding: 'utf8' }).stdout;
const kb = rss.split('\n').reduce((sum, l) => sum + Number(l), 0);
console.log(`BENCH_S ${((t1 - t0) / 1000).toFixed(4)}`);
console.log(`BENCH_EDIT_S ${((t2 - t1) / 1000).toFixed(4)}`);
console.log(`BENCH_RSS_MB ${Math.round(kb / 1024)}`);
stop();
process.exit(0);
