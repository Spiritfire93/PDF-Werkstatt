// ===== Tests v3.24: automatische Listen-Erkennung beim Tippen (echte Tastendrücke) =====
const NEU = (y) => `async () => { if (editing) commitEdit(); setTool('text'); const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [${y} < 500 ? 330 : 100, ${y} < 500 ? ${y} + 350 : ${y}]);
   await new Promise(z => setTimeout(z, 100)); return {__clicks: [[b.left + v[0], b.top + v[1]]]}; }`;
const TIPP = (keys) => `async () => { await new Promise(z => setTimeout(z, 300)); return {__keys: ${JSON.stringify(keys)}}; }`;
const WERT = `async () => { await new Promise(z => setTimeout(z, 200)); return JSON.stringify(editing && editing.ta.value) + ' | ' + document.getElementById('msg').textContent.slice(0, 40); }`;
const tests = [
  ['Neues Dokument', `async () => { await newDocument('A4', false, 1); document.getElementById('pages').parentElement.scrollTop = 0; return 'ok'; }`],
  ['1. + Leertaste: Text', NEU(750)], ['tippen', TIPP(['1', '.', ' ', 'Erster', 'Enter', 'Zweiter'])], ['Ergebnis (1. Erster / 2. Zweiter)', WERT],
  ['1) + Leertaste', NEU(650)], ['tippen', TIPP(['1', ')', ' ', 'A', 'Enter', 'B'])], ['Ergebnis (1. A / 2. B)', WERT],
  ['- + Leertaste', NEU(550)], ['tippen', TIPP(['-', ' ', 'Punkt', 'Enter', 'zwei'])], ['Ergebnis (• Punkt / • zwei)', WERT],
  ['1. + Tab', NEU(450)], ['tippen', TIPP(['Text', 'Enter', '1', '.'])], ['Tab', `async () => { await new Promise(z => setTimeout(z, 100));
     editing.ta.dispatchEvent(new KeyboardEvent('keydown', {key:'Tab', bubbles:true, cancelable:true})); return JSON.stringify(editing.ta.value); }`],
  ['Rücktaste danach', NEU(350)], ['tippen', TIPP(['1', '.', ' ', 'Backspace', 'Mai'])], ['Ergebnis (normaler Text, keine Liste)', `async () => { await new Promise(z => setTimeout(z, 200));
     const v = editing.ta.value; return JSON.stringify(v) + (LIST_RE.test(v) ? ' FALSCH Liste' : ' OK keine Liste'); }`],
  ['Mitten in der Zeile', NEU(250)], ['tippen', TIPP(['Seite', ' ', '1', '.', ' ', 'x'])], ['Ergebnis (unverändert)', WERT],
  ['Speichern', `async () => { commitEdit(); const b = await buildPdf(pages); const d = await pdfjsLib.getDocument({data: b.slice()}).promise;
     const t = (await (await d.getPage(1)).getTextContent()).items.map(i => i.str).join('|'); return t; }`],
];
module.exports = tests;
