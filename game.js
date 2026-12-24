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

  /* Beste finish: altijd zo min mogelijk pijlen, en daarbinnen de gangbare route
     (grote triples, eindigen op een dubbel die bij een misser nog doorloopt, zoals D20 en D16). */
  const TWO = '100 T20 D20|98 T20 D19|97 T19 D20|96 T20 D18|95 T19 D19|94 T18 D20|93 T19 D18|92 T20 D16|91 T17 D20|90 T18 D18|89 T19 D16|88 T20 D14|87 T17 D18|86 T18 D16|85 T15 D20|84 T20 D12|83 T17 D16|82 T14 D20|81 T19 D12|80 T20 D10|79 T13 D20|78 T18 D12|77 T19 D10|76 T20 D8|75 T17 D12|74 T14 D16|73 T19 D8|72 T16 D12|71 T13 D16|70 T18 D8|69 T19 D6|68 T20 D4|67 T17 D8|66 T10 D18|65 T19 D4|64 T16 D8|63 T13 D12|62 T10 D16|61 T15 D8|110 T20 Bull|107 T19 Bull|104 T18 Bull|101 T17 Bull|60 20 D20|59 19 D20|58 18 D20|57 17 D20|56 16 D20|55 15 D20|54 14 D20|53 13 D20|52 20 D16|51 19 D16|50 18 D16|49 17 D16|48 16 D16|47 15 D16|46 14 D16|45 13 D16|44 12 D16|43 11 D16|42 10 D16|41 9 D16|39 7 D16|37 5 D16|35 3 D16|33 1 D16|31 15 D8|29 13 D8|27 11 D8|25 9 D8|23 7 D8|21 5 D8|19 3 D8|17 1 D8|15 7 D4|13 5 D4|11 3 D4|9 1 D4|7 3 D2|5 1 D2|3 1 D1';
  const THREE = '170 T20 T20 Bull|167 T20 T19 Bull|164 T20 T18 Bull|161 T20 T17 Bull|160 T20 T20 D20|158 T20 T20 D19|157 T20 T19 D20|156 T20 T20 D18|155 T20 T19 D19|154 T20 T18 D20|153 T20 T19 D18|152 T20 T20 D16|151 T20 T17 D20|150 T20 T18 D18|149 T20 T19 D16|148 T20 T20 D14|147 T20 T17 D18|146 T20 T18 D16|145 T20 T15 D20|144 T20 T20 D12|143 T20 T17 D16|142 T20 T14 D20|141 T20 T19 D12|140 T20 T20 D10|139 T20 T13 D20|138 T20 T18 D12|137 T20 T19 D10|136 T20 T20 D8|135 T20 T17 D12|134 T20 T14 D16|133 T20 T19 D8|132 T20 T16 D12|131 T20 T13 D16|130 T20 T18 D8|129 T19 T16 D12|128 T18 T14 D16|127 T20 T17 D8|126 T19 T19 D6|125 T20 T19 D4|124 T20 T16 D8|123 T19 T16 D9|122 T18 T18 D7|121 T20 T11 D14|120 T20 20 D20|119 T19 T12 D13|118 T20 18 D20|117 T20 17 D20|116 T20 16 D20|115 T20 15 D20|114 T20 14 D20|113 T20 13 D20|112 T20 20 D16|111 T20 19 D16|109 T20 17 D16|108 T20 16 D16|106 T20 14 D16|105 T20 13 D16|103 T19 14 D16|102 T20 10 D16|99 T19 10 D16';
  const read = x => x === 'Bull' ? dart(25, 2) : x[0] === 'T' ? dart(+x.slice(1), 3) : x[0] === 'D' ? dart(+x.slice(1), 2) : dart(+x, 1);
  const table = t => Object.fromEntries(t.split('|').map(r => { const [n, ...d] = r.split(' '); return [n, d.map(read)]; }));
  const T2 = table(TWO), T3 = table(THREE), ANY = [];
  for (let n = 20; n; n--) ANY.push(dart(n, 1)); ANY.push(dart(25, 1)); for (let n = 20; n; n--) ANY.push(dart(n, 3)); for (let n = 20; n; n--) ANY.push(dart(n, 2)); ANY.push(dart(25, 2));
  function checkout(r, darts = 3, dbl = true) {
    if (darts < 1 || r < 1) return null;
    if (dbl) {
      if (r % 2 === 0 && r >= 2 && r <= 40) return [dart(r / 2, 2)];
      if (r === 50 && darts === 1) return [dart(25, 2)];
      return darts >= 2 && T2[r] || darts >= 3 && T3[r] || null;
    }
    const one = v => ANY.find(d => val(d) === v), two = v => { for (const a of [dart(20, 3), dart(19, 3), dart(18, 3), dart(17, 3), ...ANY]) { const f = val(a) < v && one(v - val(a)); if (f) return [a, f]; } return null; };
    const d = one(r); if (d) return [d]; if (darts >= 2) { const x = two(r); if (x) return x; }
    if (darts >= 3) for (const a of [dart(20, 3), dart(19, 3), dart(18, 3), dart(17, 3)]) { const x = val(a) < r && two(r - val(a)); if (x) return [a, ...x]; } return null;
  }
  G.Darts = { Game, val, name, short, dart, checkout };
})(typeof globalThis !== 'undefined' ? globalThis : window);
