// Halfechte test: getekende 3D-pijlen (met schaduw, ruis en lichtverschil) op foto's van echte lege borden.
const V = globalThis.Vision;
let seed = 1; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), pick = a => a[Math.floor(rnd() * a.length)];
exports.seed = s => { seed = s; }; exports.rnd = rnd; exports.gauss = gauss;
function poly(I, P, fn) { // gevulde veelhoek met 3x3 anti-aliasing
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(I.width - 1, Math.ceil(Math.max(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(I.height - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let n = 0; for (let k = 0; k < 9; k++) { const X = x + (k % 3 + .5) / 3, Y = y + (Math.floor(k / 3) + .5) / 3; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > Y) !== (P[j][1] > Y) && X < (P[j][0] - P[i][0]) * (Y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; if (c) n++; }
    if (n) fn((y * I.width + x) * 4, n / 9, x, y);
  }
}
const style = () => ({ tip: pick([[40, 40, 42], [120, 118, 112], [70, 66, 62]]), barrel: pick([[150, 148, 142], [60, 60, 62], [165, 135, 80], [110, 110, 112]]), shaft: pick([[20, 20, 22], [200, 200, 200], [190, 30, 30], [30, 60, 170]]), flight: pick([[20, 20, 24], [30, 70, 200], [220, 40, 40], [240, 210, 40], [235, 235, 235], [240, 120, 20]]) });
exports.style = style;
// Pijl met punt op (x,y); a/b = helling opzij/omhoog; L = lichtrichting voor de schaduw
function dart(I, pose, x, y, a, b, st, L) {
  const at = (s, ox, oy) => [x + a * s + ox, y + b * s + oy, s], seg = [[0, 30, 1.15, 1.15, st.tip], [30, 80, 3.2, 3.4, st.barrel], [80, 125, 2.4, 2.4, st.shaft]];
  const sh = (p) => V3(pose, p[0] + L[0] * p[2], p[1] + L[1] * p[2], 0), M = new Float32Array(I.width * I.height), hit = new Set();
  const quad = (s0, s1, r0, r1, f, dirx, diry) => [[s0, -r0], [s0, r0], [s1, r1], [s1, -r1]].map(([s, r]) => f(at(s, r * dirx, r * diry)));
  const pr = p => V3(pose, ...p), perp = f => { const p = f(at(0, 0, 0)), q = f(at(100, 0, 0)), X = f(at(0, 10, 0)), Y = f(at(0, 0, 10)); let bst = [1, 0], m = -1; for (let t = 0; t < Math.PI; t += .1) { const c = Math.cos(t), s = Math.sin(t), u = [(X[0] - p[0]) * c + (Y[0] - p[0]) * s, (X[1] - p[1]) * c + (Y[1] - p[1]) * s], v = Math.abs(u[0] * (q[1] - p[1]) - u[1] * (q[0] - p[0])); if (v > m) { m = v; bst = [c, s]; } } return bst; };
  const ds = perp(sh), dp = perp(pr), fl = rnd() * Math.PI / 2;
  for (const [s0, s1, r0, r1] of seg) poly(I, quad(s0, s1, r0, r1, sh, ...ds), (i, c) => { M[i / 4] = Math.max(M[i / 4], c); hit.add(i); });
  for (const t of [fl, fl + Math.PI / 2]) poly(I, [[115, 3], [128, 19], [152, 19], [160, 3], [160, -3], [152, -19], [128, -19], [115, -3]].map(([s, r]) => sh(at(s, r * Math.cos(t), r * Math.sin(t)))), (i, c) => { M[i / 4] = Math.max(M[i / 4], c); hit.add(i); });
  const str = L[2]; for (const i of hit) for (let c = 0; c < 3; c++) I.data[i + c] *= 1 - str * M[i / 4];
  const put = (col, k) => (i, c, X, Y) => { for (let q = 0; q < 3; q++) I.data[i + q] = I.data[i + q] * (1 - c) + col[q] * k(X, Y) * c; };
  for (const t of [fl, fl + Math.PI / 2]) poly(I, [[115, 3], [128, 19], [152, 19], [160, 3], [160, -3], [152, -19], [128, -19], [115, -3]].map(([s, r]) => pr(at(s, r * Math.cos(t), r * Math.sin(t)))), put(st.flight, () => t === fl ? 1 : .8));
  for (const [s0, s1, r0, r1, col] of seg.slice().reverse()) poly(I, quad(s0, s1, r0, r1, pr, ...dp), put(col, (X, Y) => col === st.barrel ? .8 + .35 * Math.sin((X + Y) * 1.3) : 1));
}
const V3 = (pose, x, y, z) => pose.proj(x, y, z);
exports.dart = dart;
exports.sensor = (I, sig, gain) => { const o = new Uint8ClampedArray(I.data); for (let i = 0; i < o.length; i += 4) { const n = gauss() * sig * .8; for (let c = 0; c < 3; c++) o[i + c] = I.data[i + c] * gain + n + gauss() * sig * .6; } return { data: o, width: I.width, height: I.height }; };
exports.throwAt = () => { if (rnd() < .5) { const t = pick([[0, 103], [0, 103], [0, 0], [-32, -98], [55, 156], [-100, -125]]); return [t[0] + gauss() * 16, t[1] + gauss() * 16]; } const r = Math.sqrt(rnd()) * 180, a = rnd() * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a)]; };
exports.pose3 = () => [gauss() * .09, .08 + gauss() * .12];
