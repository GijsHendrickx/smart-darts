// Huftertest: duizenden willekeurige handelingen (camera, stem, knoppen, herladen) achter elkaar in de echte pagina, met na elke stap dezelfde controles.
// Gebruik: node test/fuzz.js [zaad] [stappen]   (start eerst: python3 -m http.server 8123)
const { chromium } = require(process.env.PW || 'playwright');
(async () => {
  const seed = +process.argv[2] || 1, N = +process.argv[3] || 1500, b = await chromium.launch({ executablePath: process.env.CHROME }), c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.route(/googleapis|gstatic/, r => r.abort());
  const p = await c.newPage(), bad = new Map(), meld = (k, x) => { if (!bad.has(k)) bad.set(k, [0, x]); bad.get(k)[0]++; }; p.on('pageerror', e => meld('EXCEPTIE ' + e.message, (e.stack || '').split('\n').slice(1, 4).join(' <')));
  await p.addInitScript(() => { window.SpeechRecognition = window.webkitSpeechRecognition = undefined; });
  const FM = [{ mode: 'first', legs: 1, sets: 1 }, { mode: 'first', legs: 2, sets: 2 }, { mode: 'free', legs: 3, sets: 1 }, { mode: 'best', legs: 2, sets: 1 }];
  for (let ronde = 0; ronde < 4; ronde++) {
    await p.goto('http://localhost:8123/index.html'); await p.evaluate(o => { localStorage.clear(); localStorage.setItem('smartdarts1', JSON.stringify(o)); }, { noHelp: true, names: ronde === 1 ? ['Gijs'] : ronde === 3 ? ['Gijs', 'Sanne', 'Max', 'Bo'] : ['Gijs', 'Sanne'], start: [101, 101, 301, 101][ronde], din: ronde === 3, dbl: ronde !== 1, fmt: FM[ronde] });
    for (let deel = 0; deel < 3; deel++) {
      await p.reload(); await p.click(deel ? '#resume' : '#goDemo'); await p.waitForFunction(() => __app.cal, null, { timeout: 20000 });
      const r = await p.evaluate(({ seed, N }) => {
        let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kies = a => a[Math.floor(rnd() * a.length)], out = [], hist = []; const W = __app.watcher, D = Darts, $ = i => document.getElementById(i);
        const pijl = () => { const n = kies([...Array(20)].map((_, i) => i + 1).concat(20, 20, 19, 25, 0)), m = n === 0 ? 0 : n === 25 ? kies([1, 2]) : kies([1, 1, 2, 3]); const q = kies([1, 1, 1, .8, .4, .1]); return { n: m ? n : 0, m, conf: q, x: 0, y: 0, px: 9, py: 9, qx: 20, qy: 20, alts: q < 1 ? [{ n: 20, m: 1, d: 2 }, { n: 5, m: 1, d: 3 }] : [] }; };
        const zin = ['nee, de laatste pijl was dubbel 16', 'de eerste was triple 19', 'de derde pijl was mis', 'Gijs gooide 60', 'gooide 180', 'Sanne gooide 26', 'volgende', 'herstel', 'herstel', 'ja', 'nee', 'mis', 'bouncer', 'stand', 'ik gooi nog', 'niets meer', 'geen pijl', 'triple 20', '20', 'dubbel 10', 'dubbel 8', 'dubbel 4', 'dubbel 2', 'dubbel 1', '1', 'overgooien', 'Sanne is aan de beurt', 'Gijs is aan de beurt', 'nee dat was van Sanne', 'de eerste telt niet', 'wat moet ik gooien', 'revanche', 'extra triple 7', 'nee, triple 20, triple 20, 5', 'blablabla', 'de tweede viel eruit', 'Bo gooide 7', 'Max is aan de beurt'];
        const F = { data: new Uint8ClampedArray(W.empty.data), width: W.empty.width, height: W.empty.height };
        const acties = { worp: () => { W.seen = Math.min(4, W.seen + 1); const d = pijl(); W.darts.push(d); W.seen > 3 ? (W.seen = 3, W.on.fourth(d)) : W.on.dart([d], F, F); }, leeg: () => { W.seen = 0; W.darts = []; W.on.takeout(); }, onleesbaar: () => { if (W.seen < 3) { W.seen++; W.darts.push({}); W.on.unclear(); } }, bounce: () => W.on.bounce(), viel: () => { const d = kies(W.darts); if (d && d.id && W.seen < 3) { d.weg = true; W.on.fell(d); } }, zeg: () => __app.hear(kies(zin)), knop: () => { const k = [...document.querySelectorAll('#alts button, #undo, #next, #out button')]; kies(k)?.click(); if ($('pad').open) kies([...$('nums').children]).click(); }, vak: () => { kies([...document.querySelectorAll('#slots button')]).click(); kies([...$('mult').children]).click(); kies([...$('nums').children, $('padX')]).click(); } };
        const lijst = ['worp', 'worp', 'worp', 'worp', 'worp', 'worp', 'leeg', 'leeg', 'zeg', 'zeg', 'knop', 'knop', 'vak', 'bounce', 'viel', 'onleesbaar'];
        for (let i = 0; i < N; i++) {
          const g0 = __app.game, k = kies(lijst); hist.push(k); if (hist.length > 12) hist.shift(); let laatst = $('msg').textContent;
          try { acties[k](); } catch (e) { out.push(['EXCEPTIE ' + e.message, hist.join(' ') + ' | ' + (e.stack || '').split('\n').slice(1, 4).join(' <')]); }
          const g = __app.game, fout = (w, x) => out.push([w, hist.slice(-6).join(' ') + ' | ' + $('msg').textContent + ' | ' + (x || '')]);
          for (const t of g.turns) if (t.done && !t.win && !t.bust && t.total == null && t.darts.length !== 3) { fout('beurt dicht met ' + t.darts.length + ' pijlen', JSON.stringify(t).slice(0, 300)); break; }
          for (const t of g.turns) if (t.done && !t.win && !t.bust && t.total == null && t.darts.some(d => d.vraag) && !g.question()) { fout('beurt dicht met open vraag'); break; }
          for (const t of g.turns) if (t.darts.length > 3) { fout('meer dan drie pijlen'); break; }
          g.left.forEach(v => { if (!(v >= 0 && v <= g.start) || g.doubleOut && v === 1) fout('onmogelijke stand ' + v); });
          const q = g.question(); if (!!q && !$('vraag').textContent) fout('vraag niet in beeld ' + q.k);
          if (/undefined|NaN|null|\[object/.test($('play').innerText)) fout('rare tekst', $('play').innerText.match(/.{0,30}(undefined|NaN|null|\[object).{0,30}/)?.[0]);
          const h = new D.Game(JSON.parse(JSON.stringify(g))); if (JSON.stringify([h.left, h.turnOf, h.legs, h.sets, h.winner]) !== JSON.stringify([g.left, g.turnOf, g.legs, g.sets, g.winner])) fout('anders na herladen');
          if ($('score').scrollWidth > $('score').clientWidth + 1) fout('te breed');
        }
        // elke openstaande vraag moet te beantwoorden zijn
        let n = 0; while (__app.game.question() && n++ < 40) { $('alts').children[1 % $('alts').children.length].click(); if ($('pad').open) $('nums').children[4].click(); } if (__app.game.question()) out.push(['vraag blijft hangen', JSON.stringify(__app.game.question()).slice(0, 200)]);
        return { out, beurten: __app.game.turns.length };
      }, { seed: seed * 100 + ronde * 10 + deel, N }); r.out.forEach(([k, x]) => meld(k, `ronde ${ronde}.${deel}: ${x}`));
    }
  }
  for (const [k, [n, x]] of bad) console.log(n + 'x', k, '\n     ', x); console.log('zaad', seed, bad.size ? bad.size + ' soorten fouten' : 'geen fouten'); await b.close(); process.exit(bad.size ? 1 : 0);
})();
