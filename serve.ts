import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function parsePort(argv: string[]): number {
  const flagIndex = argv.indexOf('--port');
  if (flagIndex !== -1 && argv[flagIndex + 1]) {
    const port = Number.parseInt(argv[flagIndex + 1], 10);
    if (Number.isFinite(port) && port > 0 && port < 65536) return port;
  }
  return 8080;
}

const gameRoot = resolve(import.meta.dirname ?? '.', 'game');
const port = parsePort(process.argv.slice(2));

const server = createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
  let relPath = decodeURIComponent(reqUrl.pathname);
  if (relPath === '/' || relPath === '') relPath = '/index.html';

  const safePath = normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const absPath = join(gameRoot, safePath);

  if (!absPath.startsWith(gameRoot) || !existsSync(absPath) || statSync(absPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const contentType = MIME_TYPES[extname(absPath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
  });
  createReadStream(absPath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`HELIOSWAKE server listening at http://127.0.0.1:${port}`);
});
