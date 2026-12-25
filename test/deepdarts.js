// Test op telefoonfoto's met bekende score: DeepDarts (McNally e.a., github.com/wmcnally/deep-darts), beelden via
// huggingface.co/datasets/bhabha-kapil/Dartboard-Detection-Dataset. Labels eerst omzetten naar /tmp/t/labels.json, shards uitpakken in /tmp/ds/im.
// Gebruik: node test/deepdarts.js deel aantal-delen [map-begint-met] [elke-n]. Vergelijkt steeds foto k met foto k+1 van dezelfde beurt.
const fs = require('fs'), { spawnSync } = require('child_process'); require(process.env.VIS || __dirname + '/../vision.js'); const V = Vision; Object.assign(V.OPT, JSON.parse(process.env.O || '{}'));
const [, , part, parts, pre = 'd', step = 1] = process.argv, idx = {}; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(d + '/' + e.name) : idx[d.split('/').pop() + '/' + e.name] = d + '/' + e.name; })('/tmp/ds/im');
const load = k => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', idx[k], '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e8 }).stdout; const w = Math.sqrt(r.length / 4); return { data: new Uint8ClampedArray(r), width: w, height: w }; };
const L = JSON.parse(fs.readFileSync('/tmp/t/labels.json')).filter(r => r.img_folder.startsWith(pre) && idx[r.img_folder + '/' + r.img_name]).sort((a, b) => (a.img_folder + a.img_name).localeCompare(b.img_folder + b.img_name));
const a = 9 * Math.PI / 180, S = 170 * Math.sin(a), C = 170 * Math.cos(a), REF = [[-S, C], [S, -C], [-C, -S], [C, S]];
const full = (r, p) => [r.bbox[2] + p[0] * (r.bbox[3] - r.bbox[2]), r.bbox[0] + p[1] * (r.bbox[1] - r.bbox[0])];
const o = { paar: 0, bord: 0, scheef: 0, goed: 0, geen: 0, zeker: 0, zekerGoed: 0, alt: 0 }, T = +(process.env.T || .6), err = []; let n = 0;
for (let i = 0; i + 1 < L.length; i++) {
  const p = L[i], q = L[i + 1]; if (p.img_folder !== q.img_folder || q.xy.length !== p.xy.length + 1 || p.xy.length < 5) continue; if (Math.max(...p.bbox.map((v, k) => Math.abs(v - q.bbox[k]))) > 25) continue;
  const P = p.xy.slice(4).map(x => full(p, x)), Q = q.xy.slice(4).map(x => full(q, x)), nw = Q.filter(x => !P.some(y => Math.hypot(x[0] - y[0], x[1] - y[1]) < 14)); if (nw.length !== 1) continue; if (n++ % step || (n / step | 0) % parts != part) continue;
  const A = load(p.img_folder + '/' + p.img_name); let B = load(q.img_folder + '/' + q.img_name); const w = A.width;
  if (p.bbox.some((v, k) => v !== q.bbox[k])) { const s = V.sampler(B), O = { ...A, data: new Uint8ClampedArray(w * w * 4).fill(255) }, c = [0, 0, 0]; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const [X, Y] = full(p, [(x + .5) / w, (y + .5) / w]); if (s((X - q.bbox[2]) / (q.bbox[3] - q.bbox[2]) * w, (Y - q.bbox[0]) / (q.bbox[1] - q.bbox[0]) * w, c)) for (let k = 0; k < 3; k++) O.data[(y * w + x) * 4 + k] = c[k]; else for (let k = 0; k < 3; k++) O.data[(y * w + x) * 4 + k] = A.data[(y * w + x) * 4 + k]; } B = O; }
  o.paar++; const H = V.homography(REF, q.xy.slice(0, 4).map(x => full(q, x))), t = V.ap(V.inv(H), ...nw[0]), g = V.score(...t), cal = V.calibrate(A); if (!cal || cal.q < .6) continue; o.bord++;
  const Hf = V.homography(REF, p.xy.slice(0, 4).map(x => [x[0] * w, x[1] * w])), off = Math.max(...V.CTRL.map(c => { const u = V.ap(cal.H, ...c), v = V.ap(Hf, ...c); return Math.hypot(u[0] - v[0], u[1] - v[1]); })); if (off > 12) o.scheef++;
  const d = V.detect(A, B, cal, 1).darts[0]; if (!d) { o.geen++; continue; } const ok = V.same(d, g); err.push(Math.hypot(d.x - t[0], d.y - t[1])); if (ok) o.goed++; if (d.conf >= T) { o.zeker++; if (ok) o.zekerGoed++; } else if (!ok && d.alts.some(x => V.same(x, g))) o.alt++;
  if (process.env.SHOW && !ok) console.log(q.img_folder, q.img_name, 'echt', g.m + 'x' + g.n, t.map(Math.round), 'gezien', d.m + 'x' + d.n, [d.x, d.y].map(Math.round), 'c', d.conf.toFixed(2));
}
err.sort((a, b) => a - b); console.log(JSON.stringify({ ...o, p50: +err[err.length >> 1]?.toFixed(1), p80: +err[err.length * .8 | 0]?.toFixed(1) }));
