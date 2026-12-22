// A language server small enough to read, for run.test.mjs. It reports the line holding
// `debugger`; given `silent`, it reports nothing, as a server that found no problem would.
import { argv, stdin, stdout } from 'node:process';

const send = (m) => {
  const body = JSON.stringify({ jsonrpc: '2.0', ...m });
  stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
const report = (uri, text) => {
  const line = text.split('\n').findIndex((l) => l.includes('debugger'));
  const range = { start: { line, character: 0 }, end: { line, character: 1 } };
  const diagnostics = argv[2] === 'silent' ? [] : [{ range, message: 'debugger' }];
  send({ method: 'textDocument/publishDiagnostics', params: { uri, diagnostics } });
};
let buf = '';
stdin.on('data', (d) => {
  buf += d;
  for (
    let m;
    (m = /^Content-Length: (\d+)\r\n\r\n/.exec(buf)) && buf.length >= m[0].length + +m[1];
  ) {
    const { id, method, params } = JSON.parse(buf.slice(m[0].length, m[0].length + +m[1]));
    buf = buf.slice(m[0].length + +m[1]);
    if (method === 'initialize') send({ id, result: { capabilities: {} } });
    if (method === 'textDocument/didOpen')
      report(params.textDocument.uri, params.textDocument.text);
    if (method === 'textDocument/didChange')
      report(params.textDocument.uri, params.contentChanges[0].text);
  }
});
