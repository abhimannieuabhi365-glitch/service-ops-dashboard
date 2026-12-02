import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDataset } from './lib/data.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const { rows, quality } = readDataset(path.join(root, 'service-usage.json'));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/usage') {
    const service = (url.searchParams.get('service') || '').trim().toLowerCase();
    const from = url.searchParams.get('from') || '';
    const to = url.searchParams.get('to') || '';
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const data = rows.filter(r => (!service || r.service === service) && (!from || r.date >= from) && (!to || r.date <= to) && (!q || `${r.service} ${r.region}`.includes(q)));
    res.writeHead(200, { 'content-type': types['.json'], 'cache-control': 'no-store' });
    res.end(JSON.stringify({ data, quality, services: [...new Set(rows.map(r => r.service))].sort() }));
    return;
  }
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.resolve(root, 'public', `.${requested}`);
  if (!file.startsWith(path.resolve(root, 'public') + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Service Ops Dashboard running at http://localhost:${port}`));
