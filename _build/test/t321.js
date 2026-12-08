// ===== Tests v3.21: Zeichenobjekte mit echten Mausklicks auswählen und umfärben (alle Zeichenarten, dünne Linien, Objekte im Rechteck) =====
// Objekte werden direkt eingefügt (wie aus einer älteren Version geladen). Klickpunkt jeweils einige px neben dem Strich.
const OBJ = [
  ['Stift dünn',      "{t:'ink', p:[[100,780],[175,781],[250,780]], color:'#000000', w:1}",   [175, 780], 5],
  ['Linie 0,5',       "{t:'line', p:[[100,740],[250,740]], color:'#000000', w:0.5}",          [175, 740], 5],
  ['Rechteck-Rand',   "{t:'rect', p:[[100,720],[250,680]], color:'#000000', w:1}",            [100, 700], 0, 4],
  ['Markieren',       "{t:'hl', p:[[300,780],[450,760]], color:'#ffd400', w:1}",              [375, 770], 0],
  ['Textmarker-Stift',"{t:'ink', p:[[300,740],[375,741],[450,740]], color:'#ffd400', w:8, op:0.4}", [375, 740], 6],
  ['Stift-Form',      "{t:'ink', p:[[300,720],[400,720],[350,680]], color:'#000000', w:1, closed:true}", [350, 720], 5],
  ['Maß',             "{t:'measure', p:[[100,650],[250,650]], color:'#d6336c', w:1, sc:1, un:'mm'}", [130, 650], 3],
  ['Linie im Rechteck', "{t:'line', p:[[320,640],[420,640]], color:'#000000', w:1}",          [370, 640], 3],
  ['Stift im Rechteck', "{t:'ink', p:[[320,620],[370,621],[420,620]], color:'#000000', w:1}", [370, 620], 3],
  ['Stift unter Markierung', "{t:'ink', p:[[100,600],[250,600]], color:'#000000', w:1}",      [175, 600], 2],
];
const AFTER = "{t:'rect', p:[[300,660],[460,600]], color:'#000000', w:1}, {t:'hl', p:[[100,610],[250,590]], color:'#ffd400', w:1}";   // danach gezeichnet, liegen über den Objekten davor
const COLORS = ['#d92d20', '#1d4ed8', '#16a34a', '#d92d20', '#1d4ed8', '#16a34a', '#d92d20', '#1d4ed8', '#16a34a', '#d92d20'];
const tests = [
  ['Seite mit Objekten', `async () => { await newDocument('A4', false, 1); const p = pages[0];
     p.annots.push(${OBJ.map(o => o[1]).join(', ')}, ${AFTER}); drawAnnots(p.id); setTool('select');
     document.getElementById('pages').parentElement.scrollTop = 0; await new Promise(z => setTimeout(z, 100)); return p.annots.length + ' Objekte'; }`],
];
OBJ.forEach(([name, , pt, dy, dx], i) => {
  tests.push([name + ': klicken', `async () => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [${pt}]);
     return {__clicks: [[b.left + v[0] + ${dx || 0}, b.top + v[1] + ${dy}]]}; }`]);
  tests.push([name + ': gewählt/umfärben', `async () => { await new Promise(z => setTimeout(z, 50)); const fp = document.getElementById('fontProps');
     const got = selAnn ? selAnn.i : -1; const shown = fp.style.display;
     const sw = document.querySelector('#pSwatches [data-c="${COLORS[i]}"]'); if (sw && sw.offsetParent !== null) sw.click();
     const a = pages[0].annots[${i}];
     return (got === ${i} ? 'OK gewählt' : 'FALSCH gewählt: ' + got) + ' | Abteil ' + shown + ' | Farbe ' + a.color + (a.color === '${COLORS[i]}' ? ' OK' : ' NICHT umgefärbt'); }`]);
});
tests.push(['Rechteck innen klicken', `async () => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [440, 615]);
   return {__clicks: [[b.left + v[0], b.top + v[1]]]}; }`]);
tests.push(['Rechteck innen gewählt', `async () => { await new Promise(z => setTimeout(z, 50)); return selAnn ? selAnn.i + (selAnn.i === ${OBJ.length} ? ' OK' : ' FALSCH') : 'nichts'; }`]);
tests.push(['Strichstärke ändern', `async () => { const w = document.getElementById('pWidth'); w.value = '3'; w.onchange({target: w}); return pages[0].annots[${OBJ.length}].w; }`]);
tests.push(['Neben allem klicken', `async () => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [520, 500]);
   return {__clicks: [[b.left + v[0], b.top + v[1]]]}; }`]);
tests.push(['Auswahl aufgehoben', `async () => { await new Promise(z => setTimeout(z, 50)); return (selAnn ? 'noch gewählt' : 'OK keine Auswahl') + ' | Abteil ' + document.getElementById('fontProps').style.display; }`]);
module.exports = tests;
