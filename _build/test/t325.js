// ===== Tests v3.25: Mehrfachauswahl – Auswahlrahmen, Strg/Umschalt+Klick, gemeinsam formatieren/verschieben/löschen =====
const H = `const at = (x, y) => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [x, y]); return [b.left + v[0], b.top + v[1]]; };
   const wait = ms => new Promise(z => setTimeout(z, ms));
   const sel = () => multiActive() ? [...multi.ids].sort().join(',') : (selAnn ? String(selAnn.i) : '-');`;
const tests = [
  ['Seite mit 4 Texten + Linie', `async () => { await newDocument('A4', false, 1); const p = pages[0];
     p.annots.push({t:'text', p:[[100,700]], text:'Eins', size:12, fam:'sans', color:'#000000'},
                   {t:'text', p:[[100,660]], text:'Zwei', size:12, fam:'sans', color:'#000000'},
                   {t:'text', p:[[100,620]], text:'Drei', size:12, fam:'sans', color:'#000000'},
                   {t:'line', p:[[300,700],[400,700]], color:'#000000', w:1},
                   {t:'text', p:[[100,540]], text:'Weit weg', size:12, fam:'sans', color:'#000000'});
     drawAnnots(p.id); setTool('select'); document.getElementById('pages').parentElement.scrollTop = 0; await new Promise(z => setTimeout(z, 100));
     return p.annots.length + ' Objekte'; }`],
  ['Rahmen aufziehen', `async () => { ${H} const a = at(80, 730), b = at(420, 600); return {__drags: [[a[0], a[1], b[0], b[1]]]}; }`],
  ['Gewählt (soll 0,1,2,3)', `async () => { ${H} await wait(50); return sel() + ' | ' + document.getElementById('msg').textContent.slice(0, 40); }`],
  ['Farbe + Größe + Fett für alle', `async () => { ${H} document.querySelector('#pSwatches [data-c="#d92d20"]').click();
     const s = document.getElementById('pSize'); s.value = '18'; s.onchange({target: s}); document.getElementById('pBold').click();
     const a = pages[0].annots; return a.map(x => x.t + ':' + x.color + '/' + (x.size || '-') + (x.bold ? '/fett' : '')).join(' ') + ' | Rückgängig-Schritte ' + undoStack.length; }`],
  ['Strg+Klick auf „Weit weg“', `async () => { ${H} const p = at(115, 544); return {__clicks: [[p[0], p[1], 2]]}; }`],
  ['Gewählt (soll 0,1,2,3,4)', `async () => { ${H} await wait(50); return sel(); }`],
  ['Umschalt+Klick auf „Weit weg“', `async () => { ${H} const p = at(115, 544); return {__clicks: [[p[0], p[1], 8]]}; }`],
  ['Gewählt (soll 0,1,2,3)', `async () => { ${H} await wait(50); return sel(); }`],
  ['Alle ziehen (+50 pt nach rechts)', `async () => { ${H} window.__p0 = pages[0].annots.map(a => a.p[0][0]); const a = at(110, 664), b = at(160, 664); return {__drags: [[a[0], a[1], b[0], b[1]]]}; }`],
  ['Verschoben (soll ~50, 50, 50, 50, 0)', `async () => { ${H} await wait(50); return pages[0].annots.map((a, k) => Math.round(a.p[0][0] - window.__p0[k])).join(', ') + ' | gewählt ' + sel(); }`],
  ['Einfacher Klick auf ein Mitglied', `async () => { ${H} const p = at(165, 664); return {__clicks: [[p[0], p[1]]]}; }`],
  ['Nur noch eins gewählt (soll 1)', `async () => { ${H} await wait(50); return sel(); }`],
  ['Leere Stelle klicken', `async () => { ${H} const p = at(450, 560); return {__clicks: [[p[0], p[1]]]}; }`],
  ['Keine Auswahl (soll -)', `async () => { ${H} await wait(50); return sel(); }`],
  ['Strg+A, Entf', `async () => { ${H} document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'a', ctrlKey:true, bubbles:true})); await wait(30); const s = sel(); return {__keys: ['Delete'], s}; }`],
  ['Alles gelöscht, Strg+Z', `async () => { ${H} await wait(50); const n = pages[0].annots.length; await undo(); return n + ' Objekte nach Entf, ' + pages[0].annots.length + ' nach Strg+Z | ' + sel(); }`],
];
module.exports = tests;
