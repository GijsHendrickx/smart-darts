// Scorelogica. De stand wordt altijd opnieuw uitgerekend uit de lijst beurten,
// zodat een correctie op een eerdere worp vanzelf overal doorwerkt.
(function (G) {
  'use strict';
  const val = d => d.n * d.m;
  const name = d => d.m === 0 || d.n === 0 ? 'mis' : d.n === 25 ? (d.m === 2 ? 'bull' : '25') : (d.m === 3 ? 'triple ' : d.m === 2 ? 'dubbel ' : '') + d.n;
  const short = d => d.m === 0 || d.n === 0 ? 'Mis' : d.n === 25 ? (d.m === 2 ? 'Bull' : '25') : (d.m === 3 ? 'T' : d.m === 2 ? 'D' : '') + d.n;
  const dart = (n, m) => m === 0 || n === 0 ? { n: 0, m: 0 } : { n, m };

  class Game {
    constructor({ players, start = 501, doubleOut = true, turns = [] }) { Object.assign(this, { players, start, doubleOut, turns }); this.hist = []; this.replay(); }
    toJSON() { return { players: this.players, start: this.start, doubleOut: this.doubleOut, turns: this.turns }; }
    replay() {
      const N = this.players.length, left = Array(N).fill(this.start), legs = Array(N).fill(0), tot = Array(N).fill(0), cnt = Array(N).fill(0);
      let opener = 0, leg = 1, last = null;
      for (const t of this.turns) {
        t.before = left[t.p]; t.leg = leg; t.bust = t.win = false; let s = 0;
        const list = t.total != null ? [{ n: t.total, m: 1, tot: true }] : t.darts;
        for (const d of list) {
          s += val(d); const r = t.before - s;
          if (r === 0 && (!this.doubleOut || d.tot || d.m === 2)) { t.win = true; break; }
          if (r < 0 || r === 0 || (this.doubleOut && r === 1)) { t.bust = true; break; }
        }
        t.score = t.bust ? 0 : s; left[t.p] = t.after = t.before - t.score;
        if (t.done || t.win || t.bust || t.darts.length === 3) { tot[t.p] += t.score; cnt[t.p]++; }
        last = t;
        if (t.win) { legs[t.p]++; if (t.done) { left.fill(this.start); opener = (opener + 1) % N; leg++; } }
      }
      this.left = left; this.legs = legs; this.leg = leg; this.avg = tot.map((v, i) => cnt[i] ? v / cnt[i] : 0);
      this.open = last && !last.done ? last : null;
      this.turnOf = this.open ? this.open.p : !last ? 0 : last.win ? opener : (last.p + 1) % N;
    }
    save() { this.hist.push(JSON.stringify(this.turns)); if (this.hist.length > 60) this.hist.shift(); }
    full(t) { return !!t && (t.win || t.bust || t.total != null || t.darts.length >= 3); }
    add(d) { // nieuwe pijl; begint zo nodig de volgende beurt
      this.save(); if (this.full(this.open)) { this.open.done = true; this.replay(); }
      if (!this.open) this.turns.push({ p: this.turnOf, darts: [], done: false });
      this.turns[this.turns.length - 1].darts.push(d); this.replay(); return this.open;
    }
    next() { // pijlen eruit gehaald of "volgende"
      this.save(); if (!this.open) this.turns.push({ p: this.turnOf, darts: [], done: false });
      const t = this.turns[this.turns.length - 1]; t.done = true; this.replay(); return t;
    }
    setTurn(p) { this.save(); if (this.open && !this.open.darts.length) this.open.p = p; else { if (this.open) this.open.done = true; this.turns.push({ p, darts: [], done: false }); } this.replay(); return this.open; }
    move(p) { const t = this.target(null); if (!t) return null; this.save(); t.p = p; const n = this.turns[this.turns.length - 1]; if (n !== t && !n.darts.length) this.turns.pop(); this.replay(); return { turn: t }; } // beurt stond bij de verkeerde speler
    drop() { const t = this.open; if (!t || !t.darts.length) return null; this.save(); const d = t.darts.pop(); this.replay(); return d; } // pijl overgooien
    undo() { if (!this.hist.length) return false; this.turns = JSON.parse(this.hist.pop()); this.replay(); return true; }
    target(p) { // welke beurt bedoelt de spreker?
      if (p != null) { for (let i = this.turns.length - 1; i >= 0; i--) if (this.turns[i].p === p) return this.turns[i]; return null; }
      const t = this.turns[this.turns.length - 1]; if (!t) return null;
      return t.darts.length || t.total != null ? t : this.turns[this.turns.length - 2] || t;
    }
    fix({ p = null, i = 'last', d, total, list }) {
      const t = this.target(p); if (!t) return null; this.save(); const old = t.score;
      if (list) { t.darts = list.map(x => ({ ...x, src: 'stem' })); delete t.total; }
      else if (total != null) t.total = total;
      else {
        delete t.total; let k = i === 'last' ? Math.max(0, t.darts.length - 1) : i;
        while (t.darts.length < k) t.darts.push({ n: 0, m: 0, src: 'leeg' });
        t.darts[k] = { ...(t.darts[k] || {}), n: d.n, m: d.m, src: 'stem', conf: 1, alts: [] };
      }
      this.replay(); return { turn: t, old };
    }
  }

  // Uitgooiadvies: korte, gebruikelijke route
  function checkout(r, darts = 3, dbl = true) {
    if (r > 170 || r < (dbl ? 2 : 1)) return null;
    const S = []; for (let n = 20; n; n--) S.push(dart(n, 3)); S.push(dart(25, 2), dart(25, 1)); for (let n = 20; n; n--) S.push(dart(n, 1)); for (let n = 20; n; n--) S.push(dart(n, 2));
    const F = dbl ? [20, 16, 18, 12, 8, 10, 14, 4, 6, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1].map(n => dart(n, 2)).concat(dart(25, 2)) : [...S].reverse();
    const go = (r, k) => { if (k === 1) { const f = F.find(d => val(d) === r); return f ? [f] : null; } let best = null; for (const f of F) for (const s of S) { if (val(s) >= r) continue; if (k === 2 ? val(s) + val(f) === r : true) { if (k === 2) return [s, f]; const q = r - val(f) - val(s), m = S.find(d => val(d) === q); if (m) { const c = [s, m, f]; const w = c.slice(0, 2).filter(d => d.m === 3 && d.n < 15).length * 2 + c.slice(0, 2).filter(d => d.m === 2).length * 3; if (!best || w < best.w) { best = c; best.w = w; } if (!w) return c; } } } return best; };
    for (let k = 1; k <= darts; k++) { const x = go(r, k); if (x) return [...x]; } return null;
  }
  G.Darts = { Game, val, name, short, dart, checkout };
})(typeof globalThis !== 'undefined' ? globalThis : window);
