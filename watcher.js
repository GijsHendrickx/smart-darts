// Volgt de camerabeelden: wacht tot het beeld stilstaat en beslist dan
// of er een pijl bij kwam, of de pijlen eruit zijn, of dat de camera verschoof.
(function (G) {
  'use strict';
  const V = G.Vision, STIL = 350, copy = f => ({ data: new Uint8ClampedArray(f.data), width: f.width, height: f.height });
  // Lichtband van een flikkerende (led)lamp: lage strook over bijna de hele breedte. Een pijl of hand ziet er nooit zo uit.
  const strook = (a, b) => {
    const X = new Uint16Array(160), Y = new Uint16Array(160); let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 16) { X[i % 160]++; Y[i / 160 | 0]++; n++; }
    const breed = H => { let c = 0, lo = -1, hi = 0; for (let i = 0; i < 160; i++) { c += H[i]; if (lo < 0 && c > n * .06) lo = i; if (c <= n * .94) hi = i; } return hi - lo; }; return breed(X) > 60 && breed(Y) < 24;
  };
  class Watcher {
    constructor(on) { this.on = on; this.reset(); }
    reset() { this.cal = null; this.empty = this.ref = null; this.seen = 0; this.state = 'zoeken'; }
    // Start (opnieuw) met een leeg bord in beeld
    begin(cal, frame, seen = 0) { this.cal = cal; this.empty = this.ref = copy(frame); this.seen = seen; this.vuil = seen > 0; this.fromEmpty = 0; this.prev = this.refSmall = null; this.busy = false; this.darts = []; this.peak = 0; this.t0 = null; this.told = false; this.rebase = false; this.pull = false; this.odd = 0; this.state = 'klaar'; }
    get box() { return V.bbox(this.cal.H, this.empty.width, this.empty.height, 260); }
    tick(t, small, getFull) { // small: 160x160 grijswaarden van het bordkader
      if (!this.cal) return;
      if (!this.prev) { this.prev = small; this.refSmall = small; this.since = t; this.check = t; return; }
      const m = V.motion(small, this.prev), oud = this.prev; this.prev = small;
      if (m > .0035) { if (this.t0 == null) { this.t0 = t; this.peak = 0; this.echt = false; } if (!this.echt && !strook(small, oud)) this.echt = true; this.peak = Math.max(this.peak, m); this.busy = true; this.since = t; if (this.state !== 'beweging') { this.state = 'beweging'; this.on.state?.(this.state); } return; }
      if (t - this.since < STIL) return;
      // ook zonder gemeten beweging af en toe controleren
      if (!this.busy && (t - this.check < 1500 || V.motion(small, this.refSmall, 13) < .002)) { if (this.state !== 'klaar') { this.state = 'klaar'; this.on.state?.(this.state); } return; }
      this.dur = this.t0 == null ? -1 : this.since - this.t0; this.t0 = null; this.busy = false; this.check = t; this.state = 'klaar'; this.on.state?.(this.state); this.settle(getFull(), small, t);
    }
    settle(frame, small, t) {
      if (frame.width !== this.empty.width || frame.height !== this.empty.height) return this.on.moved?.('gedraaid');
      if (this.rebase) return this.begin(this.cal, frame);
      const keep = () => { this.ref = copy(frame); this.refSmall = small; this.odd = 0; };
      const d = V.detect(this.ref, frame, this.cal, Math.max(1, 3 - this.seen));
      if (d.changed < .0025) {
        // korte, kleine beweging en toch niets veranderd: waarschijnlijk een bouncer of een pijl naast het bord
        if (this.echt && this.dur >= 0 && this.dur < 900 && this.peak < .16 && this.seen < 3 && !this.pull) this.on.bounce?.(); this.odd = 0; this.refSmall = small; if (!this.seen) { this.empty = this.ref = copy(frame); } return; }
      if (this.vuil) { // na verschuiven zaten er nog pijlen in: het lege bord is onbekend
        if (this.seen >= 3 && d.changed < .2) { this.vuil = false; keep(); this.empty = this.ref; this.seen = 0; return this.on.takeout?.(); }
        if (d.changed < .05 && d.darts.length) { keep(); this.seen++; return this.on.dart?.(d.darts.slice(0, 1), null, this.ref); }
      }
      const e = this.seen || this.pull ? V.detect(this.empty, frame, this.cal, 1).changed : d.changed;
      // pijlen eruit: het beeld lijkt weer op het lege bord
      if (this.seen && (e < .004 || e < this.fromEmpty * .22)) { keep(); this.empty = this.ref; this.seen = 0; this.darts = []; this.fromEmpty = 0; this.pull = this.told = false; return this.on.takeout?.(); }
      if (this.seen && e < this.fromEmpty * .85) { // er is iets uit het bord: uithalen, of een pijl die eruit viel
        if (!this.pull) { this.pull = true; this.pullAt = t; } this.busy = true; this.since = t;
        if (t - this.pullAt > 3500 && !this.told) {
          this.told = true; const gone = this.missing(frame);
          if (this.seen < 3 && gone.length === 1) { this.pull = this.told = false; this.busy = false; keep(); this.fromEmpty = e; this.darts[gone[0]].weg = true; this.on.fell?.(this.darts[gone[0]]); }
          else this.on.stuck?.();
        }
        return;
      }
      if (d.changed > .05) { // te veel veranderd voor één pijl: staat er iemand voor, of verschoof de camera?
        const S = V.sampler(frame, this.cal.wb), q = V.fitQuality(S, this.cal.H), r = V.refine(S, this.cal.H, 3, .3);
        const shift = Math.max(...V.CTRL.map(c => { const a = V.ap(this.cal.H, ...c), b = V.ap(r.H, ...c); return Math.hypot(a[0] - b[0], a[1] - b[1]); }));
        if ((shift > 1.5 && r.q > q + .02 && r.q > .6) || q < .35) { if (++this.odd > (q < .35 ? 8 : 1)) return this.on.moved?.('verschoven'); this.busy = true; this.since = t; return; }
        if (d.changed > .2) { this.busy = true; this.since = t; if (++this.odd > 12) this.on.moved?.('verschoven'); return; }
      }
      if (this.pull) { this.busy = true; this.since = t; if (++this.odd > 15) { this.pull = false; keep(); } return; }
      if (this.seen >= 3) { keep(); if (d.darts.length && d.darts[0].conf >= .5 && d.changed < .05) this.on.fourth?.(d.darts[0]); return; }
      if (!d.darts.length) { if (++this.odd > 6) { keep(); this.fromEmpty = Math.max(e, .004); this.seen++; this.darts.push({}); this.on.unclear?.(); } else { this.busy = true; this.since = t; } return; }
      const before = this.ref; keep(); this.fromEmpty = Math.max(e, .004); this.seen += d.darts.length; this.darts.push(...d.darts); this.pull = this.told = false;
      this.on.dart?.(d.darts, before, this.ref);
    }
  }
  // De speler zegt dat het laatste geen pijl was: tel hem niet mee, en neem dit beeld als leeg bord als er niets anders in zit
  Watcher.prototype.forget = function () { if (this.seen) { this.seen--; this.darts.pop(); } if (!this.seen) this.empty = this.ref; };
  // Welke pijlen zijn weg? Kijk langs elke pijl of het beeld weer op het lege bord lijkt
  Watcher.prototype.missing = function (f) {
    const E = this.empty, w = f.width, df = (A, B, x, y) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= f.height) return 0; const i = (y * w + x) * 4; return Math.max(...[0, 1, 2].map(c => Math.abs(A.data[i + c] - B.data[i + c]))); };
    return this.darts.map((d, i) => { if (d.weg) return -1; let now = 0, was = 0; for (let s = .1; s < 1; s += .02) { const x = d.px + (d.qx - d.px) * s, y = d.py + (d.qy - d.py) * s; now += df(E, f, x, y) > 22; was += df(E, this.ref, x, y) > 22; } return now < was * .45 ? i : -1; }).filter(i => i >= 0);
  };
  G.Watcher = Watcher;
})(typeof globalThis !== 'undefined' ? globalThis : window);
