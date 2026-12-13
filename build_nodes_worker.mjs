// 把 public/nodes.txt、public/data.json、public/index.html 打包成单文件 Worker，
// 供 CI 用 CF API 直接 PUT 到 workers/scripts/nodes（静态托管备用清单）。
import fs from 'node:fs';
import path from 'node:path';

const base = process.env.PUBLIC_DIR || 'public';
const read = (name, fallback = '') => {
  const p = path.join(base, name);
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return fallback;
  }
};

const NODES = read('nodes.txt');
const DATA = read('data.json', '[]');
const INDEX = read('index.html', '<!doctype html><meta charset="utf-8"><h1>nodes.txt</h1>');

const worker = `const NODES=${JSON.stringify(NODES)};
const DATA=${JSON.stringify(DATA)};
const INDEX=${JSON.stringify(INDEX)};
const H = (t) => ({ 'content-type': t, 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
export default {
  async fetch(req) {
    const p = new URL(req.url).pathname;
    if (p.endsWith('/nodes.txt')) return new Response(NODES, { headers: H('text/plain; charset=utf-8') });
    if (p.endsWith('/data.json')) return new Response(DATA, { headers: H('application/json; charset=utf-8') });
    if (p === '/' || p === '') return new Response(INDEX, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    return new Response(NODES, { headers: H('text/plain; charset=utf-8') });
  }
};
`;

const meta = { main_module: 'index.js', compatibility_date: '2025-05-01', bindings: [] };
fs.writeFileSync('worker.js', worker);
fs.writeFileSync('metadata.json', JSON.stringify(meta));
console.log(`built worker.js (${Buffer.byteLength(worker)} bytes), nodes lines=${NODES.split('\n').filter(Boolean).length}`);
