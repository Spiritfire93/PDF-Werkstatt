// ===== Tests v3.28 (Teil 2): Scan-Formular, echte Mausklicks für Fläche und Feld, Kopieren über Zwischenablage-Ereignisse =====
const H = `const wait = ms => new Promise(z => setTimeout(z, ms));
   const at = (x, y, k = 0) => { const p = pages[k], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [x, y]); return [b.left + v[0], b.top + v[1]]; };
   const reopen = async (bytes, name) => { dirty = false; await openFiles([new File([bytes], name || 'test.pdf', {type:'application/pdf'})]); await wait(300); };`;
const tests = [
  ['Gescanntes Formular (Bild, leicht schief, Rauschen)', `async () => { ${H} const L = PDFLib, d = await L.PDFDocument.create(), pg = d.addPage([595, 842]), f = await d.embedFont(L.StandardFonts.Helvetica), k = L.rgb(0,0,0);
     const T = (s, x, y, sz = 11) => pg.drawText(s, {x, y, size:sz, font:f, color:k}); const Ln = (x0, y0, x1, y1, w = 0.8) => pg.drawLine({start:{x:x0, y:y0}, end:{x:x1, y:y1}, thickness:w, color:k});
     T('Name:', 60, 720); Ln(100, 718, 300, 718); T('Vorname:', 320, 720); Ln(375, 718, 540, 718);
     for (let r = 0; r <= 2; r++) Ln(60, 660 - r*22, 400, 660 - r*22); [60, 230, 400].forEach(x => Ln(x, 660, x, 616));
     T('Stromkreis', 66, 645); T('Isolationswert', 236, 645);
     const src = await d.save(); const sd = await pdfjsLib.getDocument({data: src}).promise, sp = await sd.getPage(1), vp = sp.getViewport({scale: 200/72});
     const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; const ctx = c.getContext('2d'); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, c.width, c.height);
     ctx.save(); ctx.translate(c.width/2, c.height/2); ctx.rotate(0.3 * Math.PI/180); ctx.translate(-c.width/2, -c.height/2);
     await sp.render({canvasContext: ctx, viewport: vp, background: 'rgba(0,0,0,0)'}).promise; ctx.restore();
     const id = ctx.getImageData(0, 0, c.width, c.height); for (let i = 0; i < id.data.length; i += 4){ const n = (Math.random() - 0.5) * 50; id.data[i] += n; id.data[i+1] += n; id.data[i+2] += n; } ctx.putImageData(id, 0, 0);
     const jpg = await new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/jpeg', 0.8));
     const d2 = await L.PDFDocument.create(), p2 = d2.addPage([595, 842]), im = await d2.embedJpg(jpg); p2.drawImage(im, {x:0, y:0, width:595, height:842});
     await reopen(await d2.save(), 'scan.pdf'); await detectFields(false);
     const dbg = await FormDetect.debug(pages[0]); return (pages[0].annots.filter(a => a.t === 'field').map(a => a.kind + ':' + a.name + '@' + a.p[0].map(Math.round) + '-' + a.p[1].map(Math.round)).join(' ; ') || 'nichts') + ' || Zellen ' + JSON.stringify(dbg.C) + ' H ' + JSON.stringify(dbg.H.filter(h => h.x1 - h.x0 > 20)); }`],
  ['Feld von Hand aufziehen (echte Maus)', `async () => { ${H} await newDocument('A4', false, 2); setTool('field'); await wait(100); const a = at(100, 500), b = at(260, 480); return {__drags: [[a[0], a[1], b[0], b[1]]]}; }`],
  ['Feld da? Doppelklick öffnet Dialog', `async () => { ${H} await wait(100); const f = pages[0].annots.find(a => a.t === 'field'); const c = at(180, 490); return {__clicks: [[c[0], c[1]], [c[0], c[1]]], f: f && (f.kind + ':' + f.name)}; }`],
  ['Dialog: Name „Kunde“, mehrzeilig', `async () => { ${H} await wait(100); const d = document.getElementById('dField'); const open = d.open;
     document.getElementById('fdName').value = 'Kunde'; document.getElementById('fdKind').value = 'multi'; document.getElementById('fdOk').click();
     const f = pages[0].annots.find(a => a.t === 'field'); return 'Dialog offen: ' + open + ' | ' + f.name + ' multi=' + f.multi; }`],
  ['Ankreuzfeld per Klick', `async () => { ${H} document.querySelector('#fieldProps [data-fkind="check"]').click(); const c = at(300, 490); return {__clicks: [[c[0], c[1]]]}; }`],
  ['Ankreuzfeld angelegt', `async () => { ${H} await wait(100); return pages[0].annots.filter(a => a.t === 'field').map(a => a.kind + ':' + a.name + ' ' + Math.round(Math.abs(a.p[0][0]-a.p[1][0])) + 'pt').join(' | '); }`],
  ['Fläche mit echten Klicks + Doppelklick', `async () => { ${H} setTool('area'); const P1 = at(100, 700), P2 = at(300, 700), P3 = at(300, 600);
     return {__clicks: [[P1[0], P1[1]], [P2[0], P2[1]], [P3[0], P3[1]], [P3[0], P3[1]]]}; }`],
  ['Fläche fertig (Dreieck 200×100 pt)', `async () => { ${H} await wait(100); const a = pages[0].annots.find(x => x.t === 'area'); return (areaDraft ? 'noch offen ' : 'fertig ') + (a ? a.p.length + ' Ecken ' + fmtArea(polyArea(a.p), a) : 'keine'); }`],
  ['Strg+C / Strg+V über Zwischenablage-Ereignisse', `async () => { ${H} setTool('select'); const p = pages[0]; p.annots.push({t:'text', p:[[100,200]], text:'Zwischenablage', size:12, fam:'sans', color:'#000000'}); drawAnnots(p.id);
     selAnn = {pid:p.id, i:p.annots.length-1}; multi = null;
     const dt = new DataTransfer(); document.body.dispatchEvent(new ClipboardEvent('copy', {clipboardData: dt, bubbles:true}));
     const copied = dt.getData('text/plain'); curId = pages[1].id;
     const dt2 = new DataTransfer(); dt2.setData('text/plain', copied); document.body.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt2, bubbles:true}));
     const dt3 = new DataTransfer(); dt3.setData('text/plain', 'Text aus Word\\nZeile 2'); document.body.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt3, bubbles:true}));
     return 'kopiert: ' + copied + ' | Seite 2: ' + pages[1].annots.map(a => a.t + ':' + JSON.stringify(a.text)).join(' '); }`],
  ['Speichern + Öffnen mit Fläche/Zählen/Feldern', `async () => { ${H} setTool('count'); const id = pages[0].id, e = pageEls.get(id); countClick(id, V(e.vp, [400, 600]));
     const before = pages.map(p => p.annots.map(a => a.t).join(',')); const b = await buildPdf(pages); await reopen(b);
     return JSON.stringify(before) === JSON.stringify(pages.map(p => p.annots.map(a => a.t).join(','))) ? 'gleich: ' + before.join(' / ') : 'ANDERS: ' + before + ' -> ' + pages.map(p => p.annots.map(a => a.t).join(',')); }`],
];
module.exports = tests;
