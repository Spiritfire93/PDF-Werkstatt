// ===== Tests v3.26: Auswahlrahmen erfasst Originalzeilen der PDF direkt (ohne vorher „Text bearbeiten“) =====
const H = `const at = (x, y) => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [x, y]); return [b.left + v[0], b.top + v[1]]; };
   const wait = ms => new Promise(z => setTimeout(z, ms));
   const sel = () => multiActive() ? [...multi.ids].sort().join(',') : (selAnn ? String(selAnn.i) : '-');
   const info = () => pages[0].annots.length + ' Felder ' + JSON.stringify(pages[0].annots.map(x => x.text + '/' + x.color + '/' + x.size)) + ' | gewählt ' + sel() + ' | Rückgängig ' + undoStack.length;`;
const tests = [
  ['PDF mit 3 Zeilen öffnen', `async () => { ${H} await newDocument('A4', false, 1);
     pages[0].annots.push({t:'text', p:[[100,700]], text:'Erste Zeile', size:12, fam:'sans', color:'#000000'},
                          {t:'text', p:[[100,680]], text:'Zweite Zeile', size:12, fam:'sans', color:'#000000'},
                          {t:'text', p:[[100,600]], text:'Dritte weit unten', size:12, fam:'sans', color:'#000000'});
     const b = await buildPdf(pages); dirty = false; await openFiles([new File([b], 'pw-test326.pdf', {type:'application/pdf'})]);
     setTool('select'); document.getElementById('pages').parentElement.scrollTop = 0; await wait(400); return info(); }`],
  ['Rahmen über Zeile 1+2', `async () => { ${H} const a = at(80, 720), b = at(260, 670); return {__drags: [[a[0], a[1], b[0], b[1]]]}; }`],
  ['Erkannt und gewählt (soll 2 Felder, 0,1)', `async () => { ${H} await wait(600); return info() + ' | ' + document.getElementById('msg').textContent.slice(0, 30); }`],
  ['Leer klicken ohne Änderung', `async () => { ${H} const p = at(450, 560); return {__clicks: [p]}; }`],
  ['Zurückgesetzt (soll 0 Felder, Rückgängig 0)', `async () => { ${H} await wait(100); return info(); }`],
  ['Nochmal Rahmen', `async () => { ${H} const a = at(80, 720), b = at(260, 670); return {__drags: [[a[0], a[1], b[0], b[1]]]}; }`],
  ['Farbe + Größe für beide', `async () => { ${H} await wait(600); document.querySelector('#pSwatches [data-c="#d92d20"]').click();
     const s = document.getElementById('pSize'); s.value = '16'; s.onchange({target: s}); return info(); }`],
  ['Strg+Klick auf Zeile 3', `async () => { ${H} const p = at(130, 603); return {__clicks: [[p[0], p[1], 2]]}; }`],
  ['Zeile 3 dazu (soll 0,1,2)', `async () => { ${H} await wait(600); return info(); }`],
  ['Leer klicken', `async () => { ${H} const p = at(450, 560); return {__clicks: [p]}; }`],
  ['Geänderte bleiben, Zeile 3 zurück (soll 2 Felder rot/16)', `async () => { ${H} await wait(100); return info(); }`],
  ['Speichern-Inhalt', `async () => { ${H} const b = await buildPdf(pages); const d = await pdfjsLib.getDocument({data: b.slice()}).promise, tc = await (await d.getPage(1)).getTextContent();
     return tc.items.map(i => i.str).filter(s => s.trim()).join(' | '); }`],
];
module.exports = tests;
