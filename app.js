{
  const $ = i => document.getElementById(i), V = Vision, { Game, dart, name, short, val, checkout } = Darts, KEY = 'smartdarts1';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), ...o })); } catch {} } };
  const saved = store.get();
  let game = null, demo = null, stream = null, timer = 0, cal = null, cand = null, lastTry = 0, marks = [], doubt = null, ask = null, speakOn = saved.speak !== false, uid = Date.now(), log = [], dl = null, aimT = 0;

  // ---------- startscherm ----------
  let names = saved.names || ['Gijs', 'Speler 2'], start = saved.start || 501;
  function drawNames() {
    $('names').replaceChildren(...names.map((n, i) => { const d = document.createElement('div'), t = document.createElement('input'); t.value = n; t.maxLength = 14; t.setAttribute('aria-label', 'Naam speler ' + (i + 1)); t.oninput = () => { names[i] = t.value; store.set({ names }); }; d.append(t); if (names.length > 1) { const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Weg'; x.onclick = () => { names.splice(i, 1); store.set({ names }); drawNames(); }; d.append(x); } return d; }));
    $('addName').hidden = names.length >= 4;
  }
  const drawStart = () => [...$('start').children].forEach(b => b.classList.toggle('on', +b.dataset.v === start));
  $('addName').onclick = () => { names.push('Speler ' + (names.length + 1)); store.set({ names }); drawNames(); };
  $('start').onclick = e => { if (e.target.dataset.v) { start = +e.target.dataset.v; store.set({ start }); drawStart(); } };
  $('dbl').checked = saved.dbl !== false; $('dbl').onchange = () => store.set({ dbl: $('dbl').checked });
  drawNames(); drawStart();
  const fresh = () => new Game({ players: names.map((n, i) => n.trim() || 'Speler ' + (i + 1)), start, doubleOut: $('dbl').checked });
  $('form').onsubmit = e => { e.preventDefault(); game = fresh(); open('cam', true); };
  $('goDemo').onclick = () => { game = fresh(); open('demo', true); };
  if (saved.game?.turns) {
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
    const t = game.open || game.turns[game.turns.length - 1], cur = game.open, p = game.turnOf;
    $('who').replaceChildren(...game.players.map((n, i) => { const d = document.createElement('div'), b = document.createElement('b'); d.className = i === p ? 'on' : ''; b.textContent = n; d.append(b, Object.assign(document.createElement('span'), { textContent: `${game.left[i]} · legs ${game.legs[i]} · gem. ${game.avg[i].toFixed(0)}` })); return d; }));
    $('left').textContent = cur?.bust ? 'Bust' : cur?.win ? 'Uit!' : game.left[p]; $('left').className = cur?.bust ? 'bust' : cur?.win ? 'win' : '';
    const n = 3 - (cur?.darts.length || 0), c = !cur || !game.full(cur) ? checkout(game.left[p], n, game.doubleOut) : null; $('out').replaceChildren(); if (c) { $('out').append('Uit met', ...c.map((d, i) => { const b = document.createElement('b'); b.textContent = short(d); if (!i) b.className = 'nu'; return b; })); $('out').setAttribute('aria-label', 'Uit met ' + c.map(name).join(', ')); } else $('out').removeAttribute('aria-label');
    const D = cur?.darts || [], S = [0, 1, 2].map(i => { const b = document.createElement('button'), d = D[i], v = document.createElement('b'); v.textContent = d ? short(d) : '·'; b.append(v); if (d?.conf < .5) b.className = 'twijfel'; b.setAttribute('aria-label', 'Pijl ' + (i + 1) + (d ? ': ' + name(d) : ': invoeren')); b.onclick = () => pad(i); return b; });
    const s = document.createElement('span'), sv = document.createElement('b'); sv.textContent = cur ? cur.score : 0; s.append(sv, 'deze beurt'); $('slots').replaceChildren(...S, s);
    if (ask) $('alts').replaceChildren(...ask.opts.map(([t, c]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => act(c); return b; }));
    else $('alts').replaceChildren(...(doubt && cur && D[doubt.i] ? [D[doubt.i], ...doubt.alts].map((d, k) => { const b = document.createElement('button'); b.textContent = short(d); b.onclick = () => { if (k) act({ type: 'fix', p: null, i: doubt.i, d: { n: d.n, m: d.m } }); else act({ type: 'yes' }); }; return b; }) : []));
    store.set({ game: game.toJSON() });
  }
  const summary = t => t.win ? `${game.players[t.p]} gooit uit!` : t.bust ? `${game.players[t.p]}, bust. Blijft ${t.after}.` : `${game.players[t.p]}, ${t.score}. Nog ${t.after}.`;

  // ---------- opdrachten (stem, knoppen, camera) ----------
  function act(c, heard) {
    const q = ask; ask = null;
    if (q && c.type === 'yes') return act(q.yes, heard);
    if (c.type === 'no') { draw(); say(q ? 'Oké, dan verandert er niets.' : 'Zeg erbij wat het wel was, bijvoorbeeld "nee, dubbel 16".'); return; }
    const pre = heard ? `Verstaan: "${heard}". ` : '';
    if (c.type === 'undo') { doubt = null; const ok = game.undo(); draw(); say(ok ? pre + 'Hersteld.' : 'Er is niets om te herstellen.'); if (heard) speak('Hersteld'); return; }
    if (c.type === 'who') { doubt = null; game.setTurn(c.p); draw(); const m = game.players[c.p] + ' is aan de beurt.'; say(pre + m); if (heard) speak(m); return; }
    if (c.type === 'drop') { doubt = null; const d = game.drop(); draw(); const m = d ? 'Pijl weggehaald, gooi maar opnieuw.' : 'Er is geen pijl om weg te halen.'; say(pre + m); if (heard) speak(m); return; }
    if (c.type === 'next') { doubt = null; if (watcher.seen) { watcher.rebase = true; watcher.busy = true; marks = []; } const t = game.next(); draw(); say(pre + summary(t)); return; }
    if (c.type === 'yes') { const d = game.open?.darts[doubt?.i]; if (d) d.conf = 1; doubt = null; draw(); if (heard && d) speak('Oké'); say(''); return; }
    if (c.type === 'status') { const s = (c.p != null ? [c.p] : game.players.map((_, i) => i)).map(i => `${game.players[i]} ${game.left[i]}`).join(', '); say(s); speak(s); return; }
    if (c.type === 'finish') { const p = c.p ?? game.turnOf, k = p === game.turnOf ? 3 - (game.open?.darts.length || 0) : 3, f = checkout(game.left[p], k, game.doubleOut), m = f ? `${game.players[p]}, uit met ${f.map(name).join(', ')}` : `${game.players[p]} kan deze beurt niet uit. Nog ${game.left[p]}.`; say(m); speak(m); return; }
    if (c.type === 'add') { game.add({ ...c.d, src: 'stem', id: ++uid }); doubt = null; draw(); const m = name(c.d) === 'mis' ? 'Mis genoteerd.' + (game.full(game.open) ? ' ' + summary(game.open) : '') : 'Toegevoegd: ' + name(c.d); say(pre + m); if (heard) speak(m); return; }
    const r = c.type === 'total' ? game.fix({ p: c.p, total: c.total }) : c.type === 'turn' ? game.fix({ p: c.p, list: c.list }) : c.type === 'move' ? game.move(c.p) : game.fix(c);
    if (!r) { say(pre + 'Er is nog geen worp om te verbeteren.'); return; }
    doubt = null; draw(); const m = `Verbeterd. ${summary(r.turn)}`; say(pre + m); if (heard) speak(m);
  }
  function hear(text) { const c = (Array.isArray(text) ? text : [text]).map(x => [Voice.parse(x, game.players, !!doubt || !!ask), x]).find(x => x[0]); if (c) act(c[0], c[1]); else say(`Verstaan: "${[].concat(text)[0]}"`); return !!c; }

  const watcher = new Watcher({
    dart(list, before, after) {
      for (const d of list) {
        if (game.full(game.open) && watcher.seen > list.length) { say('Deze pijl telt niet meer mee, de beurt is al klaar.'); break; } ask = null; const id = d.id = ++uid; marks.push(d);
        game.add({ n: d.n, m: d.m, conf: +d.conf.toFixed(2), src: 'camera', id }); log.push({ id, soort: 'pijl', gezien: short(d), zekerheid: +d.conf.toFixed(2), x: +d.x.toFixed(1), y: +d.y.toFixed(1), H: cal.H, beeld: shot(after) });
        const i = game.open.darts.length - 1; doubt = (d.conf < .5 || d.conf < .9 && matters(d)) && d.alts.length ? { i, alts: d.alts.filter(a => a.d <= 5).slice(0, 2) } : null; if (doubt && !doubt.alts.length) doubt = null;
        const real = demo?.last ? ` (echt: ${name(demo.last)})` : '';
        if (game.full(game.open)) { say(summary(game.open) + real); speak((doubt ? `Twijfel over ${name(d)}. ` : '') + summary(game.open)); }
        else if (doubt) { say(`Twijfel: ${name(d)} of ${name(doubt.alts[0])}?${real}`); speak(`${name(d)} of ${name(doubt.alts[0])}?`); }
        else say('Gezien: ' + name(d) + real);
      }
      trim(); draw();
    },
    // beweging gezien, maar geen pijl erbij
    bounce() { if (demo && !demo.bounced) return; if (doubt || (game.open && game.full(game.open))) return; ask = { yes: { type: 'add', d: { n: 0, m: 0 } }, opts: [['Bouncer of mis: telt 0', { type: 'yes' }], ['Er is niet gegooid', { type: 'no' }]] }; draw(); say('Ik zag beweging, maar geen nieuwe pijl. Was het een bouncer?'); speak('Bouncer?'); const a = ask; setTimeout(() => { if (ask === a) { ask = null; draw(); say(''); } }, 15000); },
    fell(w) { const i = game.open ? game.open.darts.findIndex(x => x.id === w.id) : -1, d = game.open?.darts[i]; if (!d) return; marks = marks.filter(m => m !== w); ask = { yes: { type: 'fix', p: null, i, d: { n: 0, m: 0 } }, opts: [['Telt 0', { type: 'yes' }], [`Laat ${short(d)} staan`, { type: 'no' }]] }; draw(); say(`Pijl ${i + 1} (${name(d)}) zit niet meer in het bord. Telt die als 0?`); speak(`Pijl ${i + 1} is eruit gevallen. Telt die als nul?`); },
    stuck() { say('Er zit nog een pijl in het bord. Haal hem eruit of zeg "volgende".'); speak('Er zit nog een pijl in het bord.'); },
    takeout() { ask = null; marks = []; const t = game.open; doubt = null; if (!t) return; const n = t.darts.length, full = game.full(t); game.next(); draw(); if (!full) { const m = `${summary(t)}`; say(`${m} Ik zag ${n} ${n === 1 ? 'pijl' : 'pijlen'}.`); speak(`${n} ${n === 1 ? 'pijl' : 'pijlen'} gezien. ${m}`); } else say(game.players[game.turnOf] + ' is aan de beurt.'); },
    moved() { say('De camera is verschoven. Ik zoek het bord opnieuw.'); seek(true); },
    state(s) { if (cal) $('hint').textContent = s === 'beweging' ? 'Beweging, even wachten' : ''; }
  });
  // Maakt de twijfel verschil voor uitgooien of bust? Dan liever een keer extra vragen
  const matters = d => { const t = game.open; if (!t) return false; const rest = t.before - t.darts.slice(0, -1).reduce((s, q) => s + val(q), 0), end = q => { const r = rest - val(q); return r === 0 && (!game.doubleOut || q.m === 2) ? 'uit' : r < (game.doubleOut ? 2 : 1) ? 'bust' : 'door'; }; return d.alts.some(a => end(a) !== end(d)); };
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
      const geen = e?.name === 'NotFoundError';
      cover(geen ? 'Ik vind geen camera op dit apparaat.' : 'De camera mag hier niet aan. In de Claude-app werkt de camera niet: open deze pagina in Safari en geef daar toestemming.', 'Probeer opnieuw', () => camera(again), 'Gebruik het proefbord', () => { store.set({ mode: 'demo' }); open('demo', false); });
    }
  }
  const src = () => demo ? demo.canvas : vid, dim = () => demo ? [demo.w, demo.h] : [vid.videoWidth, vid.videoHeight];
  function grab() { const [w, h] = dim(), k = Math.min(1, 1280 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (full.width !== W || full.height !== H) { full.width = W; full.height = H; } fx.drawImage(src(), 0, 0, W, H); return fx.getImageData(0, 0, W, H); }
  let keepSeen = 0;
  function seek(moved) { cal = cand = null; watcher.reset(); marks = []; keepSeen = moved ? game.open?.darts.length || 0 : 0; aimT = Date.now(); $('hint').textContent = 'Ik zoek het dartbord'; }
  const far = (a, b) => Math.max(...V.CTRL.map(c => { const p = V.ap(a, ...c), q = V.ap(b, ...c); return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
  function lock(H, f) { cal = { H }; cal.pose = V.pose(H, f.width, f.height); watcher.begin(cal, f, keepSeen); log.push({ id: ++uid, soort: 'leeg bord', H, beeld: shot(f) }); const b = V.bbox(H, f.width, f.height, 170), small = b.h / f.height < .38; $('hint').textContent = ''; say(small ? 'Bord gevonden, maar klein in beeld. Zet je telefoon dichterbij voor een betere telling.' : cal.pose.angle < 20 ? 'Bord gevonden, maar je staat er bijna recht voor. Zet de telefoon schuiner naast het bord, dan ziet hij de punt van de pijl beter.' : cal.pose.angle > 58 ? 'Bord gevonden, maar van erg opzij. Iets meer naar voren telt beter.' : 'Bord gevonden. Gooien maar!'); }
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
    for (const m of marks) { const p = P(m.x, m.y); x.lineWidth = 3; x.strokeStyle = '#141312'; x.beginPath(); x.arc(...p, 10, 0, 7); x.stroke(); x.strokeStyle = m.conf < .5 ? '#f0b429' : '#45d58a'; x.lineWidth = 2.5; x.beginPath(); x.arc(...p, 8, 0, 7); x.stroke(); }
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
  let slot = 0, mult = 1; const padM = () => [...$('mult').children].forEach(b => b.classList.toggle('on', +b.dataset.v === mult));
  $('nums').append(...[...Array(20)].map((_, i) => i + 1).concat([25, 50, 0]).map(n => { const b = document.createElement('button'); b.textContent = n === 50 ? 'Bull' : n || 'Mis'; b.onclick = () => { const d = n === 50 ? dart(25, 2) : n === 25 ? dart(25, 1) : n ? dart(n, mult) : dart(0, 0); $('pad').close(); if (!game.open || slot >= game.open.darts.length) act({ type: 'add', d }); else act({ type: 'fix', p: null, i: slot, d }); }; return b; }));
  function pad(i) { slot = i; mult = 1; padM(); $('padTitle').textContent = game.open && i < game.open.darts.length ? `Pijl ${i + 1} verbeteren` : 'Pijl invoeren'; $('pad').showModal(); }
  $('mult').onclick = e => { if (e.target.dataset.v) { mult = +e.target.dataset.v; padM(); } }; $('padX').onclick = () => $('pad').close(); $('moreX').onclick = () => $('more').close();
  $('undo').onclick = () => act({ type: 'undo' }); $('next').onclick = () => act({ type: 'next' }); $('menu').onclick = () => $('more').showModal();
  $('mAim').onclick = () => { $('more').close(); seek(); }; $('mTurn').onclick = () => { if (cal) { cal.H = V.rotate(cal.H, 2).map((v, _, a) => v / a[8]); delete cal.Hi; } };
  const sp = () => { $('mSpeak').textContent = speakOn ? 'Score voorlezen: aan' : 'Score voorlezen: uit'; }; sp(); $('mSpeak').onclick = () => { speakOn = !speakOn; store.set({ speak: speakOn }); sp(); };
  $('mNew').onclick = () => { clearInterval(timer); stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; mic(false); if (!SR) $('say').hidden = true; try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), game: null, asked: 0 })); } catch {} $('more').close(); $('play').hidden = true; $('setup').hidden = false; $('resume').hidden = true; doubt = null; };
  if (!window.claude) { $('mSave').hidden = false; dl = { save: async ({ filename, data }) => { const f = new File([data], filename, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; a.click(); } }; navigator.serviceWorker?.register('sw.js').catch(() => {}); }
  window.claude?.use?.('downloads').then(d => { if (d) { dl = d; $('mSave').hidden = false; } }).catch(() => {});
  $('mSave').onclick = async () => { const all = new Map(game.turns.flatMap(t => t.darts).map(d => [d.id, d])); const out = log.map(l => ({ ...l, uiteindelijk: all.has(l.id) ? short(all.get(l.id)) : undefined })); $('more').close(); if (!out.length) return say('Er zijn nog geen beelden.'); try { await dl.save({ filename: 'smart-darts-testbeelden.json', data: JSON.stringify(out) }); say('Testbeelden bewaard.'); } catch { say('Bewaren is niet gelukt.'); } };
  let lockW = null; async function keepAwake() { try { lockW = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('play').hidden) { keepAwake(); if (micOn) listen(); } });
  window.__app = { get game() { return game; }, get demo() { return demo; }, get cal() { return cal; }, hear, watcher };
}
