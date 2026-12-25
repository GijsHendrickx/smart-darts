// Nederlandse spraak -> opdracht. Verstaat o.a.:
// "nee, de laatste pijl was dubbel 16", "Gijs gooide 60", "eerste was triple 19", "mis", "volgende", "herstel", "stand".
(function (G) {
  'use strict';
  const ONES = { nul: 0, een: 1, 'één': 1, eentje: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, zeventien: 17, achttien: 18, negentien: 19 };
  const TENS = { twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, zeventig: 70, tachtig: 80, negentig: 90 };
  function num(w) {
    if (/^\d+$/.test(w)) return +w; if (w in ONES) return ONES[w]; if (w in TENS) return TENS[w];
    let m = w.match(/^(.*?)honderd(?:en)?(.*)$/); if (m) { const a = m[1] ? ONES[m[1]] : 1, b = m[2] ? num(m[2]) : 0; return a != null && b != null ? a * 100 + b : null; }
    m = w.match(/^(een|één|twee|drie|vier|vijf|zes|zeven|acht|negen)(?:en|ën)(twintig|dertig|veertig|vijftig|zestig|zeventig|tachtig|negentig)$/); return m ? ONES[m[1]] + TENS[m[2]] : null;
  }
  const lev = (a, b) => { const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] !== b[j - 1])); q = t; } } return p[b.length]; };
  const MULT = { dubbel: 2, dubbele: 2, dubbels: 2, double: 2, dobbel: 2, d: 2, triple: 3, triples: 3, tripel: 3, trippel: 3, tripple: 3, treble: 3, trebel: 3, driedubbel: 3, driedubbele: 3, t: 3, enkel: 1, enkele: 1, single: 1, singel: 1, gewone: 1, gewoon: 1 };
  // Spraakherkenning schrijft het Engelse woord vaak net anders: tribbel, trippol, dubbol
  const multOf = x => x in MULT ? MULT[x] : /^[td]/.test(x) && x.length >= 5 && num(x) == null ? (['triple', 'trippel', 'tripel'].some(k => lev(x, k) <= 2 && x[1] === 'r') ? 3 : ['dubbel', 'double'].some(k => lev(x, k) <= 1) ? 2 : null) : null;
  const ORD = { eerste: 0, '1e': 0, '1ste': 0, tweede: 1, '2e': 1, '2de': 1, middelste: 1, derde: 2, '3e': 2, '3de': 2, laatste: 'last', vorige: 'last' };
  const MISS = /^(mis|miste|gemist|misser|ernaast|naast|bounce|bounceout|bouncer|bouncers|afketser|afgeketst|buiten)$/, BULL = /^(bull|bul|bulls|bullseye|bulleye|boel|roos|bol)$/;

  // Zoek alle pijlen in een rij woorden
  function dartsIn(w) {
    const out = [];
    for (let i = 0; i < w.length; i++) {
      const x = w[i], g = x.match(/^([dt])(\d{1,2})$/); let m = null, j = i;
      if (g && +g[2] <= 20) { out.push({ n: +g[2], m: g[1] === 'd' ? 2 : 3, x: 1 }); continue; }
      const keer = num(x); if (keer >= 2 && keer <= 3 && /^(keer|maal|x)$/.test(w[i + 1] || '')) { const r = dartsIn(w.slice(i + 2)); if (r.length) { for (let k = 0; k < keer; k++) out.push({ ...r[0], x: 1 }); return out.concat(r.slice(1)); } }
      if (x === 'drie' && /^dubbele?$/.test(w[i + 1] || '')) { m = 3; j = i + 2; }
      else if (x === 'halve' || x === 'groene' || x === 'buitenste') { if (BULL.test(w[i + 1] || '')) { out.push({ n: 25, m: 1, x: 1 }); i++; } continue; }
      else if (multOf(x)) { m = multOf(x); j = i + 1; }
      if (m) {
        while (/^(een|de|van|in)$/.test(w[j] || '') && w[j + 1] && (num(w[j + 1]) != null || BULL.test(w[j + 1]))) j++;
        if (BULL.test(w[j] || '')) { out.push({ n: 25, m: m === 1 ? 1 : 2, x: 1 }); i = j; continue; }
        const n = num(w[j] || ''); if (n >= 1 && n <= 20) { out.push({ n, m, x: 1 }); i = j; } else if (n === 25 && m < 3) { out.push({ n: 25, m, x: 1 }); i = j; }
        continue;
      }
      if (BULL.test(x)) { out.push({ n: 25, m: 2, x: 1 }); continue; }
      if (MISS.test(x)) { out.push({ n: 0, m: 0, x: 1 }); continue; }
      if (x === 'een') continue; // meestal lidwoord
      const n = num(x); if (n == null) continue;
      if (n === 0) out.push({ n: 0, m: 0, x: 0, raw: 0 }); else if (n <= 20) out.push({ n, m: 1, x: 0, raw: n }); else out.push({ n: n === 25 ? 25 : n === 50 ? 25 : null, m: n === 50 ? 2 : 1, x: 0, raw: n });
    }
    return out;
  }
  const clean = o => ({ n: o.n, m: o.m });
  const kaal = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const woorden = s => kaal(s).replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  // Welke speler wordt genoemd? Eerst de hele naam ("speler 2", "Jan de Vries"), dan de voornaam als die maar van een speler kan zijn.
  function speler(w, players) {
    const W = w.map(x => kaal(x).replace(/['’]/g, '')), N = players.map(woorden), zelfde = (x, a) => { const n = num(x); return x === a || n != null && n === num(a); };
    for (const vol of N.map((n, i) => [n, i]).filter(v => v[0].length > 1).sort((a, b) => b[0].length - a[0].length)) for (let i = 0; i + vol[0].length <= W.length; i++) if (vol[0].every((a, k) => zelfde(W[i + k], a) || k === vol[0].length - 1 && W[i + k] === a + 's')) return [vol[1], [...w.slice(0, i), ...w.slice(i + vol[0].length)]];
    for (const los of [0, 1]) for (let i = 0; i < W.length; i++) { const x = W[i], hit = N.map((n, k) => [n[0], k]).filter(([a]) => a && (x === a || x === a + 's' || los && a.length >= 4 && x.length >= 4 && num(w[i]) == null && !multOf(w[i]) && !(x in ORD) && lev(x, a) <= 1)); if (hit.length === 1) return [hit[0][1], w.filter((_, k) => W[k] !== x)]; }
    return [null, w];
  }

  function parse(text, players = [], doubt = false) {
    const s = text.toLowerCase().normalize('NFC').replace(/['’]/g, '').replace(/[.,!?;:"()]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return null;
    let [p, w] = speler(s.replace(/\bhonderd (?=(een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf|der|veer|twin|zestig|zeventig|tachtig|zestien|zeventien|achttien|negentien|vijftig|vijftien))/, 'honderd').split(' '), players);
    if (doubt && /^(het was |dat was |was )?een$/.test(w.join(' '))) w[w.length - 1] = '1';
    players.forEach((n, i) => { const a = n.toLowerCase().split(' ')[0]; w = w.filter(x => { const hit = x === a || x === a + 's' || (a.length >= 4 && x.length >= 4 && num(x) == null && !(x in MULT) && !(x in ORD) && lev(x, a) <= 1); if (hit && p == null) p = i; return !hit || p !== i; }); });
    const has = r => w.some(x => r.test(x)), t = w.join(' ');
    if (/^(herstel|ongedaan|undo|terug|maak ongedaan)\b/.test(t)) return { type: 'undo' };
    if (/^(volgende|volgende speler|volgende beurt|beurt klaar|klaar)$/.test(t)) return { type: 'next' };
    if (/^(stand|score|wat is de (stand|score)|hoeveel (nog|moet|staat|legs|sets).*|(de )?stand in (de )?(legs|sets)|wat (heb|moet) ik nog.*|wie (is|moet|mag|gooit).*)$/.test(t)) return { type: 'status', p };
    if (/^(niets|niks|geen|(helemaal )?(niets|niks|geen) (meer|gegooid)|geen pijl(en)?( meer)?|(er was )?(niets|niks)( meer)?|niet (meer )?gegooid|(alles|allemaal|de rest|rest)( (was|is|waren))? mis|(twee|drie|2|3) keer mis)$/.test(t)) return { type: 'fill' };
    if (/^((nee )?ik (gooi|moet) nog.*|(ik ben )?nog niet klaar|nog niet)$/.test(t)) return { type: 'reopen' };
    if (/^(was |dat was |er was )?geen pijl$/.test(t)) return { type: 'none' };
    if (/^(revanche|rematch|nog een (potje|wedstrijd)|nieuwe wedstrijd)$/.test(t)) return { type: 'rematch' };
    if (/^(finish|uitgooien|wat is (de|mijn) finish|wat moet ik gooien|waar moet ik op gooien|hoe (gooi|kom|kan) ik .*uit.*)$/.test(t)) return { type: 'finish', p };
    if (/^((ja )?(ja|klopt|dat klopt|dat is goed|goed|correct|akkoord|oké|oke|ok|hoor|zeker|precies|inderdaad|prima|juist)|jazeker|jawel)$/.test(t)) return { type: 'yes' };
    if (/^(nee |neen )?(nee|neen|(dat )?klopt niet|niet goed|fout|dat is fout|verkeerd)$/.test(t)) return { type: 'no' };
    if (doubt && /^(anders|iets anders|geen van (beide|beiden|allebei|die)|allebei niet)$/.test(t)) return { type: 'other' };
    { const e = w.filter(x => !/^(nee|ja|het|dat|was|is|een|de|toch|wel)$/.test(x)); if (doubt && e.length === 1 && multOf(e[0])) return { type: 'mult', m: multOf(e[0]) }; }
    if (/^(alle|allemaal|alledrie)( de)?( drie| 3)?( de)?( pijlen)?( (was|waren|zijn))? (mis|ernaast|buiten)$/.test(t)) return { type: 'turn', p, list: [1, 2, 3].map(() => ({ n: 0, m: 0 })) };
    if (p != null && /\b(aan de beurt|aan zet|is aan|moet gooien|begint|mag beginnen)\b/.test(t)) return { type: 'who', p };
    if (p != null && /^(nee )?(dat|die|deze|dit) (beurt )?(was|waren|is|zijn|hoort) (de beurt )?(van|voor|bij)$/.test(t)) return { type: 'move', p };
    if (/\b(overgooien|opnieuw gooien|haal weg|weghalen)\b/.test(t)) return { type: 'drop' };
    if (/\b(telt niet|viel eruit|eruit gevallen|uitgevallen|viel uit|is gevallen)\b/.test(t)) { let i = 'last'; for (const x of w) if (x in ORD) i = ORD[x]; return { type: 'fix', p, i, d: { n: 0, m: 0 } }; }
    if (w.length <= 3 && !/^(nee|neen)/.test(t) && w.every(x => MISS.test(x) || /^(een|weer|en|out)$/.test(x))) return w.some(x => MISS.test(x)) ? { type: 'add', d: { n: 0, m: 0 } } : null; // "mis" of "bouncer": een pijl die niet gezien is
    // "geen triple 20 maar dubbel 16": alleen wat na "maar" komt telt; "geen 20" vervalt
    let v = w; const mi = w.lastIndexOf('maar'); if (mi >= 0 && w.some((x, i) => i < mi && /^(geen|niet)$/.test(x))) v = w.slice(mi + 1);
    else { const g = w.findIndex(x => /^(geen|niet)$/.test(x)); if (g >= 0) { const d = dartsIn(w.slice(0, g)); if (d.length) v = w.slice(0, g); else { let k = g + 1; if ((w[k] || '') in MULT) k++; if (num(w[k] || '') != null || BULL.test(w[k] || '')) v = [...w.slice(0, g), ...w.slice(k + 1)]; } } }
    // meer pijlen in een zin: "de eerste en tweede waren triple 20", "de derde was 19 en de tweede 5"
    const plek = v.map((x, i) => x in ORD && x !== 'vorige' ? i : -1).filter(i => i >= 0);
    if (plek.length > 1 && new Set(plek.map(i => ORD[v[i]])).size === plek.length) {
      const L = []; let open = []; plek.forEach((a, k) => { open.push(ORD[v[a]]); const d = dartsIn(v.slice(a + 1, plek[k + 1] ?? v.length)).filter(d => d.n != null); if (d.length) { open.forEach(i => L.push({ i, d: clean(d[0]) })); open = []; } });
      if (L.length === plek.length) return { type: 'fix', p, i: L[0].i, d: L[0].d, more: L.slice(1) };
    }
    let ord = null; for (const x of w) if (x in ORD) ord = ORD[x];
    const D = dartsIn(v.filter(x => !(x in ORD)));
    const cue = has(/^(nee|neen|nee,|correctie|corrigeer|fout|verkeerd|sorry|pijl|pijltje|dart|was|is|gooide|gooit|gegooid|maar|moet|wordt|verander|maak)$/) , strong = has(/^(nee|neen|correctie|corrigeer|fout|verkeerd|pijl|pijltje|dart|gooide|gegooid|verander)$/) || ord != null || mi >= 0;
    if (!D.length) return null;
    if (/^(extra|vergeten|nog een|je vergat|toevoegen|erbij)\b/.test(t)) { const d = D[D.length - 1]; return d.n == null ? null : { type: 'add', d: clean(d) }; }
    const okay = strong || /^(twee|drie|2|3) (keer|maal|x) /.test(t) && w.length <= 4 || (p != null && cue) || doubt || D.some(d => d.x && d.m) && w.length <= 3 || /^(die|dat|deze|hij) (is|was|zit) (mis|ernaast|buiten)$/.test(t); if (!okay) return null;
    const last = D[D.length - 1];
    if (ord == null && D.length === 3 && D.every(d => d.n != null)) return { type: 'turn', p, list: D.map(clean) };
    // "Gijs gooide 60" = totaal van de beurt; "laatste pijl was 20" = een pijl
    const total = has(/^(totaal|samen|punten)$/) || (ord == null && !has(/^(pijl|pijltje|dart)$/) && !last.x && D.length === 1 && (has(/^(gooide|gegooid|gooit|had)$/) || last.n == null));
    if (total && !last.x && (last.raw > 180 || [163, 166, 169, 172, 173, 175, 176, 178, 179].includes(last.raw))) return { type: 'kanniet', total: last.raw };
    if (total && !last.x) return { type: 'total', p, total: last.raw };
    if (last.n == null) return null;
    if (ord == null && D.length === 2 && D.every(d => d.n != null) && (w.some(x => /^(keer|maal)$/.test(x)) || p != null && has(/^(gooide|gegooid|gooit)$/))) return { type: 'turn', p, list: D.map(clean) };
    return { type: 'fix', p, i: ord == null ? 'last' : ord, d: clean(last) };
  }
  G.Voice = { parse, num };
})(typeof globalThis !== 'undefined' ? globalThis : window);
