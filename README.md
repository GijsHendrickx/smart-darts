# Smart Darts

Zet je telefoon op een statief schuin naast het dartbord. De camera ziet waar je pijlen landen en houdt de score bij. Verbeteren gaat met je stem: "nee, de laatste pijl was dubbel 16".

Website: https://gijshendrickx.github.io/smart-darts/ (open op iPhone in Safari)

Alles draait in de browser; er is geen build-stap en er gaan geen beelden naar een server.

## Code
- `vision.js` bord zoeken (rood/groene ringen -> ellips -> homografie, daarna bijschaven op het vakkenpatroon) en pijlpunt bepalen uit het verschil tussen twee stilstaande beelden.
- `watcher.js` wanneer kijken: pijl erbij, pijlen eruit, camera verschoven. `game.js` score. `voice.js` Nederlandse zinnen -> opdracht. `proefbord.js` nagemaakte camera. `app.js` scherm.
- Regel: een beurt gaat pas voorbij als alle drie de pijlen bekend zijn. `Game.question()` zegt wat de speler nog moet beantwoorden (twijfel, onleesbare pijl, ontbrekende pijl, vierde pijl); wat intussen gegooid wordt bewaart `later()` in `app.js`.
- Uitgooiroutes (`checkout`): de meest genoemde eerste keus van vijf kaarten, waaronder Ken Bermans "How the Pros Do It". Bronnen staan in `game.js`.
- Test: `node test/logic.test.js`. Beeldtests: kloon konstantin-gn/darts_score_detection en V1perZerofy/Steeldart-Detection onder /home/user (pad in `test/prep.py`), `mkdir -p /tmp/w`, `python3 -I test/prep.py` (Pillow), dan `node test/real.js` en `node test/bench.js`. Die foto's zijn van anderen en hebben geen licentie: alleen lokaal testen, niet publiceren.
- Meting 24-12-2026: bord gevonden op 29/29 foto's; echte pijlen 23/27 (9 pijlen op 3 formaten, alle 4 missers als twijfel gemarkeerd; sinds de huftertest 22/27, 4 van de 5 missers gemarkeerd); simulatie op echte borden circa 90%.
- Uitzonderingen: `node test/situaties.js` (16 nagespeelde situaties in Chromium; zet PW en CHROME, start eerst een lokale server).
- `test/bullseyebot/`: test op de dataset newt0nDE/bullseyebot (CC-BY-4.0, 154 foto's, camera bijna recht ervoor) in /tmp/hf. Volgorde: prep.py, cal.js 0..3 > cal.txt, align.js 0..3, ref2.py, one.js 0..3. Bord 153/154, pijlen 174/233 (75%).

## Huftertest (25-12-2026)
- `node test/fuzz.js [zaad] [stappen]`: willekeurige handelingen in de echte pagina, met controles na elke stap. `node test/kapot.js`: kapotte opslag, camera weg, spraakstoringen. Beide met een lokale server op 8123 en Playwright (`NODE_PATH` of `PW`).
- `test/deepdarts.js`: telefoonfoto's met bekende score (DeepDarts), recht van voren en dus het moeilijkste geval. 610 fotoparen (map d2): 35% -> 66% goed; van de pijlen waarbij hij niets vraagt 38% -> 93% goed, maar hij vraagt dan wel bij 84%. Map d1 (147 paren) blijft zwak: 49% goed.
- Echt filmpje van opzij (teddycool/DartScore, Testdata/Videos/dartscore_20191107_152701.avi, 14 pijlen) als camera: eerst werd het bord niet gevonden, nu alle 14 pijlen en alle 5 keer uithalen gezien.
- `detect` vergelijkt eerst pixel voor pixel; trilde het bord, dan met de 3x3 eromheen (`range`), en na een kleine verschuiving (`shiftOf`). `calibrate` probeert bij gekleurd licht opnieuw met witbalans (`balance`), bewaard als `cal.wb`.
