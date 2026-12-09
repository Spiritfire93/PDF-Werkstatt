// ===== Tests v3.27: Abteil „Schrift & Farbe“ erscheint auch bei Mehrfachauswahl (Text, Zeichnungen, gemischt) =====
const H = `const at = (x, y) => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [x, y]); return [b.left + v[0], b.top + v[1]]; };
   const wait = ms => new Promise(z => setTimeout(z, ms));
   const fp = () => { const f = document.getElementById('pBold').closest('[style*="inline-flex"], div'); const box = [...document.querySelectorAll('*')].find(x => x.contains(document.getElementById('pBold')) && x.style && x.style.display === 'inline-flex'); return box ? (box.classList.contains('drawmode') ? 'Farbe&Strich' : 'Schrift&Farbe') : 'zu'; };
   const sel = () => multiActive() ? [...multi.ids].sort().join(',') : (selAnn ? String(selAnn.i) : '-');`;
const tests = [
  ['Seite: 3 Texte + Linie + Rechteck', `async () => { await newDocument('A4', false, 1); const p = pages[0];
     p.annots.push({t:'text', p:[[100,700]], text:'Eins', size:12, fam:'sans', color:'#000000'},
                   {t:'text', p:[[100,660]], text:'Zwei', size:12, fam:'sans', color:'#000000'},
                   {t:'text', p:[[100,620]], text:'Drei', size:12, fam:'sans', color:'#000000'},
                   {t:'line', p:[[300,500],[400,500]], color:'#000000', w:1},
                   {t:'rect', p:[[300,400],[400,450]], color:'#000000', w:1});
     drawAnnots(p.id); setTool('select'); document.getElementById('pages').parentElement.scrollTop = 0; await new Promise(z => setTimeout(z, 100));
     ${H} return p.annots.length + ' Objekte | Abteil ' + fp(); }`],
  ['Nur Texte: Strg+Klick 0,1,2', `async () => { ${H} multiSet(pages[0].id, [0,1,2], 2); await wait(30); return sel() + ' | Abteil (soll Schrift&Farbe) ' + fp(); }`],
  ['Farbe + Größe 18 + Fett für alle Texte', `async () => { ${H} document.querySelector('#pSwatches [data-c="#d92d20"]').click();
     const s = document.getElementById('pSize'); s.value = '18'; s.onchange({target: s}); document.getElementById('pBold').click();
     return pages[0].annots.slice(0,3).map(x => x.color + '/' + x.size + (x.bold ? '/fett' : '')).join(' '); }`],
  ['Nur Zeichnungen 3,4', `async () => { ${H} multiSet(pages[0].id, [3,4], 4); await wait(30); return sel() + ' | Abteil (soll Farbe&Strich) ' + fp(); }`],
  ['Farbe blau für Zeichnungen', `async () => { ${H} document.querySelector('#pSwatches [data-c]:not([data-c="#d92d20"]):not([data-c="#000000"])').click();
     const w = document.getElementById('pWidth'); w.value = w.options[w.options.length - 1].value; w.dispatchEvent(new Event('change')); return 'Strich ' + pages[0].annots.slice(3).map(x => x.w).join('/') + ' | ' + pages[0].annots.map(x => x.t + ':' + x.color).join(' '); }`],
  ['Gemischt 0,3', `async () => { ${H} multiSet(pages[0].id, [0,3], 3); await wait(30); return sel() + ' | Abteil (soll Schrift&Farbe) ' + fp(); }`],
  ['Farbe für gemischt', `async () => { ${H} document.querySelector('#pSwatches [data-c="#d92d20"]').click(); return pages[0].annots.map(x => x.t + ':' + x.color).join(' '); }`],
  ['Einzelner Text gewählt', `async () => { ${H} multiSet(pages[0].id, [1], 1); await wait(30); return sel() + ' | Abteil (soll Schrift&Farbe) ' + fp(); }`],
  ['Auswahl leer', `async () => { ${H} multiSet(pages[0].id, [], -1); await wait(200); return sel() + ' | Abteil (soll zu) ' + fp(); }`],
];
module.exports = tests;
