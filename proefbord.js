// Proefbord: een getekend dartbord met 3D-pijlen, dat zich voordoet als camera.
// Zo is de hele app te proberen zonder dartbord. De herkenning krijgt alleen het plaatje te zien.
(function (G) {
  'use strict';
  const V = G.Vision;
  function face() { // plat bord, 2 px per mm
    const S = 960, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), k = 2;
    x.fillStyle = '#7d6a55'; x.fillRect(0, 0, S, S); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 230 : 0},${i % 2 ? 200 : 0},.07)`; x.fillRect(Math.random() * S, Math.random() * S, 3, 3); }
    x.translate(S / 2, S / 2); x.scale(k, k); x.fillStyle = '#17171a'; x.beginPath(); x.arc(0, 0, 225, 0, 7); x.fill();
    const seg = (r0, r1, i, f) => { const a = (i * 18 - 99) * Math.PI / 180, b = a + Math.PI / 10; x.fillStyle = f; x.beginPath(); x.arc(0, 0, r1, a, b); x.arc(0, 0, r0, b, a, true); x.fill(); };
    for (let i = 0; i < 20; i++) { seg(16, 162, i, i % 2 ? '#dcc9a3' : '#1e1d1f'); seg(99, 107, i, i % 2 ? '#127a43' : '#c1272d'); seg(162, 170, i, i % 2 ? '#127a43' : '#c1272d'); }
    x.fillStyle = '#127a43'; x.beginPath(); x.arc(0, 0, 15.9, 0, 7); x.fill(); x.fillStyle = '#c1272d'; x.beginPath(); x.arc(0, 0, 6.35, 0, 7); x.fill();
    for (let i = 0; i < 4000; i++) { const r = 165 * Math.sqrt(Math.random()), a = Math.random() * 7; x.fillStyle = i % 2 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.07)'; x.fillRect(r * Math.cos(a), r * Math.sin(a), 1.2, 1.2); }
    x.strokeStyle = '#b9bcc0'; x.lineWidth = 1.1; for (const r of [6.35, 15.9, 99, 107, 162, 170]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    for (let i = 0; i < 20; i++) { const a = (i * 18 + 9) * Math.PI / 180; x.beginPath(); x.moveTo(16 * Math.sin(a), -16 * Math.cos(a)); x.lineTo(174 * Math.sin(a), -174 * Math.cos(a)); x.stroke(); }
    x.fillStyle = '#e8e8e8'; x.font = '600 25px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; V.NUM.forEach((n, i) => { const a = i * 18 * Math.PI / 180; x.fillText(n, 195 * Math.sin(a), -195 * Math.cos(a)); });
    return x.getImageData(0, 0, S, S);
  }
  function camera(w, h) { // camera ongeveer 38 graden opzij, iets lager dan het bord
    const f = 1.05 * w, yaw = .62, pitch = -.16, D = 1.62 * f * 340 / h / 1.0, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const col = (x, y, z) => { const X = cy * x + sy * z, Z = -sy * x + cy * z, Y = cp * y - sp * Z, Q = sp * y + cp * Z; return [X, -Y, -Q]; };
    const a = col(1, 0, 0), b = col(0, 1, 0), m = [f * a[0] + w / 2 * a[2], f * b[0] + w / 2 * b[2], w / 2 * D, f * a[1] + h / 2 * a[2], f * b[1] + h / 2 * b[2], h / 2 * D, a[2], b[2], D]; return m.map(v => v / D);
  }
  const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());
  function poly(I, P, fn) {
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(I.width - 1, Math.ceil(Math.max(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(I.height - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let n = 0; for (let k = 0; k < 9; k++) { const X = x + (k % 3 + .5) / 3, Y = y + (Math.floor(k / 3) + .5) / 3; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > Y) !== (P[j][1] > Y) && X < (P[j][0] - P[i][0]) * (Y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; if (c) n++; } if (n) fn((y * I.width + x) * 4, n / 9); }
  }
  class Proefbord {
    constructor(w = 1280, h = 720) {
      this.w = w; this.h = h; this.H = camera(w, h); this.pose = V.pose(this.H, w, h); const F = face(), Hi = V.inv(this.H), I = new Uint8ClampedArray(w * h * 4), p = [0, 0, 0], S = V.sampler(F);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0; for (const [u, v] of [[.25, .25], [.75, .75], [.25, .75], [.75, .25]]) { const [X, Y] = V.ap(Hi, x + u, y + v); if (S(480 + X * 2, 480 - Y * 2, p)) { r += p[0]; g += p[1]; b += p[2]; } else { r += 105; g += 90; b += 74; } } const i = (y * w + x) * 4; I[i] = r / 4; I[i + 1] = g / 4; I[i + 2] = b / 4; I[i + 3] = 255; }
      this.bg = { data: I, width: w, height: h }; this.scene = { data: new Uint8ClampedArray(I), width: w, height: h }; this.darts = 0; this.last = null; this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h; this.cx = this.canvas.getContext('2d', { willReadFrequently: true }); this.push();
      this.style = { tip: [70, 68, 66], barrel: [168, 166, 160], shaft: [24, 24, 26], flight: [[230, 120, 20], [30, 80, 210], [235, 235, 235]][Math.floor(Math.random() * 3)] };
    }
    push() { const o = new Uint8ClampedArray(this.scene.data); for (let i = 0; i < o.length; i += 4) { const n = (Math.random() - .5) * 7; o[i] += n; o[i + 1] += n; o[i + 2] += n; } this.cx.putImageData(new ImageData(o, this.w, this.h), 0, 0); }
    clear() { this.hist = []; this.bounced = false; this.scene.data.set(this.bg.data); this.darts = 0; this.push(); }
    bounce() { // pijl raakt het bord even en valt dan op de grond
      const keep = new Uint8ClampedArray(this.scene.data), n = this.darts, l = this.last; this.throwAt(...this.aim()); this.hist.pop(); this.darts = n; this.last = l; this.bounced = true;
      setTimeout(() => { this.scene.data.set(keep); this.push(); }, 220);
    }
    fall() { const f = this.hist.pop(); if (f) { this.scene.data.set(f); this.darts--; this.push(); } } // de laatste pijl valt alsnog uit
    aim() { const T = [[0, 103], [0, 103], [-32, -98], [0, 0], [0, 60], [97, 0], [0, 166]], t = T[Math.floor(Math.random() * T.length)]; return [t[0] + gauss() * 13, t[1] + gauss() * 13]; }
    throwAt(x, y) {
      this.hist.push(new Uint8ClampedArray(this.scene.data)); this.bounced = false;
      const I = this.scene, a = gauss() * .07, b = .08 + gauss() * .07, L = [.35, -.45], st = this.style, at = (s, ox, oy) => [x + a * s + ox, y + b * s + oy, s];
      const sh = p => this.pose.proj(p[0] + L[0] * p[2], p[1] + L[1] * p[2], 0), pr = p => this.pose.proj(...p), seg = [[0, 30, 1.2, st.tip], [30, 80, 3.3, st.barrel], [80, 125, 2.4, st.shaft]], fl = Math.random() * 1.5;
      const side = f => { const p = f(at(0, 0, 0)), q = f(at(100, 0, 0)); let best = [1, 0], m = -1; for (let t = 0; t < 3.1; t += .1) { const c = Math.cos(t), s = Math.sin(t), u = f(at(0, 10 * c, 10 * s)), v = Math.abs((u[0] - p[0]) * (q[1] - p[1]) - (u[1] - p[1]) * (q[0] - p[0])); if (v > m) { m = v; best = [c, s]; } } return best; };
      const quad = (s0, s1, r, f, d) => [[s0, -r], [s0, r], [s1, r], [s1, -r]].map(([s, q]) => f(at(s, q * d[0], q * d[1]))), fly = (t, f) => [[115, 3], [128, 19], [152, 19], [160, 3], [160, -3], [152, -19], [128, -19], [115, -3]].map(([s, r]) => f(at(s, r * Math.cos(t), r * Math.sin(t))));
      const M = new Map(), add = (i, c) => M.set(i, Math.max(M.get(i) || 0, c)), ds = side(sh), dp = side(pr);
      for (const [s0, s1, r] of seg) poly(I, quad(s0, s1, r, sh, ds), add); for (const t of [fl, fl + Math.PI / 2]) poly(I, fly(t, sh), add);
      for (const [i, c] of M) for (let q = 0; q < 3; q++) I.data[i + q] *= 1 - .3 * c;
      const put = (col, k) => (i, c) => { for (let q = 0; q < 3; q++) I.data[i + q] = I.data[i + q] * (1 - c) + col[q] * k * c; };
      poly(I, fly(fl, pr), put(st.flight, 1)); poly(I, fly(fl + Math.PI / 2, pr), put(st.flight, .78)); for (const [s0, s1, r, col] of seg.slice().reverse()) poly(I, quad(s0, s1, r, pr, dp), put(col, 1));
      this.darts++; this.last = { x, y, ...V.score(x, y) }; this.push();
    }
  }
  G.Proefbord = Proefbord;
})(window);
