const assert = require('assert'); require('../game.js'); require('../voice.js');
const { Game, dart, checkout, val, short } = Darts, P = ['Gijs', 'Sanne'];
let n = 0; const eq = (a, b, m) => { n++; assert.deepStrictEqual(a, b, m); };
const fix = (n, m, i = 'last', p = null) => ({ type: 'fix', p, i, d: { n, m } });
for (const [t, want, doubt] of [
  ['nee, Gijs gooide dit, want de laatste pijl was dubbel 16', fix(16, 2, 'last', 0)],
  ['Nee de laatste pijl was dubbel zestien', fix(16, 2)], ['laatste pijl was 20', fix(20, 1)], ['de eerste was tripel 19', fix(19, 3, 0)],
  ['tweede pijl was een enkele 5', fix(5, 1, 1)], ['derde pijl was mis', fix(0, 0, 2)], ['nee bull', fix(25, 2)], ['de laatste was een halve bull', fix(25, 1)],
  ['nee geen triple 20 maar enkel 20', fix(20, 1)], ['dat was geen 5 maar driedubbel 20', fix(20, 3)], ['dubbel 16', fix(16, 2)], ['drie dubbel twintig', fix(20, 3)],
  ['Gijs gooide 60', { type: 'total', p: 0, total: 60 }], ['Sanne gooide honderdveertig', { type: 'total', p: 1, total: 140 }], ['nee, honderdtachtig', { type: 'total', p: null, total: 180 }], ['Sanne gooide vijfenveertig', { type: 'total', p: 1, total: 45 }],
  ['Sanne de laatste pijl was dubbel 4', fix(4, 2, 'last', 1)], ['Nee, Gijs gooide triple 20, triple 20, 5', { type: 'turn', p: 0, list: [{ n: 20, m: 3 }, { n: 20, m: 3 }, { n: 5, m: 1 }] }],
  ['volgende', { type: 'next' }], ['herstel', { type: 'undo' }], ['stand', { type: 'status', p: null }], ['ja klopt', { type: 'yes' }], ['laatste pijl was dubbel 1', fix(1, 2)], ['nee dubbel een', fix(1, 2)],
  ['20', fix(20, 1), true], ['zestien', fix(16, 1), true], ['de laatste pijl was D16', fix(16, 2)], ['de laatste pijl was dubbel 16 en niet triple 8', fix(16, 2)],
  ['bouncer', { type: 'add', d: { n: 0, m: 0 } }], ['mis', { type: 'add', d: { n: 0, m: 0 } }], ['nee mis', fix(0, 0)], ['de laatste viel eruit', fix(0, 0)], ['die telt niet', fix(0, 0)], ['de eerste pijl is eruit gevallen', fix(0, 0, 0)],
  ['Sanne is aan de beurt', { type: 'who', p: 1 }], ['nee dat was van Sanne', { type: 'move', p: 1 }], ['overgooien', { type: 'drop' }], ['nee', { type: 'no' }],
  // gewoon geklets mag niets doen
  ['ik moet straks nog twee biertjes halen', null], ['ik heb nog dubbel 16 nodig om uit te gaan', null], ['mooie worp zeg', null], ['hoe laat is het', null], ['20', null], ['we zijn met vier man', null]
]) eq(Voice.parse(t, P, !!doubt), want, t);

let g = new Game({ players: P, start: 501 }); g.add(dart(20, 3)); g.add(dart(20, 3)); g.add(dart(20, 3)); eq(g.left[0], 321); eq(g.turnOf, 0); g.next(); eq(g.turnOf, 1);
g.add(dart(5, 1)); eq(g.left, [321, 496]); g.fix({ p: 0, d: dart(16, 2) }); eq(g.left, [349, 496], 'correctie op vorige beurt'); eq(g.turnOf, 1);
g.fix({ d: dart(5, 2) }); eq(g.left[1], 491); g.undo(); eq(g.left[1], 496); g.fix({ i: 2, d: dart(1, 1) }); eq(g.open.darts.length, 3); eq(g.left[1], 495);
g.fix({ total: 100 }); eq(g.left[1], 401); g.add(dart(20, 1)); eq(g.turnOf, 0, 'na een volle beurt begint de volgende vanzelf');
g = new Game({ players: P, start: 40 }); g.add(dart(20, 1)); g.add(dart(20, 1)); eq(g.open.bust, true, 'uit zonder dubbel = bust'); eq(g.left[0], 40); g.fix({ d: dart(10, 2) }); eq(g.open.win, true); eq(g.legs, [1, 0]); g.next(); eq(g.left, [40, 40]); eq(g.turnOf, 1, 'andere speler begint leg 2');
g = new Game({ players: P, start: 40 }); g.add(dart(19, 1)); g.add(dart(20, 1)); eq(g.open.bust, true, '1 over = bust'); g.next(); eq(g.turnOf, 1);
g = new Game({ players: ['A'], start: 40, doubleOut: false }); g.add(dart(20, 1)); g.add(dart(20, 1)); eq(g.open.win, true); g.next(); eq(g.turnOf, 0);
g = new Game({ players: P }); g.add(dart(20, 1)); g.move(1); eq(g.left, [501, 481], 'beurt naar andere speler'); g.next(); eq(g.turnOf, 0); g.setTurn(1); eq(g.turnOf, 1); g.add(dart(1, 1)); eq(g.left[1], 480); g.drop(); eq(g.left[1], 481);
g = new Game({ players: P }); for (let i = 0; i < 3; i++) g.add(dart(0, 0)); eq(g.open.score, 0, 'drie keer mis'); g.next(); eq(g.turnOf, 1);
// Wedstrijd: legs, sets, winnaar, revanche en dubbel in
const uit = (g, p) => { while (g.turnOf !== p) g.next(); g.add(dart(20, 2)); };
g = new Game({ players: P, start: 40, legsTo: 2 }); uit(g, 0); eq(g.open.won, 'leg'); g.next(); eq(g.turnOf, 1); uit(g, 1); g.next(); eq(g.legs, [1, 1]); eq(g.winner, null); eq(g.turnOf, 0); uit(g, 0); eq(g.winner, 0); eq(g.open.won, 'match'); eq(g.open.tally, [2, 1]);
eq(g.add(dart(20, 1)), null, 'na de wedstrijd telt niets meer'); g.next(); eq(g.setTurn(1), null); eq(g.winner, 0); eq(new Game(JSON.parse(JSON.stringify(g))).winner, 0, 'bewaren en teruglezen');
g.fix({ d: dart(20, 1) }); eq(g.winner, null, 'winnende pijl verbeterd: wedstrijd gaat door'); eq(g.left[0], 20); eq(g.add(dart(10, 2)).won, 'match'); g = g.rematch(); eq(g.turnOf, 1, 'revanche: de ander begint'); eq(g.legsTo, 2); eq(g.left, [40, 40]);
g = new Game({ players: P, start: 40, legsTo: 2, setsTo: 2 }); uit(g, 0); g.next(); uit(g, 0); eq(g.open.won, 'set'); eq(g.sets, [1, 0]); g.next(); eq(g.legs, [0, 0], 'nieuwe set begint op nul legs'); eq(g.turnOf, 1, 'andere speler begint set 2'); uit(g, 0); g.next(); uit(g, 0); eq(g.winner, 0); eq(g.open.tally, [2, 0]);
g = new Game({ players: P, start: 40, legsTo: 1 }); g.add(dart(20, 1)); g.next(); g.add(dart(5, 1)); g.next(); g.add(dart(1, 1)); g.fix({ p: 0, i: 0, d: dart(20, 1) }); g.turns[0].darts[0] = dart(20, 2); g.replay(); eq(g.winner, 0, 'winnaar door latere correctie'); eq(g.turnOf, 0); eq(g.target(null), g.turns[0]);
eq(new Game({ players: P, legsTo: 3, bestOf: true }).format, '501, best of 5 legs'); eq(new Game({ players: P, start: 301, legsTo: 3, setsTo: 2 }).format, '301, eerste tot 2 sets, per set eerste tot 3 legs'); eq(new Game({ players: P }).format, '501, vrij spelen');
g = new Game({ players: P, start: 101, doubleIn: true }); g.add(dart(20, 3)); eq(g.left[0], 101, 'nog niet in'); eq(g.finish(0), null); g.add(dart(20, 2)); eq(g.left[0], 61); eq(g.finish(0), null); g.add(dart(1, 1)); eq(g.left[0], 60); g.next(); g.add(dart(1, 1)); eq(g.left[1], 101); g.next(); eq(g.finish(0).map(short), ['20', 'D20']);
eq(Voice.parse('revanche', P), { type: 'rematch' }); eq(Voice.parse('hoeveel legs', P), { type: 'status', p: null });
// Uitgooien: vergelijk met een volledige zoektocht. Klopt de som, eindigt het op een dubbel, en is het echt het kleinste aantal pijlen?
const ALL = []; for (let i = 1; i <= 20; i++) for (const m of [1, 2, 3]) ALL.push(dart(i, m)); ALL.push(dart(25, 1), dart(25, 2));
for (const dbl of [true, false]) { const min = {}; for (const a of ALL) { if (!dbl || a.m === 2) min[val(a)] = 1; } for (const k of [2, 3]) { const prev = { ...min }; for (const v in prev) if (prev[v] === k - 1) for (const a of ALL) { const t = +v + val(a); if (!min[t]) min[t] = k; } }
  for (let r = 1; r <= 185; r++) for (const k of [1, 2, 3]) { const c = checkout(r, k, dbl), can = min[r] && min[r] <= k; if (!can) { eq(c, null, `${r} met ${k}`); continue; } eq(!!c, true, `${r} met ${k} moet kunnen`); eq(c.reduce((s, d) => s + val(d), 0), r); if (dbl) eq(c[c.length - 1].m, 2); if (!(dbl && ([50].includes(r) && k > 1 || [110, 107, 104, 101].includes(r) && k > 2))) eq(c.length, min[r], `${r} met ${k}: minste pijlen`); if (dbl) eq(c.slice(0, -1).every(d => d.m !== 2 || d.n === 25), true, `${r}: geen dubbel voor de laatste pijl`); } }
eq(checkout(170).map(short), ['T20', 'T20', 'Bull']); eq(checkout(110, 2).map(short), ['T20', 'Bull']); eq(checkout(40).map(short), ['D20']); eq(checkout(20, 2).map(short), ['D10']); eq(checkout(99, 2), null);
eq(checkout(80).map(short), ['T20', 'D10']); eq(checkout(110).map(short), ['T20', 'T10', 'D10']); eq(checkout(90, 3).map(short), ['T20', 'D15']); eq(checkout(90, 2).map(short), ['T18', 'D18']); eq(checkout(125).map(short), ['25', 'T20', 'D20']);
// Een beurt is pas klaar als alle pijlen bekend zijn
g = new Game({ players: P }); g.add(dart(20, 1)); g.add(dart(5, 1)); eq(g.question(), null); g.close('takeout'); eq([g.question().k, g.question().n], ['mist', 1]); g.add(dart(1, 1)); eq(g.question(), null); eq(g.open.score, 26);
g = new Game({ players: P }); g.add(dart(20, 3)); g.doubt(0, 'twijfel', [dart(20, 1)]); g.add(dart(5, 1)); g.add(dart(1, 1)); eq([g.question().k, g.question().i], ['twijfel', 0], 'twijfel blijft staan na de volgende pijlen'); eq(new Game(JSON.parse(JSON.stringify(g))).question().k, 'twijfel', 'ook na herladen'); g.confirm(0); eq(g.question(), null);
g.extra(dart(7, 1)); eq(g.question().k, 'vierde'); g.remove(1); eq(g.open.darts.map(short), ['T20', '1', '7']); eq(g.question(), null);
g = new Game({ players: P }); g.add(dart(20, 1)); g.fix({ i: 2, d: dart(19, 3) }); eq([g.question().k, g.question().i], ['twijfel', 1], 'overgeslagen pijl is onbekend, niet stil 0');
g = new Game({ players: P }); g.close('next'); eq(g.question().n, 3); g.fill(); eq(g.question(), null); eq(g.open.darts.length, 3); g = new Game({ players: P }); g.add(dart(1, 1)); g.close('takeout'); g.fix({ total: 60 }); eq(g.question(), null);
for (const [t, k] of [['niets meer', 'fill'], ['de rest was mis', 'fill'], ['ik gooi nog', 'reopen'], ['geen pijl', 'fill'], ['was geen pijl', 'none']]) eq(Voice.parse(t, P)?.type, k, t);
eq(Voice.parse('wat moet ik gooien', P), { type: 'finish', p: null });
// Elke voorbeeldzin uit de uitleg moet echt werken
for (const [t, k, i, d] of [['Nee, de laatste pijl was dubbel 16', 'fix', 'last', [16, 2]], ['De eerste was triple 19', 'fix', 0, [19, 3]], [P[0] + ' gooide 60', 'total'], [P[0] + ' is aan de beurt', 'who'], ['Herstel', 'undo'], ['Ik gooi nog', 'reopen'], ['Bouncer', 'add']]) { const c = Voice.parse(t, P); eq(c?.type, k, t); if (d) eq([c.i, c.d.n, c.d.m], [i, ...d], t); }
eq(Voice.parse('triple 20', P, true).d, { n: 20, m: 3 }); eq(Voice.parse('mis', P, true)?.d, { n: 0, m: 0 });
// Uit de huftertest: spelers met hetzelfde voorvoegsel, accenten, verhaspelde woorden, meer pijlen in een zin, geklets
{ const S = ['Speler 1', 'Speler 2', 'Speler 3']; eq(Voice.parse('Speler 2 is aan de beurt', S), { type: 'who', p: 1 }); eq(Voice.parse('speler twee gooide 60', S), { type: 'total', p: 1, total: 60 }); eq(Voice.parse('nee, speler 2 gooide dubbel 16', S), fix(16, 2, 'last', 1)); eq(Voice.parse('nee dat was van speler 3', S), { type: 'move', p: 2 }); }
eq(Voice.parse('zoe gooide 60', ['José', 'Zoë']), { type: 'total', p: 1, total: 60 }); eq(Voice.parse('Jan de Vries is aan de beurt', ['Jan Smit', 'Jan de Vries']), { type: 'who', p: 1 });
eq(Voice.parse('nee tribbel 20', P), fix(20, 3)); eq(Voice.parse('een', P, true), fix(1, 1)); eq(Voice.parse('triple', P, true), { type: 'mult', m: 3 }); eq(Voice.parse('anders', P, true), { type: 'other' });
eq(Voice.parse('de eerste en tweede waren triple 20', P), { ...fix(20, 3, 0), more: [{ i: 1, d: { n: 20, m: 3 } }] }); eq(Voice.parse('drie keer triple 20', P).list.length, 3); eq(Voice.parse('Gijs gooide honderd tachtig', P).total, 180); eq(Voice.parse('Gijs gooide 179', P), { type: 'kanniet', total: 179 });
eq(Voice.parse('net mis joh', P), null, 'geklets mag een pijl niet op nul zetten');
// Onterechte bust: wat er daarna gegooid is telt alsnog, en wat we niet weten wordt gevraagd
g = new Game({ players: P, start: 40 }); g.add(dart(20, 3)); eq(g.open.bust, true); g.open.over = [dart(5, 1), dart(1, 1)]; g.fix({ d: dart(20, 1) }); eq(g.open.darts.map(short), ['20', '5', '1']); eq(g.left[0], 14);
g = new Game({ players: P, start: 40 }); g.add(dart(20, 3)); g.close('takeout'); g.next(); eq(g.turnOf, 1); g.fix({ p: 0, d: dart(20, 1) }); eq([g.question().k, g.question().i, g.question().t.p], ['twijfel', 1, 0], 'oude beurt weer open: vraag wat de rest was'); g.fix({ turn: g.question().t, i: 1, d: dart(1, 1) }); g.fix({ turn: g.question().t, i: 2, d: dart(3, 1) }); eq(g.question(), null); eq(g.left, [16, 40]);
console.log(n + ' controles geslaagd', [170, 121, 100, 81, 61, 40].map(r => r + ': ' + checkout(r).map(Darts.short).join(' ')).join(' | '));
