// Serves fixtures/site/ for the kit's own tests: `/clean/` is site/clean/index.html, and any path
// that is not a file answers 404 with site/_not-found/index.html. Not published.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./site/', import.meta.url));
const port = Number(process.env.PORT ?? 4180);

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
  const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
  const found = file.startsWith(root) && existsSync(file) && statSync(file).isFile();
  res.writeHead(found ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
  res.end(readFileSync(found ? file : join(root, '_not-found/index.html')));
}).listen(port, '127.0.0.1');
