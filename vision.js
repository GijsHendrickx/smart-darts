// Beeldherkenning: bord vinden (kalibratie) en per worp de punt van de nieuwe pijl bepalen.
// Bordcoördinaten zijn in mm, (0,0) = bull, y omhoog, 20 bovenaan.
(function (G) {
  'use strict';
  const NUM = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const R = { bull: 6.35, outer: 15.9, t0: 99, t1: 107, d0: 162, d1: 170 };
  const { hypot, atan2, sin, cos, PI, max, min, abs, round, floor, ceil, sqrt } = Math;

  // ---------- 3x3-matrices ----------
  const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
  const inv = m => {
    const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, t = a * A + b * B + c * C;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / t);
  };
  const ap = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
  function solve(A, b) { // Gauss-eliminatie
    const n = b.length; A = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (abs(A[r][c]) > abs(A[p][c])) p = r;
      if (abs(A[p][c]) < 1e-12) return null;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j]; }
    }
    return A.map((r, i) => r[n] / r[i]);
  }
  function homography(src, dst) { // 4 punten
    const A = [], b = [];
    src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v); });
    const h = solve(A, b); return h && [...h, 1];
  }
  // Vier vaste punten op de buitenrand van de dubbelring, op de draden: 20|1, 6|10, 3|19, 11|14
  const CTRL = [9, 99, 189, 279].map(d => [R.d1 * sin(d * PI / 180), R.d1 * cos(d * PI / 180)]);

  function score(x, y) {
    const r = hypot(x, y);
    if (r <= R.bull) return { n: 25, m: 2, s: 50 };
    if (r <= R.outer) return { n: 25, m: 1, s: 25 };
    if (r > R.d1) return { n: 0, m: 0, s: 0 };
    const n = NUM[((round(atan2(x, y) * 10 / PI) % 20) + 20) % 20];
    const m = r >= R.d0 ? 2 : r >= R.t0 && r <= R.t1 ? 3 : 1;
    return { n, m, s: n * m };
  }
  const OPT = { lo: .42, sp: .16, sh: .15, side: .4, low: .6, gap: 22, lmin: 1.3, lmax: 1.75, kort: 1, ext: 0, eo: 1.5, eg: 6, em: 0, free: 45, up: 40, tol: 1, reg: 3, rest: .001, recht: 12, dicht: .6, ruis: .4 };
  const same = (a, b) => a.n === b.n && a.m === b.m;
  // Welke andere vakken liggen binnen `err` mm? Dichtstbijzijnde eerst.
  function near(x, y, err) {
    const s0 = score(x, y), out = [];
    for (let r = .5; r <= err; r += .5) for (let a = 0; a < 24; a++) {
      const s = score(x + r * cos(a * PI / 12), y + r * sin(a * PI / 12));
      if (!same(s, s0) && !out.some(o => same(o, s))) out.push({ ...s, d: r });
    }
    return out;
  }

  // ---------- kleuren ----------
  function classify(d, i, soft) { // 1 rood, 2 groen, 0 overig
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = max(r, g, b), mn = min(r, g, b), c = mx - mn;
    if (mx < 38 || c < (soft ? .2 : .27) * mx || soft && c < 30) return 0; // soft: na witbalans zijn kleuren fletser en krijgt zwart een zweem
    if (mx === r) { const h = (g - b) / c; return c > (soft ? .27 : .42) * mx && h < .36 && h > -.45 ? 1 : 0; }
    if (mx === g) return (b - r) / c > -.35 ? 2 : 0;
    return (r - g) / c < -.62 ? 2 : 0; // blauwig groen
  }
  function shrink(img, W) {
    const { data: d, width: w, height: h } = img;
    if (w <= W) return { img, k: 1 };
    const k = w / W, H = round(h / k), o = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = floor(x * k), x1 = max(x0 + 1, min(w, floor((x + 1) * k))), y0 = floor(y * k), y1 = max(y0 + 1, min(h, floor((y + 1) * k)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * w + u) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      const j = (y * W + x) * 4; o[j] = r / n; o[j + 1] = g / n; o[j + 2] = b / n; o[j + 3] = 255;
    }
    return { img: { data: o, width: W, height: H }, k };
  }
  function components(mask, w, h) { // 8-verbonden; geeft lijsten met pixelindexen
    const seen = new Uint8Array(w * h), out = [];
    for (let s = 0; s < w * h; s++) if (mask[s] && !seen[s]) {
      const q = [s]; seen[s] = 1;
      for (let i = 0; i < q.length; i++) {
        const p = q[i], x = p % w, y = (p / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const n = Y * w + X; if (mask[n] && !seen[n]) { seen[n] = 1; q.push(n); }
        }
      }
      out.push(q);
    }
    return out.sort((a, b) => b.length - a.length);
  }
  function dilate(m, w, h, r) { // vierkant, gescheiden
    const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; if (x - last <= r) t[y * w + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= r) t[y * w + x] = 1; } }
    for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (t[y * w + x]) last = y; if (y - last <= r) o[y * w + x] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (t[y * w + x]) last = y; if (last - y <= r) o[y * w + x] = 1; } }
    return o;
  }

  // ---------- kalibratie ----------
  function fitEllipse(P) { // kleinste kwadraten: ax²+bxy+cy²+dx+ey=1, gecentreerd en geschaald
    let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= P.length; my /= P.length;
    let s = 0; for (const p of P) s += hypot(p[0] - mx, p[1] - my); s /= P.length;
    const A = Array.from({ length: 5 }, () => Array(5).fill(0)), B = Array(5).fill(0);
    for (const p of P) { const x = (p[0] - mx) / s, y = (p[1] - my) / s, v = [x * x, x * y, y * y, x, y]; for (let i = 0; i < 5; i++) { B[i] += v[i]; for (let j = 0; j < 5; j++) A[i][j] += v[i] * v[j]; } }
    const q = solve(A, B); if (!q) return null;
    const [a, b, c, d, e] = q, D = 4 * a * c - b * b; if (D <= 0) return null;
    const x0 = (b * e - 2 * c * d) / D, y0 = (b * d - 2 * a * e) / D, F = 1 + a * x0 * x0 + b * x0 * y0 + c * y0 * y0;
    const t = .5 * atan2(b, a - c), ct = cos(t), st = sin(t);
    const l1 = a * ct * ct + b * ct * st + c * st * st, l2 = a * st * st - b * ct * st + c * ct * ct;
    if (F / l1 <= 0 || F / l2 <= 0) return null;
    return { x: x0 * s + mx, y: y0 * s + my, a: sqrt(F / l1) * s, b: sqrt(F / l2) * s, t };
  }
  const ellDist = (e, x, y) => { const c = cos(e.t), s = sin(e.t), u = ((x - e.x) * c + (y - e.y) * s) / e.a, v = (-(x - e.x) * s + (y - e.y) * c) / e.b, r = hypot(u, v); return (r - 1) * hypot(x - e.x, y - e.y) / (r || 1); };

  // Homografie uit ellips van de dubbelring + beeld van de bull + draaiing
  function fromEllipse(e, bx, by, phi) {
    const c = cos(e.t), s = sin(e.t), A = [e.a * c, -e.b * s, e.x, e.a * s, e.b * c, e.y, 0, 0, 1];
    let [px, py] = ap(inv(A), bx, by), r = hypot(px, py); if (r > .6) { px *= .6 / r; py *= .6 / r; r = .6; }
    const g = 1 / sqrt(1 - r * r), k = r > 1e-9 ? (g - 1) / (r * r) : 0; // Lorentz-boost: cirkel blijft cirkel, 0 -> p
    const L = [1 + k * px * px, k * px * py, g * px, k * px * py, 1 + k * py * py, g * py, g * px, g * py, g];
    const cp = cos(phi), sp = sin(phi), Q = [cp / R.d1, sp / R.d1, 0, sp / R.d1, -cp / R.d1, 0, 0, 0, 1]; // spiegelt: y omhoog -> y omlaag
    const H = mul(A, mul(L, Q)); return H.map(v => v / H[8]);
  }
  // Paren meetpunten aan weerszijden van elke rand, met het verwachte teken
  const PAIRS = (() => {
    const P = [], pol = (r, d) => [r * sin(d * PI / 180), r * cos(d * PI / 180)];
    for (let k = 0; k < 20; k++) {
      const blk = k % 2 ? -1 : 1; // 20 is zwart/rood
      for (const r of [40, 55, 70, 85, 118, 130, 142, 154]) P.push([...pol(r, k * 18 + 9 - 150 / r), ...pol(r, k * 18 + 9 + 150 / r), blk, 1]);
      for (const r of [103, 166]) P.push([...pol(r, k * 18 + 9 - 260 / r), ...pol(r, k * 18 + 9 + 260 / r), blk, 0]);
      for (const a of [-5, 0, 5]) {
        for (const [ri, ro] of [[104.5, 109.8], [96.2, 101.5], [159.2, 164.5]]) { // kleurring tegenover zwart/wit
          const inRing = ri === 104.5, q = pol(inRing ? ri : ro, k * 18 + a), z = pol(inRing ? ro : ri, k * 18 + a); P.push([...q, ...z, 1, 2]);
        }
        P.push([...pol(167, k * 18 + a), ...pol(173, k * 18 + a), 1, 2]);
      }
    }
    for (let a = 0; a < 360; a += 30) { P.push([...pol(3.8, a), ...pol(10.5, a), 1, 0], [...pol(12.5, a), ...pol(19, a), 1, 2]); }
    return P;
  })();
  // Witbalans: lampen en camera's kleuren het beeld soms zo groen of geel dat rood en groen niet meer te scheiden zijn.
  // Zet per kleur het donkerste en lichtste deel van het beeld gelijk. Geeft [verschuiving, versterking] per kleur.
  function balance(img, box = { x: 0, y: 0, w: img.width, h: img.height }) {
    const { data: d, width: w } = img, st = max(1, floor(sqrt(box.w * box.h / 40000)));
    return [0, 1, 2].map(c => { const H = new Uint32Array(256); let t = 0; for (let y = box.y; y < box.y + box.h; y += st) for (let x = box.x; x < box.x + box.w; x += st) { H[d[(y * w + x) * 4 + c]]++; t++; } const q = f => { let a = 0, v = 0; while (v < 255 && (a += H[v]) < t * f) v++; return v; }; const lo = q(.05), hi = q(.9); return [lo, min(6, 200 / max(12, hi - lo))]; });
  }
  const balanced = (img, wb) => { const o = new Uint8ClampedArray(img.data); for (let i = 0; i < o.length; i += 4) for (let c = 0; c < 3; c++) o[i + c] = (o[i + c] - wb[c][0]) * wb[c][1] + 10; return { data: o, width: img.width, height: img.height }; };
  function sampler(img, wb) {
    if (wb) { const S = sampler(img); return (x, y, o) => { if (!S(x, y, o)) return false; for (let c = 0; c < 3; c++) o[c] = max(0, min(255, (o[c] - wb[c][0]) * wb[c][1] + 10)); return true; }; }
    const { data: d, width: w, height: h } = img;
    return (x, y, o) => { x -= .5; y -= .5; const X = floor(x), Y = floor(y); if (X < 0 || Y < 0 || X >= w - 1 || Y >= h - 1) return false; const fx = x - X, fy = y - Y, i = (Y * w + X) * 4, j = i + w * 4; for (let c = 0; c < 3; c++) o[c] = (d[i + c] * (1 - fx) + d[i + 4 + c] * fx) * (1 - fy) + (d[j + c] * (1 - fx) + d[j + 4 + c] * fx) * fy; return true; };
  }
  function fitQuality(S, H) { // 0..1: hoe goed past het bordpatroon
    const p = [0, 0, 0], q = [0, 0, 0]; let sum = 0;
    for (const [x1, y1, x2, y2, sg, kind] of PAIRS) {
      const a = ap(H, x1, y1), b = ap(H, x2, y2); if (!S(a[0], a[1], p) || !S(b[0], b[1], q)) continue;
      const lp = p[0] + p[1] + p[2] + 30, lq = q[0] + q[1] + q[2] + 30; let v;
      if (kind === 1) v = sg * (lq - lp) / (lp + lq) * 2.2;                            // donker | licht
      else if (kind === 0) v = sg * ((p[0] - p[1]) / lp - (q[0] - q[1]) / lq) * 2.2;     // rood | groen
      else { const c = s => { const l = s[0] + s[1] + s[2] + 30; return abs((s[0] - s[1]) / l - .06); }; v = (c(p) - c(q)) * 3.5; } // kleur | geen kleur
      sum += max(-1, min(1, v));
    }
    return sum / PAIRS.length;
  }
  function refine(S, H, step, stop) { // schuif de vier controlepunten tot het patroon het best past
    let P = CTRL.map(c => ap(H, ...c)), best = fitQuality(S, H);
    const evalP = Q => { const h = homography(CTRL, Q); return h ? [fitQuality(S, h), h] : [-9, null]; };
    const moves = [];
    for (let i = 0; i < 4; i++) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) moves.push(P.map((_, j) => j === i ? [x, y] : [0, 0]));
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) moves.push(P.map(() => [x, y]));
    while (step >= stop) {
      let ok = false;
      const c = [(P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4];
      const ext = [1, -1].flatMap(s => [P.map(p => { const l = hypot(p[0] - c[0], p[1] - c[1]); return [s * (p[0] - c[0]) / l, s * (p[1] - c[1]) / l]; }), P.map(p => { const l = hypot(p[0] - c[0], p[1] - c[1]); return [-s * (p[1] - c[1]) / l, s * (p[0] - c[0]) / l]; })]);
      for (const m of [...moves, ...ext]) { const Q = P.map((p, i) => [p[0] + m[i][0] * step, p[1] + m[i][1] * step]), [q, h] = evalP(Q); if (q > best + 1e-6) { best = q; P = Q; H = h; ok = true; } }
      if (!ok) step /= 2;
    }
    return { H, q: best };
  }

  function calibrate(full) {
    const { img, k } = shrink(full, 480); let best = search(img), wb = null;
    if (!best || best.q < .7) { const g = balance(img), b = search(balanced(img, g), true); if (b && b.q > (best ? best.q : 0) + .05) { best = b; wb = g; } }
    if (!best) return null;
    let H = mul([k, 0, 0, 0, k, 0, 0, 0, 1], best.H);
    H = upright(H); if (wb) wb = balance(full, bbox(H, full.width, full.height, 150)); // nu alleen op het bord zelf
    const r = refine(sampler(full, wb), H, max(1, k), .12);
    return r.q > .3 ? { H: r.H, q: r.q, wb } : null;
  }
  function search(img, soft) {
    const { data: d, width: w, height: h } = img;
    const red = new Uint8Array(w * h), grn = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const c = classify(d, i * 4, soft); if (c === 1) red[i] = 1; else if (c === 2) grn[i] = 1; }
    let best = null;
    for (const rad of [4, 8, 14]) {
      const rd = dilate(red, w, h, rad), gd = dilate(grn, w, h, rad), both = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) both[i] = (red[i] && gd[i]) || (grn[i] && rd[i]) ? 1 : 0;
      const groups = components(dilate(both, w, h, 9), w, h).slice(0, 3); groups.push(groups.flat());
      for (const g of groups) {
        const pts = g.filter(i => both[i]).map(i => [i % w + .5, ((i / w) | 0) + .5]); if (pts.length < 60) continue;
        let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
        const far = Array(120).fill(null), ring = pts.map(p => [p, hypot(p[0] - cx, p[1] - cy), floor((atan2(p[1] - cy, p[0] - cx) + PI) / (2 * PI) * 119.99)]);
        for (const [p, r, b] of ring) if (!far[b] || r > far[b][1]) far[b] = [p, r];
        const F = far.filter(Boolean).map(f => f[0]); if (F.length < 40) continue;
        let top = null, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let t = 0; t < 250; t++) {
          const e = fitEllipse(Array.from({ length: 6 }, () => F[floor(rnd() * F.length)])); if (!e || max(e.a, e.b) > w || min(e.a, e.b) < 25 || min(e.a, e.b) / max(e.a, e.b) < .22) continue;
          const inl = F.filter(p => abs(ellDist(e, ...p)) < 2.2); if (!top || inl.length > top.length) top = inl;
        }
        if (!top || top.length < 25) continue;
        const e = fitEllipse(top); if (!e) continue;
        // bull: rood vlekje met groen eromheen, dicht bij het midden
        const rb = min(e.a, e.b); let bx = 0, by = 0, bn = 0;
        for (const p of pts) { const q = ap(inv([e.a * cos(e.t), -e.b * sin(e.t), e.x, e.a * sin(e.t), e.b * cos(e.t), e.y, 0, 0, 1]), ...p); if (hypot(...q) < .32) { bx += p[0]; by += p[1]; bn++; } }
        const C = [[e.x, e.y]]; if (bn > 4) C.unshift([bx / bn, by / bn]);
        const S = sampler(img);
        // de gevonden ring kan ook de triple zijn: probeer dan de dubbel eromheen
        for (const c of C) for (const e2 of [e, { ...e, x: c[0] + (e.x - c[0]) * R.d1 / R.t1, y: c[1] + (e.y - c[1]) * R.d1 / R.t1, a: e.a * R.d1 / R.t1, b: e.b * R.d1 / R.t1 }]) {
          let loc = null;
          for (let a = 0; a < 36; a += 3) { const H = fromEllipse(e2, ...c, a * PI / 180), q = fitQuality(S, H); if (!loc || q > loc.q) loc = { H, q, a }; }
          for (let a = loc.a - 2.5; a < loc.a + 3; a += .5) { const H = fromEllipse(e2, ...c, a * PI / 180), q = fitQuality(S, H); if (q > loc.q) loc = { H, q, a: loc.a }; }
          const r = refine(S, loc.H, rb * .03, .2); if (!best || r.q > best.q) best = r;
        }
      }
      if (best && best.q > .7) break;
    }
    return best;
  }
  const rotate = (H, n) => { const t = n * 18 * PI / 180, c = cos(t), s = sin(t); return mul(H, [c, s, 0, -s, c, 0, 0, 0, 1]); };
  function upright(H) { // van de tien mogelijke draaiingen: 20 het dichtst bij recht omhoog
    let best = null; for (let n = 0; n < 20; n += 2) { const G2 = rotate(H, n), o = ap(G2, 0, 0), t = ap(G2, 0, 60), b = ap(G2, 0, -60), a = abs(atan2(t[0] - b[0], b[1] - t[1])); if (!best || a < best[1]) best = [G2, a]; }
    return best[0].map(v => v / best[0][8]);
  }

  // ---------- camerastand ----------
  function pose(H, w, h) { // richting loodrecht op het bord, om te weten welke kant de pijl uitsteekt
    const c = [w / 2, h / 2], col = f => { const a = i => [(H[i] - c[0] * H[6 + i]) / f, (H[3 + i] - c[1] * H[6 + i]) / f, H[6 + i]]; return [a(0), a(1), a(2)]; };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], L = max(w, h);
    let best = null; for (let f = .7 * L; f < 2.2 * L; f *= 1.04) { const [a, b] = col(f), n1 = sqrt(dot(a, a)), n2 = sqrt(dot(b, b)), e = abs(dot(a, b)) / (n1 * n2) + abs(n1 - n2) / max(n1, n2) + .03 * abs(Math.log(f / (1.05 * L))); if (!best || e < best[1]) best = [f, e]; }
    const f = best[0], [a, b, t] = col(f), s = 2 / (sqrt(dot(a, a)) + sqrt(dot(b, b)));
    const r1 = a.map(v => v * s), r2 = b.map(v => v * s), T = t.map(v => v * s);
    let n = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]]; if (dot(n, T) > 0) n = n.map(v => -v); // naar de camera toe
    const proj = (x, y, z) => { const p = [0, 1, 2].map(i => r1[i] * x + r2[i] * y + n[i] * z + T[i]); return [f * p[0] / p[2] + c[0], f * p[1] / p[2] + c[1]]; };
    const l = sqrt(dot(T, T)); return { f, proj, angle: Math.acos(min(1, abs(dot(n, T)) / l / sqrt(dot(n, n)))) * 180 / PI, dist: l };
  }

  function bbox(H, w, h, r) {
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let a = 0; a < 360; a += 10) { const [x, y] = ap(H, r * cos(a * PI / 180), r * sin(a * PI / 180)); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    x0 = max(0, floor(x0)); y0 = max(0, floor(y0)); return { x: x0, y: y0, w: max(1, min(w, round(x1)) - x0), h: max(1, min(h, round(y1)) - y0) };
  }

  // Verschilbeeld binnen een kader, met correctie voor veranderde belichting en schaduw
  // Een bord trilt en verdraait een haar als er een pijl in slaat of uit getrokken wordt. Zoek de verschuiving (hele pixels) waarbij het oude beeld het best past.
  function shiftOf(A, B, box, R) {
    const w = A.width, h = A.height, P = [], g = (I, x, y) => { const i = (y * w + x) * 4; return I.data[i] + I.data[i + 1] + I.data[i + 2]; };
    for (let y = max(box.y, R + 1); y < min(box.y + box.h, h - R - 1); y += 5) for (let x = max(box.x, R + 1); x < min(box.x + box.w, w - R - 1); x += 5) if (abs(g(A, x + 1, y) - g(A, x - 1, y)) + abs(g(A, x, y + 1) - g(A, x, y - 1)) > 90) P.push([x, y, g(B, x, y)]);
    if (P.length < 80) return [0, 0];
    const cost = (dx, dy) => { let c = 0; for (const [x, y, b] of P) c += min(120, abs(g(A, x - dx, y - dy) - b)); return c / P.length; }, c0 = cost(0, 0); let best = [c0, 0, 0];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const c = cost(dx, dy); if (c < best[0]) best = [c, dx, dy]; }
    return best[0] < c0 * .85 ? [best[1], best[2]] : [0, 0];
  }
  // Per kleur de laagste en hoogste waarde in de 3x3 rond elke pixel van het (verschoven) oude beeld
  function range(A, box, sx, sy, t) {
    const w = A.width, h = A.height, bw = box.w, bh = box.h, d = A.data;
    if (!t) { const o = new Uint8Array(bw * bh * 3); for (let y = 0, j = 0; y < bh; y++) { const Y = max(0, min(h - 1, y + box.y - sy)) * w; for (let x = 0; x < bw; x++) { const i = (Y + max(0, min(w - 1, x + box.x - sx))) * 4; o[j++] = d[i]; o[j++] = d[i + 1]; o[j++] = d[i + 2]; } } return [o, o]; }
    const lo = new Uint8Array(bw * bh * 3), hi = new Uint8Array(bw * bh * 3), l2 = new Uint8Array(lo.length), h2 = new Uint8Array(lo.length);
    for (let y = 0; y < bh; y++) { const Y = max(0, min(h - 1, y + box.y - sy)) * w; for (let x = 0; x < bw; x++) { const X = x + box.x - sx, a = (Y + max(0, min(w - 1, X - t))) * 4, b = (Y + max(0, min(w - 1, X))) * 4, e = (Y + max(0, min(w - 1, X + t))) * 4, j = (y * bw + x) * 3; for (let c = 0; c < 3; c++) { const p = d[a + c], q = d[b + c], r = d[e + c]; lo[j + c] = p < q ? (p < r ? p : r) : q < r ? q : r; hi[j + c] = p > q ? (p > r ? p : r) : q > r ? q : r; } } }
    const n = bw * 3; for (let y = 0; y < bh; y++) { const u = max(0, y - t) * n, v = min(bh - 1, y + t) * n, m = y * n; for (let x = 0; x < n; x++) { let p = lo[u + x], q = lo[m + x], r = lo[v + x]; l2[m + x] = p < q ? (p < r ? p : r) : q < r ? q : r; p = hi[u + x]; q = hi[m + x]; r = hi[v + x]; h2[m + x] = p > q ? (p > r ? p : r) : q > r ? q : r; } }
    return [l2, h2];
  }
  function diffMap(A, B, box) {
    const w = A.width, g = [1, 1, 1], ra = [[], [], []];
    for (let y = box.y; y < box.y + box.h; y += 7) for (let x = box.x; x < box.x + box.w; x += 7) { const i = (y * w + x) * 4; for (let c = 0; c < 3; c++) if (A.data[i + c] > 25 && A.data[i + c] < 240) ra[c].push(B.data[i + c] / A.data[i + c]); }
    for (let c = 0; c < 3; c++) if (ra[c].length > 30) { ra[c].sort((p, q) => p - q); g[c] = ra[c][ra[c].length >> 1]; }
    const D = new Uint8Array(box.w * box.h), W = new Uint8Array(box.w * box.h), hist = new Uint32Array(256), shift = OPT.reg ? shiftOf(A, B, box, OPT.reg) : [0, 0], n = box.w * box.h;
    // Trilde het bord een halve pixel, dan lichten alle draden en randen op. Vergelijk dan met de omgeving van elke pixel; dat kost wat scherpte bij de punt, dus alleen als het nodig is.
    const run = (t, D, W) => { const [L, U] = range(A, box, ...shift, t); hist.fill(0);
    for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
      const i = ((y + box.y) * w + x + box.x) * 4; let m = 0, dark = 0, lo = 9, hi = 0;
      for (let c = 0, j = (y * box.w + x) * 3; c < 3; c++, j++) { const b = B.data[i + c], l = L[j] * g[c], u = U[j] * g[c], a = b < l ? l : b > u ? u : b, e = a > b ? a - b : b - a, q = (b + 12) / (a + 12); if (e > m) m = e; if (b < a) dark++; if (q < lo) lo = q; if (q > hi) hi = q; }
      W[y * box.w + x] = min(255, m); // zonder schaduwfilter, voor donkere pijlen op zwarte vakken
      if (dark === 3 && lo > OPT.lo && hi - lo < OPT.sp) m *= OPT.sh; // egaal donkerder = schaduw
      m = min(255, m) | 0; D[y * box.w + x] = m; hist[m]++;
    } let acc = 0, med = 0; while (acc < n / 2) acc += hist[med++]; return med; };
    let noise = run(0, D, W);
    const T0 = max(26, noise * 4 + 14); let veel = 0; if (OPT.tol) for (let i = 0; i < n; i++) if (D[i] > T0) veel++;
    if (veel > OPT.rest * n) {
      const D2 = new Uint8Array(n), W2 = new Uint8Array(n), n2 = run(OPT.tol, D2, W2), T = T0, cw = ceil(box.w / 12), ch = ceil(box.h / 12), cell = new Uint16Array(cw * ch); let los = 0;
      for (let i = 0; i < n; i++) if (D2[i] > T) cell[floor(floor(i / box.w) / 12) * cw + floor(i % box.w / 12)]++;
      const vol = new Uint8Array(cw * ch); cell.forEach((v, i) => { if (v > 5) vol[i] = 1; }); const near = dilate(vol, cw, ch, 2);
      for (let i = 0; i < n; i++) if (D[i] > T && !near[floor(floor(i / box.w) / 12) * cw + floor(i % box.w / 12)]) los++; // verschil dat nergens bij een echt veranderd stuk hoort
      if (los > OPT.rest * n) return { D: D2, W: W2, noise: n2, shift, los: los / n };
      return { D, W, noise, shift, los: los / n };
    }
    return { D, W, noise, shift, los: 0 };
  }

  /* Zoek nieuwe pijlen tussen twee stilstaande beelden.
     Geeft { changed (deel van het bord dat veranderde), darts: [{x,y,px,py,n,m,s,conf,alts}] } */
  function detect(A, B, cal, maxDarts = 1) {
    const { H } = cal, w = A.width, h = A.height, P = cal.pose || (cal.pose = pose(H, w, h)), Hi = cal.Hi || (cal.Hi = inv(H));
    const box = bbox(H, w, h, 290), { D, W, noise, shift, los } = diffMap(A, B, box), bw = box.w, bh = box.h;
    const mm = hypot(...[0, 1].map(i => ap(H, 20, 0)[i] - ap(H, -20, 0)[i])) / 40, mmv = hypot(...[0, 1].map(i => ap(H, 0, 20)[i] - ap(H, 0, -20)[i])) / 40, ppm = max(mm, mmv);
    const T = max(26, noise * 4 + 14), M = new Uint8Array(bw * bh); let cnt = 0;
    for (let i = 0; i < M.length; i++) if (D[i] > T) M[i] = 1;
    // losse ruis weg: minstens 3 buren
    const N = new Uint8Array(bw * bh);
    for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) { const i = y * bw + x; if (M[i] && M[i - 1] + M[i + 1] + M[i - bw] + M[i + bw] + M[i - bw - 1] + M[i - bw + 1] + M[i + bw - 1] + M[i + bw + 1] >= 3) { N[i] = 1; cnt++; } }
    const area = PI * 170 * 170 * mm * mmv, changed = cnt / area, res = { changed, darts: [], box, noise, shift, los };
    if (changed > .45) return res;
    const gap = max(2, round(ppm * 3.2)), groups = components(dilate(N, bw, bh, gap), bw, bh).slice(0, 8);
    const cand = [];
    const G2 = groups.map(g => g.filter(i => N[i]).map(i => [i % bw + box.x + .5, ((i / bw) | 0) + box.y + .5, D[i]])).filter(p => p.length > 5 * ppm * ppm);
    const mean = p => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };
    // een pijl valt vaak in stukken uiteen (flight, shaft, barrel): voeg samen wat in elkaars verlengde ligt
    for (let i = 0; i < G2.length; i++) for (let j = G2.length - 1; j > i; j--) {
      const a = mean(G2[i]), b = mean(G2[j]), [ex, ey, el] = outward(cal, ...a), dx = b[0] - a[0], dy = b[1] - a[1], t = abs(dx * ex + dy * ey), p = abs(-dx * ey + dy * ex);
      if (el < OPT.free * ppm ? hypot(dx, dy) < 75 * ppm : t < max(el * 1.5, 45 * ppm) && p < .7 * t + 6 * ppm) { G2[i] = G2[i].concat(G2[j]); G2.splice(j, 1); j = G2.length; }
    }
    for (const pts of G2) { if (pts.length < 14 * ppm * ppm * .8) continue; const c = tipOf(pts, D, T, box, cal, ppm, W); if (c) cand.push(c); }
    cand.sort((a, b) => b.weight - a.weight);
    for (const c of cand) if (res.darts.length < maxDarts && c.weight > .3 * cand[0].weight) res.darts.push(c);
    return res;
  }

  function outward(cal, cx, cy) { // eenheidsrichting in beeld van bord naar flight, en lengte van 100 mm
    let [bx, by] = ap(cal.Hi, cx, cy); const r = hypot(bx, by); if (r > 200) { bx *= 200 / r; by *= 200 / r; }
    const o = cal.pose.proj(bx, by, 0), q = cal.pose.proj(bx, by, 100), l = hypot(q[0] - o[0], q[1] - o[1]) || 1; return [(q[0] - o[0]) / l, (q[1] - o[1]) / l, l];
  }

  function tipOf(pts, D, T, box, cal, ppm, W) {
    const Hi = cal.Hi; let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
    // verwachte richting punt -> flight in beeld
    let [nx, ny, nl] = outward(cal, cx, cy);
    // staat de camera bijna recht voor het bord, dan zegt de stand niets over de richting van de pijl
    const free = nl < OPT.free * ppm; if (free) nl = 70 * ppm;
    // hoofdas: zoek de richting (binnen 60 graden van de verwachting) met de smalste, langste streep
    const base = atan2(ny, nx); let best = null;
    const sub = pts.length > 1500 ? pts.filter((_, i) => i % Math.ceil(pts.length / 1500) === 0) : pts, bin = max(1, ppm * .9);
    for (let a = free ? -90 : -60; a <= (free ? 88 : 60); a += 2) {
      const t = base + a * PI / 180, ux = cos(t), uy = sin(t), H1 = new Map();
      for (const p of sub) { const v = round((-(p[0] - cx) * uy + (p[1] - cy) * ux) / bin); H1.set(v, (H1.get(v) || 0) + 1); }
      let m = 0, mv = 0; for (const [v, n] of H1) { const s = n + (H1.get(v - 1) || 0) * .7 + (H1.get(v + 1) || 0) * .7; if (s > m) { m = s; mv = v; } }
      const sc = m * (1 - (free ? 0 : .0035) * abs(a)); if (!best || sc > best.sc) best = { sc, t, off: mv * bin };
    }
    if (free) { // de brede kant is de flight, de smalle kant de punt
      const c = cos(best.t), s = sin(best.t), q = pts.map(p => [(p[0] - cx) * c + (p[1] - cy) * s, abs(-(p[0] - cx) * s + (p[1] - cy) * c - best.off)]).sort((a, b) => a[0] - b[0]), lo = q[floor(q.length * .01)][0], hi = q[floor(q.length * .99)][0], k = (hi - lo) * .4;
      const wide = f => { const z = q.filter(f).map(v => v[1]).sort((a, b) => a - b); return z.length ? z[floor(z.length * .9)] : 0; };
      const wl = wide(v => v[0] < lo + k), wh = wide(v => v[0] > hi - k), up = -s; // vaak hangt de flight iets omhoog
      if (wl - wh - OPT.up * up * ppm > 0) best.t += PI, best.off = -best.off;
    }
    let ux = cos(best.t), uy = sin(best.t), ox = cx - uy * best.off, oy = cy + ux * best.off;
    const line = (tol) => pts.filter(p => abs(-(p[0] - ox) * uy + (p[1] - oy) * ux) <= tol);
    // verfijn met de smalle voorkant (punt en barrel), niet met de brede flight
    for (const f of [.75, .6, .6]) {
      const L = line(ppm * 4.5), s = L.map(p => (p[0] - ox) * ux + (p[1] - oy) * uy); if (L.length < 8) break;
      const so = [...s].sort((a, b) => a - b), lo = so[floor(so.length * .01)], hi = so[floor(so.length * .985)];
      const E = L.filter((_, i) => s[i] < lo + (hi - lo) * f && s[i] >= lo); if (E.length < 8) break;
      let mx = 0, my = 0, W = 0; for (const p of E) { mx += p[0] * p[2]; my += p[1] * p[2]; W += p[2]; } mx /= W; my /= W;
      let xx = 0, xy = 0, yy = 0; for (const p of E) { const x = p[0] - mx, y = p[1] - my; xx += x * x * p[2]; xy += x * y * p[2]; yy += y * y * p[2]; }
      let t = .5 * atan2(2 * xy, xx - yy); if (cos(t - best.t) < 0) t += PI; if (abs(atan2(sin(t - best.t), cos(t - best.t))) > .35) break;
      ux = cos(t); uy = sin(t); ox = mx; oy = my;
    }
    // loop langs de as: waar begint de pijl?
    const prof = [], at = (x, y) => { const X = floor(x) - box.x, Y = floor(y) - box.y; return X < 0 || Y < 0 || X >= box.w || Y >= box.h ? 0 : D[Y * box.w + X]; };
    const half = max(1, ppm * 1.6), sAll = line(ppm * 6).map(p => (p[0] - ox) * ux + (p[1] - oy) * uy).sort((a, b) => a - b); if (sAll.length < 8) return null;
    const s0 = sAll[0] - 14 * ppm, s1 = sAll[floor(sAll.length * .985)];
    for (let s = s0; s <= s1; s += .5) { let m = 0; for (let v = -half; v <= half; v += .5) m = max(m, at(ox + ux * s - uy * v, oy + uy * s + ux * v));
      if (OPT.side) { let l = 0, q = 0, n = 0; for (let v = 4 * ppm; v <= 7 * ppm; v += .7) { l += at(ox + ux * s - uy * v, oy + uy * s + ux * v); q += at(ox + ux * s + uy * v, oy + uy * s - ux * v); n++; } m -= OPT.side * min(l, q) / n; }
      prof.push([s, m]); }
    // langste aaneengesloten stuk (gaten tot 7 mm toegestaan), daarna het begin ervan
    const low = max(14, T * OPT.low), okGap = 7 * ppm; let runs = [], cur = null;
    for (const [s, m] of prof) if (m > low) { if (cur && s - cur[1] <= okGap) { cur[1] = s; cur[2]++; } else runs.push(cur = [s, s, 1]); }
    runs = runs.filter(r => r[2] > 3); if (!runs.length) return null;
    // begin bij het langste stuk en plak ervoor wat er nog bij hoort; een pijl is ongeveer 150 mm lang
    let bi = 0; runs.forEach((r, i) => { if (r[1] - r[0] > runs[bi][1] - runs[bi][0]) bi = i; });
    const run = [...runs[bi]], end = runs[runs.length - 1][1];
    for (let i = bi - 1; i >= 0; i--) { const L = end - run[0], g = run[0] - runs[i][1]; if (g < OPT.gap * ppm && L < OPT.lmin * nl && end - runs[i][0] < OPT.lmax * nl + 25 * ppm) run[0] = runs[i][0]; else break; }
    let ruis = 0; // losse ruisvlekjes voor de punt horen er niet bij: het begin moet over 5 mm vrijwel aaneengesloten zijn
    for (let i = prof.findIndex(p => p[0] >= run[0]), n = ceil(10 * ppm); i + n < prof.length && prof[i][0] < run[1]; i++) { let k = 0; for (let j = 0; j < n; j++) if (prof[i + j][1] > low) k++; if (prof[i][1] > low && k >= OPT.dicht * n) { ruis = (prof[i][0] - run[0]) / ppm; run[0] = prof[i][0]; break; } }
    run[1] = max(run[1], min(end, run[0] + 1.7 * nl));
    let cut = 0; if (run[1] - run[0] > OPT.lmax * nl + 25 * ppm) { cut = 1; }
    // zwakke voortzetting: een donkere barrel of punt verschilt weinig van het vak, maar vormt wel een smalle streep
    if (OPT.ext) {
      const raw = (x, y) => { const X = floor(x) - box.x, Y = floor(y) - box.y; return X < 0 || Y < 0 || X >= box.w || Y >= box.h ? 0 : W[Y * box.w + X]; };
      const band = (s, a, b) => { let t = 0, n = 0; for (let q = 0; q < 3 * ppm; q += .7) for (let v = a; v <= b; v += .7) { t += min(40, raw(ox + ux * (s - q) - uy * v, oy + uy * (s - q) + ux * v)); n++; } return t / n; };
      let s = run[0], miss = 0;
      while (end - s < OPT.lmax * nl + 25 * ppm && miss < OPT.eg) {
        const m = band(s, -1.3 * ppm, 1.3 * ppm), l = band(s, 4 * ppm, 7 * ppm), q = band(s, -7 * ppm, -4 * ppm), sd = OPT.em ? max(l, q) : (l + q) / 2; s -= ppm;
        if (m > OPT.ext * sd + OPT.eo) { miss = 0; run[0] = min(run[0], s - 1.5 * ppm); } else miss++;
      }
    }
    const tx = ox + ux * run[0], ty = oy + uy * run[0], len = run[1] - run[0], [x, y] = ap(Hi, tx, ty), sc = score(x, y);
    const width = pts.length / max(1, len), expect = max(nl * 1.0, 25 * ppm);
    if (len < 12 * ppm || hypot(x, y) > 285) return null;
    // onzekerheid in mm op het bord, groter naarmate het bord schuiner staat
    const e1 = ap(Hi, tx + ux * 1.6, ty + uy * 1.6), err = 1.6 + hypot(e1[0] - x, e1[1] - y) * 1.2 + (len < expect * OPT.kort ? 6 : 0) + (width > 28 * ppm ? 6 : 0) + (cut ? 5 : 0) + (free ? OPT.recht : 0) + min(6, ruis * OPT.ruis); // recht van voren is de punt vaak niet te zien: dan liever vragen
    const alts = near(x, y, err), conf = alts.length ? max(.05, min(.95, alts[0].d / err)) : 1;
    return { x, y, px: tx, py: ty, qx: ox + ux * run[1], qy: oy + uy * run[1], ...sc, conf, err, alts: alts.slice(0, 3), weight: pts.length, len: len / ppm };
  }

  // Snelle maat voor beweging: deel van het bordkader dat verschilt tussen twee kleine grijsbeelden
  function motion(a, b, thr = 16) { let n = 0; for (let i = 0; i < a.length; i++) if (abs(a[i] - b[i]) > thr) n++; return n / a.length; }

  G.Vision = { OPT, NUM, R, CTRL, score, same, near, calibrate, balance, balanced, classify, detect, diffMap, pose, homography, inv, mul, ap, rotate, upright, bbox, motion, refine, sampler, fitQuality, components, dilate, shrink };
})(typeof globalThis !== 'undefined' ? globalThis : window);
