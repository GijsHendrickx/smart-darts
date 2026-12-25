{
  const $ = i => document.getElementById(i), V = Vision, { Game, dart, name, short, val } = Darts, KEY = 'smartdarts1';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), ...o })); } catch {} } };
  const saved = store.get(), getal = (v, lo, hi, anders) => Number.isInteger(v) && v >= lo && v <= hi ? v : anders;
  // Bewaarde gegevens kunnen van een oudere versie zijn of half weggeschreven: gebruik alleen wat klopt
  function heel(g) { try { if (!Array.isArray(g.players) || !g.players.length || !Array.isArray(g.turns)) return null; for (const t of g.turns) if (!Array.isArray(t.darts) || !g.players[t.p]) return null; const x = new Game(g); return x.left.every(Number.isFinite) ? x : null; } catch { return null; } }
  if (!Array.isArray(saved.names) || !saved.names.length || saved.names.length > 4 || saved.names.some(n => typeof n !== 'string')) delete saved.names;
  let game = null, demo = null, stream = null, timer = 0, cal = null, cand = null, lastTry = 0, marks = [], wacht = [], ask = null, speakOn = saved.speak !== false, uid = Date.now(), log = [], dl = null, aimT = 0;

  // ---------- startscherm ----------
  let names = saved.names || ['Gijs', 'Speler 2'], start = getal(saved.start, 2, 1001, 501), fmt = { mode: ['first', 'best', 'free'].includes(saved.fmt?.mode) ? saved.fmt.mode : 'first', legs: getal(saved.fmt?.legs, 1, 11, 3), sets: getal(saved.fmt?.sets, 1, 7, 1) };
  function drawNames() {
    $('names').replaceChildren(...names.map((n, i) => { const d = document.createElement('div'), t = document.createElement('input'); t.value = n; t.maxLength = 14; t.setAttribute('aria-label', 'Naam speler ' + (i + 1)); t.oninput = () => { names[i] = t.value; store.set({ names }); }; d.append(t); if (names.length > 1) { const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Weg'; x.onclick = () => { names.splice(i, 1); store.set({ names }); drawNames(); }; d.append(x); } return d; }));
    $('addName').hidden = names.length >= 4; drawFmt();
  }
  const drawStart = () => [...$('start').children].forEach(b => b.classList.toggle('on', +b.dataset.v === start));
  // fmt.legs en fmt.sets zijn hoeveel je er moet winnen; bij best of tonen we het maximum aantal
  const fmtMode = () => fmt.mode === 'best' && names.length > 2 ? 'first' : fmt.mode, setup = () => ({ players: names.map((n, i) => n.trim() || 'Speler ' + (i + 1)), start, doubleOut: $('dbl').checked, doubleIn: $('din').checked, legsTo: fmtMode() === 'free' ? 0 : fmt.legs, setsTo: fmtMode() === 'free' ? 1 : fmt.sets, bestOf: fmtMode() === 'best' });
  function drawFmt() {
    const m = fmtMode(), show = k => m === 'best' ? 2 * k - 1 : k;
    [...$('fmtMode').children].forEach(b => { b.classList.toggle('on', b.dataset.v === m); b.hidden = b.dataset.v === 'best' && names.length > 2; });
    $('steps').hidden = m === 'free'; $('nLegs').textContent = show(fmt.legs); $('nSets').textContent = fmt.sets > 1 ? show(fmt.sets) : 'Geen'; $('lLegs').textContent = fmt.sets > 1 ? 'Legs per set' : 'Legs';
    const legs = fmt.legs === 1 ? '1 leg' : fmt.legs + ' legs';
    $('fmtInfo').textContent = m === 'free' ? 'Je speelt door zolang je wilt. De gewonnen legs worden geteld.' : fmt.sets > 1 ? `Wie ${legs} wint, pakt de set. Wie ${fmt.sets} sets wint, wint de wedstrijd.` : `Wie ${legs} wint, wint de wedstrijd.`;
  }
  const setFmt = o => { Object.assign(fmt, o); store.set({ fmt }); drawFmt(); };
  $('fmtMode').onclick = e => { if (e.target.dataset.v) setFmt({ mode: e.target.dataset.v }); };
  $('steps').onclick = e => { const { k, d } = e.target.dataset; if (k) setFmt({ [k]: Math.min(k === 'sets' ? 7 : 11, Math.max(1, fmt[k] + +d)) }); };
  $('din').checked = !!saved.din; $('din').onchange = () => store.set({ din: $('din').checked });
  $('addName').onclick = () => { names.push('Speler ' + (names.length + 1)); store.set({ names }); drawNames(); };
  $('start').onclick = e => { if (e.target.dataset.v) { start = +e.target.dataset.v; store.set({ start }); drawStart(); } };
  $('dbl').checked = saved.dbl !== false; $('dbl').onchange = () => store.set({ dbl: $('dbl').checked });
  drawNames(); drawStart();
  const fresh = () => new Game(setup());
  // Uitleg: bij elk nieuw spel, tot iemand aanvinkt dat het niet meer hoeft. De laatste tik start het spel, want camera en geluid mogen alleen aan na een tik.
  const pages = [...$('help').querySelectorAll('section')]; let page = 0, starten = null;
  function drawHelp() {
    pages.forEach((s, i) => { s.hidden = i !== page; if (i === page) s.querySelector('h2').id = 'hTitle'; else s.querySelector('h2').removeAttribute('id'); });
    const eind = page === pages.length - 1; $('hBack').style.visibility = page ? '' : 'hidden'; $('hNr').textContent = `${page + 1} van ${pages.length}`; $('hNext').textContent = !eind ? 'Volgende' : starten ? 'Start het spel' : 'Sluiten';
    $('hSkip').hidden = !eind || !starten; $('hX').hidden = eind; $('hX').textContent = starten ? 'Overslaan en starten' : 'Sluiten'; $('help').scrollTop = 0;
  }
  function help(fn, demo) {
    starten = fn || null; page = 0; $('hNooit').checked = !!store.get().noHelp; const naam = game && !fn ? game.players[0] : setup().players[0];
    $('help').querySelectorAll('.naam').forEach(e => { e.textContent = naam; }); $('help').querySelector('.stem').hidden = !SR; $('help').querySelector('.typ').hidden = !!SR; $('help').querySelector('.cam').hidden = !!demo;
    drawHelp(); $('help').showModal();
  }
  const klaar = () => { const f = starten; starten = null; if (f) store.set({ noHelp: $('hNooit').checked }); $('help').close(); f?.(); };
  $('hNext').onclick = () => { if (page < pages.length - 1) { page++; drawHelp(); } else klaar(); }; $('hBack').onclick = () => { page--; drawHelp(); }; $('hX').onclick = klaar;
  $('sHelp').onclick = () => help(); $('mHelp').onclick = () => { $('more').close(); help(); };
  const begin = mode => { const go = () => { game = fresh(); open(mode, true); }; store.get().noHelp ? go() : help(go, mode === 'demo'); };
  $('form').onsubmit = e => { e.preventDefault(); begin('cam'); };
  $('goDemo').onclick = () => begin('demo');
  if (saved.game && heel(saved.game)) {
    $('resume').hidden = false; $('resume').onclick = () => { game = new Game(saved.game); open(saved.mode || 'cam', true); };
    // toestemming voor de camera herlaadt de pagina: ga dan vanzelf terug naar het spel
    if (saved.mode === 'cam' && Date.now() - (saved.asked || 0) < 120000) { game = new Game(saved.game); open('cam', false); }
  }

  // ---------- spelscherm ----------
  function open(mode, click) {
    $('setup').hidden = true; $('play').hidden = false; store.set({ mode, game: game.toJSON() }); draw(); keepAwake();
    if (click) { prime(); if (SR) mic(true); }
    if (mode === 'demo') { demo = demo || new Proefbord(); demo.clear(); $('demo').hidden = false; $('cover').hidden = true; seek(); loop(); }
    else { demo = null; $('demo').hidden = true; click ? camera() : cover('Alles staat klaar.', 'Zet de camera aan', () => { prime(); if (SR) mic(true); camera(); }); }
  }
  function cover(text, btn, fn, alt, altFn) { $('cover').hidden = false; $('coverText').textContent = text; $('coverBtn').hidden = !btn; $('coverBtn').textContent = btn || ''; $('coverBtn').onclick = fn; $('coverAlt').hidden = !alt; $('coverAlt').textContent = alt || ''; $('coverAlt').onclick = altFn || null; }
  const say = t => { $('msg').textContent = t; };
  function draw() {
    const t = game.open || game.turns[game.turns.length - 1], cur = game.open || game.winTurn, p = game.turnOf; $('fmt').textContent = game.format[0].toUpperCase() + game.format.slice(1);
    const veel = game.players.length > 2; $('who').classList.toggle('veel', veel); $('who').replaceChildren(...game.players.map((n, i) => { const d = document.createElement('div'), b = document.createElement('b'); d.className = i === p ? 'on' : ''; b.textContent = n; d.append(b, Object.assign(document.createElement('span'), { textContent: veel ? `${game.left[i]}` : `${game.left[i]} · gem. ${game.avg[i].toFixed(0)}` }), Object.assign(document.createElement('span'), { className: 'tally', textContent: (game.setsTo > 1 ? `${veel ? 'S' : 'Sets '}${game.sets[i]} · ` : '') + `${veel && game.setsTo > 1 ? 'L' : 'Legs '}${game.legs[i]}` })); return d; }));
    $('left').textContent = cur?.bust ? 'Bust' : cur?.win ? 'Uit!' : game.left[p]; $('left').className = cur?.bust ? 'bust' : cur?.win ? 'win' : '';
    const c = game.finish(p); $('out').replaceChildren(); if (c) { $('out').append('Uit met', ...c.map((d, i) => { const b = document.createElement('b'); b.textContent = short(d); if (!i) b.className = 'nu'; return b; })); $('out').setAttribute('aria-label', 'Uit met ' + c.map(name).join(', ')); } else $('out').removeAttribute('aria-label');
    if (game.winner != null && !game.question()) { const b = document.createElement('b'), r = document.createElement('button'); b.className = 'kampioen'; b.textContent = `${game.players[p]} wint!`; r.textContent = 'Revanche'; r.onclick = () => act({ type: 'rematch' }); $('out').append(b, r); }
    else if (!game.inn[p] && !game.full(cur)) $('out').textContent = 'Begin op een dubbel';
    const D = cur?.darts || [], S = [0, 1, 2].map(i => { const b = document.createElement('button'), d = D[i], v = document.createElement('b'); v.textContent = d ? (d.soort === 'onbekend' ? '?' : short(d)) : '·'; b.append(v); if (d?.vraag) b.className = 'twijfel'; b.setAttribute('aria-label', 'Pijl ' + (i + 1) + (d ? ': ' + name(d) : ': invoeren')); b.onclick = () => pad(i); return b; });
    const s = document.createElement('span'), sv = document.createElement('b'); sv.textContent = cur ? cur.score : 0; s.append(sv, 'deze beurt'); $('slots').replaceChildren(...S, s);
    const v = vraag() || (ask && { text: ask.text, opts: ask.opts }); $('vraag').textContent = v ? v.text : ''; $('score').classList.toggle('vraagt', !!v);
    $('alts').replaceChildren(...(v ? v.opts : []).map(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = typeof f === 'function' ? f : () => act(f); return b; }));
    store.set({ game: game.toJSON() });
  }
  const tally = a => game.players.map((n, i) => `${n} ${a[i]}`).join(', ');
  const summary = t => t.win ? `${game.players[t.p]} wint de ${{ leg: 'leg', set: 'set', match: 'wedstrijd' }[t.won]}! ${game.setsTo > 1 && t.won !== 'leg' ? 'Sets' : 'Legs'}: ${tally(t.tally)}.` : t.bust ? `${game.players[t.p]}, bust. Blijft ${t.after}.` : `${game.players[t.p]}, ${t.score}. Nog ${t.after}.`;

  // De vraag die de speler eerst moet beantwoorden. Zolang die openstaat gaat het spel niet naar de volgende beurt.
  const TEL = ['eerste', 'tweede', 'derde', 'vierde'], sluitkop = t => t.done ? `${game.players[t.p]}, vorige beurt. ` : t.sluit ? game.players[t.p] + ': ' : '';
  function vraag() {
    const q = game?.question(); if (!q) return null; const { t, i, d } = q, kop = sluitkop(t), kies = k => () => pad(k, t.done ? t : null);
    if (q.k === 'vierde') return { text: kop + 'Ik zie vier pijlen. Welke telt niet mee?', speak: 'Ik zie vier pijlen. Welke telt niet mee?', opts: [...t.darts, t.extra].map((d, k) => [`${short(d)} (${k + 1}e)`, { type: 'remove', i: k }]) };
    if (q.k === 'mist') {
      const één = q.n === 1, k = t.darts.length, wat = k ? `Ik zag ${k === 1 ? 'maar 1 pijl' : 'maar 2 pijlen'}. ${één ? 'Wat was de derde?' : 'Wat waren de andere twee?'}` : 'Ik heb geen pijlen gezien. Wat is er gegooid?';
      return { text: kop + wat, speak: wat, opts: [['Invoeren', kies(k)], [één ? 'Telt 0' : 'Rest telt 0', { type: 'fill' }], ['Ik gooi nog', { type: 'reopen' }]] };
    }
    if (d.soort === 'onbekend') return { text: `${kop}Pijl ${i + 1} kan ik niet lezen. Wat was het?`, speak: `${kop}De ${TEL[i]} pijl kan ik niet lezen. Wat was het?`, opts: [['Invoeren', kies(i)], ['Mis: 0', { type: 'fix', p: null, i, turn: t, d: { n: 0, m: 0 } }], ...(t.done ? [] : [['Geen pijl', { type: 'none' }]])] };
    if (d.soort === 'uit') return { text: `${kop}Pijl ${i + 1} (${name(d)}) zit niet meer in het bord. Telt die als 0?`, speak: `Pijl ${i + 1} is eruit gevallen. Telt die als nul?`, opts: [['Telt 0', { type: 'yes' }], [`Laat ${short(d)} staan`, { type: 'no' }]] };
    const of = [d, ...d.vraag].map(name).join(' of ');
    return { text: `${kop}Pijl ${i + 1}: ${of}?`, speak: `${TEL[i]} pijl: ${of}?`, opts: [[short(d), { type: 'yes' }], ...d.vraag.map(a => [short(a), { type: 'fix', p: null, i, turn: t, d: { n: a.n, m: a.m } }]), ['Anders', kies(i)]] };
  }
  const vast = () => !!(game.open?.sluit && game.question());
  // Rond de beurt af als alles bekend is, en zeg wat er nu speelt: het antwoord, de uitslag en zo nodig de vraag
  function verder(m = '', aloud = false, pre = '') {
    const t = game.open; let klaar = false;
    if (t?.sluit && !game.question()) {
      const naar = t.naar, why = t.sluit; if (why !== 'takeout') clearBoard(); ask = null; game.next();
      if (game.winner == null) { if (naar != null) game.setTurn(naar); klaar = true; } else game.reopen();
      const s = summary(t); m = t.gemeld && !m && naar == null ? `${game.players[game.turnOf]} is aan de beurt.` : m + (t.gemeld ? '' : (m && ' ') + s); if (!t.gemeld) aloud = true; if (naar != null) m += ` ${game.players[game.turnOf]} is aan de beurt.`;
    } else if (t && game.full(t) && !game.question() && !t.gemeld) { m += (m && ' ') + summary(t); t.gemeld = aloud = true; }
    draw(); const v = vraag(); say(pre + m); if (v) speak((aloud && m ? m + ' ' : '') + v.speak); else if (aloud && m) speak(m);
    // pijlen die gegooid zijn terwijl de vraag openstond, tellen nu alsnog
    if (klaar || !vast()) while (wacht.length && !vast()) { const n = wacht.length; wacht.shift()(); if (wacht.length >= n) break; }
  }

  // ---------- opdrachten (stem, knoppen, camera) ----------
  const clearBoard = () => { if (watcher.seen) { watcher.rebase = true; watcher.busy = true; marks = []; } }; // pijlen die nu nog in het bord zitten horen bij de vorige beurt
  function act(c, heard) {
    const a = ask, q = game.question(), pre = heard ? `Verstaan: "${heard}". ` : '', luid = !!heard; ask = null;
    if (a && !q && c.type === 'yes') return act(a.yes, heard);
    const opnieuw = () => { const v = vraag(); draw(); say(pre + 'Ik wacht nog op je antwoord.'); speak(v.speak); };
    if (c.type === 'kanniet') { ask = a; draw(); const m = `${c.total} kan niet met drie pijlen.`; say(pre + m); speak(m); return; }
    if (c.type === 'other') { if (q?.k === 'twijfel') { draw(); pad(q.i, q.t.done ? q.t : null); } else draw(); say(pre + 'Zeg of tik wat het wel was.'); return; }
    if (c.type === 'yes') { if (!q) { draw(); say(''); return; } if (q.k !== 'twijfel' || q.d.soort === 'onbekend') return opnieuw(); if (q.d.soort === 'uit') return act({ type: 'fix', p: null, i: q.i, turn: q.t, d: { n: 0, m: 0 } }, heard); game.confirm(q.i, q.t); return verder('Oké.', luid, pre); }
    if (c.type === 'no') { if (q?.d?.soort === 'uit') { game.confirm(q.i, q.t); return verder('Oké, die blijft staan.', luid, pre); } draw(); say(a ? 'Oké, dan verandert er niets.' : 'Zeg erbij wat het wel was, bijvoorbeeld "nee, dubbel 16".'); return; }
    if (c.type === 'none') { if (q?.d?.soort !== 'onbekend') { if (q?.k === 'mist') return act({ type: 'fill' }, heard); draw(); return; } if (q.t.done) return act({ type: 'fix', p: null, i: q.i, turn: q.t, d: { n: 0, m: 0 } }, heard); game.remove(q.i); if (!game.open?.sluit) watcher.forget(); return verder('Oké, dat was geen pijl.', luid, pre); }
    if (c.type === 'remove') { if (q?.k !== 'vierde') return; const d = [...q.t.darts, q.t.extra][c.i]; game.remove(c.i); return verder(`${name(d)} telt niet mee.`, luid, pre); }
    if (c.type === 'fill') { if (q?.k !== 'mist') { draw(); if (q) opnieuw(); return; } game.fill(); return verder('Genoteerd.', luid, pre); }
    if (c.type === 'reopen') { if (!game.open?.sluit) { draw(); return; } game.reopen(); return verder('Oké, gooi maar verder.', luid, pre); }
    if (c.type === 'undo') { const ok = game.undo(); verder(ok ? 'Hersteld.' : 'Er is niets om te herstellen.', luid, pre); return; }
    if (game.winner != null && ['add', 'who'].includes(c.type)) { draw(); say('De wedstrijd is klaar. Kies revanche of een nieuw spel.'); return; }
    if (c.type === 'rematch') { if (game.winner == null || q) { draw(); say(q ? 'Beantwoord eerst de vraag.' : 'De wedstrijd is nog bezig. Een nieuw spel start je via Meer.'); return; } clearBoard(); wacht = []; game = game.rematch(); draw(); const m = `Revanche. ${game.players[game.turnOf]} begint.`; say(m); speak(m); return; }
    if (c.type === 'who') { const t = game.open; if (t && t.p === c.p) { draw(); say(`${game.players[c.p]} is al aan de beurt.`); return; } if (t && (t.darts.length || t.sluit)) { game.close(t.sluit || 'next', c.p); return verder('', luid, pre); } game.setTurn(c.p); return verder(game.players[c.p] + ' is aan de beurt.', luid, pre); }
    if (c.type === 'drop') { const d = game.drop(); return verder(d ? 'Pijl weggehaald, gooi maar opnieuw.' : 'Er is geen pijl om weg te halen.', luid, pre); }
    if (c.type === 'next') { if (game.winner != null && !q) { draw(); say(pre + summary(game.winTurn)); return; } if (vast()) return opnieuw(); game.close('next'); return verder('', luid, pre); }
    if (c.type === 'status') { const s = (c.p == null && game.winner == null ? `${game.players[game.turnOf]} is aan de beurt. ` : '') + (c.p != null ? [c.p] : game.players.map((_, i) => i)).map(i => `${game.players[i]} ${game.left[i]}`).join(', ') + (game.setsTo > 1 ? `. Sets: ${tally(game.sets)}` : '') + `. Legs: ${tally(game.legs)}.`; draw(); say(s); speak(s); return; }
    if (c.type === 'finish') { const p = c.p ?? game.turnOf, f = game.finish(p), m = f ? `${game.players[p]}, uit met ${f.map(name).join(', ')}` : `${game.players[p]} kan deze beurt niet uit. Nog ${game.left[p]}.`; draw(); say(m); speak(m); return; }
    if (c.type === 'add') { if (q && game.full(game.open)) return opnieuw(); game.add({ ...c.d, src: 'stem', id: ++uid }); return verder(name(c.d) === 'mis' ? 'Mis genoteerd.' : `Toegevoegd: ${name(c.d)}.`, luid, pre); }
    const r = c.type === 'total' ? game.fix({ p: c.p, total: c.total }) : c.type === 'turn' ? game.fix({ p: c.p, list: c.list }) : c.type === 'move' ? game.move(c.p) : game.fix(c);
    if (!r) { draw(); say(pre + 'Er is nog geen worp om te verbeteren.'); return; }
    r.turn.gemeld = false; if (r.turn === game.open && (r.turn.sluit || game.full(r.turn) || game.question())) return verder(game.question() ? 'Genoteerd.' : '', luid, pre);
    r.turn.gemeld = game.full(r.turn); verder(`Verbeterd. ${summary(r.turn)}`, luid, pre);
  }
  // Staat er een vraag open, dan is een los antwoord ("triple 20", "mis") het antwoord op die vraag
  function answer(c, text) {
    const q = game.question(); if (c.type === 'mult') { const o = q?.k === 'twijfel' && q.d.soort !== 'onbekend' ? [q.d, ...q.d.vraag].filter(x => val(x) && x.m === c.m) : []; return o.length === 1 ? { type: 'fix', p: null, i: q.i, turn: q.t, d: { n: o[0].n, m: o[0].m } } : { type: 'other' }; }
    if (ask && !q && c.type === 'fix' && c.i === 'last' && c.p == null && !/laatste|vorige|^\s*nee/i.test(text)) return { type: 'add', d: c.d }; // "was het een bouncer?" - "triple 20"
    if (!q || c.p != null) return c; const laatste = /laatste|vorige/i.test(text), nee = /^\s*nee/i.test(text);
    if (q.k === 'vierde') return c.type === 'fix' && !val(c.d) ? { type: 'remove', i: c.i === 'last' ? 3 : c.i } : c;
    if (q.k === 'mist') return c.type === 'fix' && c.i === 'last' && !laatste && !nee ? { type: 'add', d: c.d } : c;
    if (c.type === 'fill' && q.d.soort === 'onbekend') return { type: /pijl/i.test(text) ? 'none' : 'fix', p: null, i: q.i, turn: q.t, d: { n: 0, m: 0 } };
    if (c.type === 'fix' && c.i === 'last' && !laatste) return { ...c, i: q.i, turn: q.t };
    return c.type === 'add' && !val(c.d) && !/bouncer/i.test(text) ? { type: 'fix', p: null, i: q.i, turn: q.t, d: c.d } : c;
  }
  function hear(text) { if ($('help').open) return false; /* wie de voorbeeldzinnen hardop leest, verandert de stand niet */ const c = (Array.isArray(text) ? text : [text]).map(x => [Voice.parse(x, game.players, !!game.question() || !!ask), x]).find(x => x[0]); if (c) act(answer(...c), c[1]); else say(`Verstaan: "${[].concat(text)[0]}"`); return !!c; }

  // De beurt is nog niet rond: onthoud wat er nu gebeurt en speel het af zodra de vraag beantwoord is
  function later(fn) { wacht.push(fn); const v = vraag(); draw(); say('Ik onthoud wat er nu gegooid wordt. Eerst nog een antwoord.'); speak(v.speak); }
  const TWIJFEL = .6, opties = d => d.alts.filter(a => a.d <= 5 && !V.same(a, d)).slice(0, 2).map(a => ({ n: a.n, m: a.m }));
  // gegooid na bust of uit: telt niet, tenzij blijkt dat die uitslag niet klopte
  function over(t, d) { t.over = t.over || []; if (t.total == null && t.darts.length + t.over.length < 3) t.over.push({ n: d.n, m: d.m, id: d.id, src: 'camera', ...(d.soort ? { soort: d.soort, vraag: [] } : d.conf < TWIJFEL && { soort: 'twijfel', vraag: opties(d) }) }); }
  function pijlen(list, seen, echt) {
    let m = '';
    for (let k = 0; k < list.length; k++) {
      const d = list[k], t = game.open; ask = null;
      if (game.winner != null && !game.question()) { over(game.winTurn, d); say('De wedstrijd is klaar. Kies revanche of een nieuw spel.'); return; }
      if (t?.sluit === 'takeout') { if (vast()) return later(() => pijlen(list.slice(k), seen, echt)); } else if (t?.sluit) game.reopen();
      if (game.full(t)) {
        if (seen > list.length) { // meer pijlen in het bord dan er in een beurt passen
          if (t.steps.length === 3 && t.total == null) { if (!t.extra) game.extra({ n: d.n, m: d.m, id: d.id, src: 'camera', ...(d.conf < TWIJFEL && { soort: 'twijfel', vraag: opties(d) }) }); m = ''; } else { over(t, d); m = 'Deze pijl telt niet mee, de beurt was al klaar.'; }
          break;
        }
        if (game.question()) { t.sluit = 'takeout'; return later(() => pijlen(list.slice(k), seen, echt)); }
      }
      game.add({ n: d.n, m: d.m, conf: +d.conf.toFixed(2), src: 'camera', id: d.id });
      const i = game.open.darts.length - 1;
      if (d.soort) game.doubt(i, d.soort, []); else if (d.conf < TWIJFEL || d.conf < .9 && matters(d)) game.doubt(i, 'twijfel', opties(d));
      m = (d.soort ? 'Er kwam een pijl bij.' : 'Gezien: ' + name(d) + '.') + (echt ? ` (echt: ${echt})` : '');
    }
    game.replay(); verder(m);
  }
  const watcher = new Watcher({
    dart(list, before, after) {
      for (const d of list) { d.id = ++uid; marks.push(d); log.push({ id: d.id, soort: 'pijl', gezien: short(d), zekerheid: +d.conf.toFixed(2), x: +d.x.toFixed(1), y: +d.y.toFixed(1), H: cal.H, beeld: shot(after) }); }
      trim(); pijlen(list, watcher.seen, demo?.last ? name(demo.last) : '');
    },
    // er zit iets nieuws in het bord, maar de pijl is niet te lezen
    unclear() { const id = ++uid; pijlen([{ n: 0, m: 0, conf: 0, alts: [], soort: 'onbekend', id }], watcher.seen, ''); },
    fourth(d) { d.id = ++uid; pijlen([d], 4, ''); },
    // beweging gezien, maar geen pijl erbij
    bounce() { if (demo && !demo.bounced) return; if (game.question() || game.winner != null || game.full(game.open)) return; ask = { text: 'Ik zag beweging, maar geen nieuwe pijl. Was het een bouncer?', yes: { type: 'add', d: { n: 0, m: 0 } }, opts: [['Bouncer of mis: telt 0', { type: 'yes' }], ['Er is niet gegooid', { type: 'no' }]] }; draw(); say(''); speak('Bouncer?'); },
    fell(w) { const i = game.open ? game.open.darts.findIndex(x => x.id === w.id) : -1; if (i < 0 || game.open.sluit) return; marks = marks.filter(m => m !== w); ask = null; game.doubt(i, 'uit', []); verder(); },
    stuck() { say('Er zit nog een pijl in het bord. Haal hem eruit of zeg "volgende".'); speak('Er zit nog een pijl in het bord.'); },
    takeout() { ask = null; marks = []; if (!game.open) { draw(); return; } if (vast()) { if (wacht.length) wacht.push(() => watcher.on.takeout()); return; } if (game.winner != null && !game.question()) return; game.close('takeout'); verder(); },
    moved() { say('De camera is verschoven. Ik zoek het bord opnieuw.'); seek(true); },
    state(s) { if (cal) $('hint').textContent = s === 'beweging' ? 'Beweging, even wachten' : ''; }
  });
  // Maakt de twijfel verschil voor uitgooien of bust? Dan liever een keer extra vragen
  const matters = d => { const t = game.open; if (!t || !d.alts) return false; const { left: rest, on } = t.steps[t.steps.length - 1], end = q => { if (!on && q.m !== 2) return 'niet in'; const r = rest - val(q); return r === 0 && (!game.doubleOut || q.m === 2) ? 'uit' : r < (game.doubleOut ? 2 : 1) ? 'bust' : 'door'; }; return d.alts.some(a => end(a) !== end(d)); };
  function shot(f) { const c = document.createElement('canvas'); c.width = f.width; c.height = f.height; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.data), f.width, f.height), 0, 0); return c.toDataURL('image/jpeg', .75); }
  const trim = () => { while (log.length > 60) log.shift(); };

  // ---------- camera ----------
  const vid = $('vid'), full = document.createElement('canvas'), fx = full.getContext('2d', { willReadFrequently: true }), sm = document.createElement('canvas'), sx = sm.getContext('2d', { willReadFrequently: true }); sm.width = sm.height = 160;
  async function camera(again) {
    cover('Camera wordt gestart.'); store.set({ asked: Date.now() });
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NotAllowedError' };
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
      vid.srcObject = stream; await vid.play(); $('cover').hidden = true; stream.getVideoTracks()[0].onended = () => { stream = null; cover('De camera is gestopt. De stand is bewaard.', 'Zet de camera weer aan', () => { prime(); camera(true); }); }; seek(again === true); loop();
    } catch (e) {
      const geen = e?.name === 'NotFoundError', bezet = e?.name === 'NotReadableError' || e?.name === 'AbortError';
      cover(geen ? 'Ik vind geen camera op dit apparaat.' : bezet ? 'De camera is in gebruik door een andere app. Sluit die app en probeer het opnieuw.' : 'De camera mag hier niet aan. In de Claude-app werkt de camera niet: open deze pagina in Safari en geef daar toestemming.', 'Probeer opnieuw', () => camera(again), 'Gebruik het proefbord', () => { store.set({ mode: 'demo' }); open('demo', false); });
    }
  }
  const src = () => demo ? demo.canvas : vid, dim = () => demo ? [demo.w, demo.h] : [vid.videoWidth, vid.videoHeight];
  function grab() { const [w, h] = dim(), k = Math.min(1, 1280 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (full.width !== W || full.height !== H) { full.width = W; full.height = H; } fx.drawImage(src(), 0, 0, W, H); return fx.getImageData(0, 0, W, H); }
  let keepSeen = 0;
  function seek(moved) { cal = cand = null; watcher.reset(); marks = []; keepSeen = moved ? game.open?.darts.length || 0 : 0; aimT = Date.now(); $('hint').textContent = 'Ik zoek het dartbord'; }
  const far = (a, b) => Math.max(...V.CTRL.map(c => { const p = V.ap(a, ...c), q = V.ap(b, ...c); return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
  function lock(H, f) { cal = { H }; cal.pose = V.pose(H, f.width, f.height); watcher.begin(cal, f, keepSeen); log.push({ id: ++uid, soort: 'leeg bord', H, beeld: shot(f) }); const b = V.bbox(H, f.width, f.height, 170), small = b.h / f.height < .38; $('hint').textContent = ''; say(small ? 'Bord gevonden, maar klein in beeld. Zet je telefoon dichterbij voor een betere telling.' : cal.pose.angle < 20 ? 'Bord gevonden, maar je staat er bijna recht voor. Zo moet ik bij veel pijlen vragen wat het was. Zet de telefoon schuin naast het bord.' : cal.pose.angle > 58 ? 'Bord gevonden, maar van erg opzij. Iets meer naar voren telt beter.' : 'Bord gevonden. Gooien maar!'); }
  function loop() { clearInterval(timer); timer = setInterval(step, 100); }
  function step() {
    if ((!demo && (!stream || vid.readyState < 2)) || document.hidden || !dim()[0]) return;
    const now = Date.now(); paint();
    if (!cal) {
      if (now - lastTry < 500) return; lastTry = now; const f = grab(), c = V.calibrate(f);
      if (c && c.q > .62) { if (cand && far(cand, c.H) < 4) lock(c.H, f); else { cand = c.H; $('hint').textContent = 'Bord in beeld, houd de telefoon stil'; } }
      else { cand = null; if (now - aimT > 6000) $('hint').textContent = 'Ik zie nog geen heel dartbord. Zorg voor licht op het bord en laat het ruim in beeld komen.'; }
      return;
    }
    const [w] = dim(), k = w / full.width, b = watcher.box; sx.drawImage(src(), b.x * k, b.y * k, b.w * k, b.h * k, 0, 0, 160, 160);
    const d = sx.getImageData(0, 0, 160, 160).data, g = new Uint8Array(25600); for (let i = 0; i < 25600; i++) g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 5 + d[i * 4 + 2] * 2) / 10; watcher.tick(now, g, grab);
  }
  let vb = null;
  function paint() { // na het vinden zoomt de voorvertoning in op het bord
    const c = $('cam'), x = c.getContext('2d'), [w, h] = dim(), k = full.width > 300 ? w / full.width : 1; let b = { x: 0, y: 0, w, h };
    if (cal) { const q = V.bbox(cal.H, full.width, full.height, 245); b = { x: q.x * k, y: q.y * k, w: q.w * k, h: q.h * k }; }
    c.width = 640; c.height = Math.round(640 * b.h / b.w); const s = 640 / b.w; x.drawImage(src(), b.x, b.y, b.w, b.h, 0, 0, c.width, c.height); vb = { ...b, s, k };
    if (!cal) return; const P = (X, Y) => { const p = V.ap(cal.H, X, Y); return [(p[0] * k - b.x) * s, (p[1] * k - b.y) * s]; };
    x.strokeStyle = 'rgba(243,233,210,.85)'; x.lineWidth = 1.5; for (const r of [170, 107]) { x.beginPath(); for (let a = 0; a <= 72; a++) x.lineTo(...P(r * Math.sin(a * Math.PI / 36), r * Math.cos(a * Math.PI / 36))); x.stroke(); }
    x.fillStyle = '#f3e9d2'; x.font = '700 20px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.fillText('20', ...P(0, 182));
    for (const m of marks) { const p = P(m.x, m.y); x.lineWidth = 3; x.strokeStyle = '#141312'; x.beginPath(); x.arc(...p, 10, 0, 7); x.stroke(); x.strokeStyle = m.conf < TWIJFEL ? '#f0b429' : '#45d58a'; x.lineWidth = 2.5; x.beginPath(); x.arc(...p, 8, 0, 7); x.stroke(); }
  }

  // ---------- proefbord ----------
  $('dThrow').onclick = () => shoot(...demo.aim()); $('dBounce').onclick = () => { if (cal) demo.bounce(); }; $('dFall').onclick = () => { if (cal && demo.darts) demo.fall(); }; $('dClear').onclick = () => demo.clear();
  function shoot(x, y) { if (!cal) return; if (demo.darts >= 3) return say('Haal eerst de pijlen eruit.'); demo.throwAt(x, y); }
  $('cam').onclick = e => { if (!demo || !cal || !vb) return; const c = $('cam'), r = c.getBoundingClientRect(), f = Math.min(r.width / c.width, r.height / c.height), px = (e.clientX - r.left - (r.width - c.width * f) / 2) / f, py = (e.clientY - r.top - (r.height - c.height * f) / 2) / f, p = V.ap(V.inv(cal.H), (px / vb.s + vb.x) / vb.k, (py / vb.s + vb.y) / vb.k); if (Math.hypot(...p) < 220) shoot(...p); };

  // ---------- stem ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, TTS = window.speechSynthesis; let rec = null, micOn = false, talking = false, quiet = 0, interim = 0;
  function prime() { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; TTS?.speak(u); } catch {} }
  function speak(t) {
    if (!speakOn || !TTS) return; talking = true; try { rec?.abort(); } catch {} clearTimeout(quiet);
    const done = () => { clearTimeout(quiet); if (!talking) return; talking = false; if (micOn) listen(); };
    try { TTS.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'nl-NL'; u.rate = 1.05; const v = TTS.getVoices().find(v => /^nl[-_]NL/i.test(v.lang)); if (v) u.voice = v; u.onend = u.onerror = () => setTimeout(done, 150); TTS.speak(u); } catch {}
    quiet = setTimeout(done, 1500 + t.length * 90); // iOS meldt het einde niet altijd
  }
  function listen() {
    if (!micOn || talking || rec) return; const r = rec = new SR(); r.lang = 'nl-NL'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 4; let done = -1;
    const take = i => { if (i <= done || talking) return; done = i; clearTimeout(interim); hear([...r._res[i]].map(a => a.transcript)); };
    r.onresult = e => { r._res = e.results; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) take(i); else { clearTimeout(interim); interim = setTimeout(() => { if (rec === r && i > done) { take(i); try { r.abort(); } catch {} } }, 1300); } } };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { micOn = false; micDraw(); $('say').hidden = false; say('Spraak mag hier niet aan. Typ je correctie of tik op een pijl.'); } };
    r.onend = () => { if (rec === r) rec = null; if (micOn && !talking) setTimeout(listen, 300); }; try { r.start(); } catch { rec = null; }
  }
  function micDraw() { $('mic').classList.toggle('on', micOn); $('mic').textContent = micOn ? 'Luistert' : 'Stem aan'; $('mic').setAttribute('aria-pressed', micOn); }
  function mic(on) { if (!SR) { $('say').hidden = !$('say').hidden; return; } micOn = on; micDraw(); if (on) { $('say').hidden = true; listen(); } else { try { rec?.abort(); } catch {} } }
  if (!SR) { $('mic').textContent = 'Typen'; }
  $('mic').onclick = () => mic(!micOn); $('say').onsubmit = e => { e.preventDefault(); const t = $('sayText').value.trim(); if (t) { hear(t); $('sayText').value = ''; } };

  // ---------- knoppen ----------
  let slot = 0, mult = 1, oud = null; const padM = () => [...$('mult').children].forEach(b => b.classList.toggle('on', +b.dataset.v === mult));
  $('nums').append(...[...Array(20)].map((_, i) => i + 1).concat([25, 50, 0]).map(n => { const b = document.createElement('button'); b.textContent = n === 50 ? 'Bull' : n || 'Mis'; b.onclick = () => { const d = n === 50 ? dart(25, 2) : n === 25 ? dart(25, 1) : n ? dart(n, mult) : dart(0, 0); $('pad').close(); if (oud) act({ type: 'fix', p: null, i: slot, turn: oud, d }); else if (!game.open || slot >= game.open.darts.length) act({ type: 'add', d }); else act({ type: 'fix', p: null, i: slot, d }); }; return b; }));
  function pad(i, t = null) { oud = t; slot = t ? i : Math.min(i, game.open?.darts.length || 0); mult = 1; padM(); $('padTitle').textContent = t || game.open && i < game.open.darts.length ? `Pijl ${i + 1} verbeteren` : 'Pijl invoeren'; $('pad').showModal(); }
  $('mult').onclick = e => { if (e.target.dataset.v) { mult = +e.target.dataset.v; padM(); } }; $('padX').onclick = () => $('pad').close(); $('moreX').onclick = () => $('more').close();
  $('undo').onclick = () => act({ type: 'undo' }); $('next').onclick = () => act({ type: 'next' }); $('menu').onclick = () => $('more').showModal();
  $('mAim').onclick = () => { $('more').close(); seek(); }; $('mTurn').onclick = () => { if (cal) { cal.H = V.rotate(cal.H, 2).map((v, _, a) => v / a[8]); delete cal.Hi; } };
  const sp = () => { $('mSpeak').textContent = speakOn ? 'Score voorlezen: aan' : 'Score voorlezen: uit'; }; sp(); $('mSpeak').onclick = () => { speakOn = !speakOn; store.set({ speak: speakOn }); sp(); };
  let zeker = 0; $('menu').addEventListener('click', () => { zeker = 0; $('mNew').textContent = 'Nieuw spel'; });
  $('mNew').onclick = () => { if (game.turns.length && game.winner == null && !zeker) { zeker = 1; $('mNew').textContent = 'Zeker weten? Dit spel wordt gewist'; return; } clearInterval(timer); stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; mic(false); if (!SR) $('say').hidden = true; try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), game: null, asked: 0 })); } catch {} $('more').close(); $('play').hidden = true; $('setup').hidden = false; $('resume').hidden = true; wacht = []; ask = null; };
  if (!window.claude) { $('mSave').hidden = false; dl = { save: async ({ filename, data }) => { const f = new File([data], filename, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; a.click(); } }; navigator.serviceWorker?.register('sw.js').catch(() => {}); }
  window.claude?.use?.('downloads').then(d => { if (d) { dl = d; $('mSave').hidden = false; } }).catch(() => {});
  $('mSave').onclick = async () => { const all = new Map(game.turns.flatMap(t => t.darts).map(d => [d.id, d])); const out = log.map(l => ({ ...l, uiteindelijk: all.has(l.id) ? short(all.get(l.id)) : undefined })); $('more').close(); if (!out.length) return say('Er zijn nog geen beelden.'); try { await dl.save({ filename: 'smart-darts-testbeelden.json', data: JSON.stringify(out) }); say('Testbeelden bewaard.'); } catch { say('Bewaren is niet gelukt.'); } };
  let lockW = null; async function keepAwake() { try { lockW = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('play').hidden) { keepAwake(); if (micOn) listen(); } });
  window.__app = { get game() { return game; }, get demo() { return demo; }, get cal() { return cal; }, hear, watcher };
}
