// ===== Tests v3.28: Kopieren/Einfügen, Fläche/Zählen, Objekte nach Neuöffnen, Formularfelder erkennen + speichern =====
const H = `const wait = ms => new Promise(z => setTimeout(z, ms));
   const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8DwnwEJMDEgAUYGBgAqfwMBk2tq4wAAAABJRU5ErkJggg==';
   const reopen = async (bytes, name) => { dirty = false; await openFiles([new File([bytes], name || 'test.pdf', {type:'application/pdf'})]); await wait(300); };
   const kinds = p => p.annots.map(a => a.t + (a.t === 'field' ? ':' + a.kind + ':' + a.name + (a.val !== undefined ? '=' + a.val : '') : '')).join(' ');`;
const tests = [
  // --- Fläche und Zählen ---
  ['Fläche 100×100 pt', `async () => { ${H} await newDocument('A4', false, 2); setTool('area'); const id = pages[0].id, e = pageEls.get(id);
     const v = q => V(e.vp, q); areaClick(id, v([100,700])); areaClick(id, v([200,700])); areaClick(id, v([200,600])); areaClick(id, v([100,600])); finishArea();
     const a = pages[0].annots[0]; return a.t + ' ' + a.p.length + ' Ecken | ' + fmtArea(polyArea(a.p), a) + ' | ' + document.getElementById('msg').textContent; }`],
  ['Zählen: 2 rot, 1 blau, Nummern', `async () => { ${H} setTool('count'); const id = pages[0].id, e = pageEls.get(id), v = q => V(e.vp, q);
     state.color = '#d92d20'; countClick(id, v([300,500])); countClick(id, v([320,500])); state.color = '#1d4ed8'; countClick(id, v([340,500]));
     const {n, per} = countNumbers(); return pages[0].annots.filter(a => a.t === 'count').map(a => a.color + '#' + n.get(a)).join(' ') + ' | ' + JSON.stringify(per) + ' | Info: ' + document.getElementById('countInfo').textContent; }`],
  // --- Kopieren / Einfügen ---
  ['Text + Rechteck kopieren, auf Seite 2 einfügen', `async () => { ${H} setTool('select'); state.color = '#000000'; const p = pages[0];
     p.annots.push({t:'text', p:[[100,500]], text:'Hallo Kopie', size:12, fam:'sans', color:'#000000'}, {t:'rect', p:[[90,520],[200,480]], color:'#000000', w:1});
     drawAnnots(p.id); const n = p.annots.length; multiSet(p.id, [n-2, n-1], n-1); copySel(false); curId = pages[1].id; pasteClip(pages[1].id);
     const q = pages[1].annots; return q.map(a => a.t + '@' + a.p[0].map(Math.round)).join(' ') + ' | gewählt ' + (multi ? multi.ids.size : '-'); }`],
  ['Nochmal einfügen = versetzt, Strg+D', `async () => { ${H} pasteClip(pages[1].id); const q = pages[1].annots; const a = q[q.length-2];
     duplicateAnns(); return q.length + ' Elemente, 2. Einfügen bei ' + a.p[0].map(Math.round) + ', nach Strg+D ' + pages[1].annots.length; }`],
  ['Bearbeitete PDF-Zeile kopieren = ohne Abdeckung', `async () => { ${H} const c = clipClean({t:'text', p:[[1,2]], text:'x', cover:{p:[[0,0],[1,1]], color:'#fff'}, lineKey:3, orig:'x'});
     return JSON.stringify(c); }`],
  // --- Formularfelder von Hand + Speichern + Neuöffnen ---
  ['Seite mit Feldern, Tabelle, Bild, Formel', `async () => { ${H} const p = pages[0];
     store.imgT = PNG; p.annots.push({t:'img', p:[[400,300]], img:'imgT', iw:40, ih:40});
     p.annots.push({t:'text', p:[[100,300]], text:'a/b', math:true, size:14, fam:'sans', color:'#000000'});
     p.annots.push({t:'table', p:[[60,250],[300,190]], rows:2, cols:2, head:true, cells:[['Kopf','B'],['x','']], colW:[0.5,0.5], rowH:[0.5,0.5], size:10, fam:'sans', color:'#000000', w:0.75});
     p.annots.push({t:'field', p:[[100,150],[250,134]], kind:'text', name:'Name', fid:'f_a', val:'Muster'}, {t:'field', p:[[270,150],[281,139]], kind:'check', name:'OK', fid:'f_b', val:true});
     drawAnnots(p.id); return kinds(p); }`],
  ['Speichern + neu öffnen: alles zurück?', `async () => { ${H} const before = pages.map(kinds); const bytes = await buildPdf(pages); window.__b1 = bytes;
     const doc = await PDFLib.PDFDocument.load(bytes); const names = doc.getForm().getFields().map(f => f.getName() + ':' + (f.getText ? f.getText() : f.isChecked()));
     await reopen(bytes); const after = pages.map(kinds);
     return 'PDF-Felder ' + names.join(',') + ' | gleich: ' + (JSON.stringify(before) === JSON.stringify(after)) + ' | Bild da: ' + !!store[pages[0].annots.find(a => a.t === 'img').img] + ' | ' + document.getElementById('msg').textContent; }`],
  ['Wie in Edge ausgefüllt → neu öffnen', `async () => { ${H} const doc = await PDFLib.PDFDocument.load(window.__b1); const f = doc.getForm();
     f.getTextField('Name').setText('Max Mustermann'); f.getCheckBox('OK').uncheck(); const b2 = await doc.save();
     await reopen(b2); const p = pages[0]; const again = await buildPdf(pages); const d3 = await PDFLib.PDFDocument.load(again);
     return kinds(p) + ' | Felder nach erneutem Speichern: ' + d3.getForm().getFields().map(x => x.getName()).join(','); }`],
  ['Alte Datei (v3.22-Format) öffnet weiter', `async () => { ${H} const d = await PDFLib.PDFDocument.create(); const pg = d.addPage([595, 842]);
     pg.pushOperators(PDFLib.beginMarkedContent('PWDraw')); pg.drawRectangle({x:50, y:50, width:100, height:50, borderColor:PDFLib.rgb(1,0,0), borderWidth:2}); pg.pushOperators(PDFLib.endMarkedContent());
     pg.node.set(PDFLib.PDFName.of('PWObjects'), PDFLib.PDFHexString.fromText(JSON.stringify({v:1, o:[{t:'rect', p:[[50,100],[150,50]], color:'#ff0000', w:2}]})));
     d.getInfoDict().set(PDFLib.PDFName.of('PWObjects'), PDFLib.PDFString.of('1'));
     await reopen(await d.save()); return kinds(pages[0]); }`],
  // --- Felderkennung ---
  ['Formular-PDF erzeugen und erkennen', `async () => { ${H} const L = PDFLib, d = await L.PDFDocument.create(), pg = d.addPage([595, 842]), f = await d.embedFont(L.StandardFonts.Helvetica), k = L.rgb(0,0,0);
     const T = (s, x, y, sz = 11) => pg.drawText(s, {x, y, size:sz, font:f, color:k}); const Ln = (x0, y0, x1, y1, w = 0.8) => pg.drawLine({start:{x:x0, y:y0}, end:{x:x1, y:y1}, thickness:w, color:k});
     T('Antrag', 60, 780, 18);
     T('Name:', 60, 720); Ln(100, 718, 300, 718);
     T('Ort, Datum', 330, 720); T('.................................', 395, 720);
     for (let r = 0; r <= 3; r++) Ln(60, 660 - r*22, 400, 660 - r*22); [60, 180, 290, 400].forEach(x => Ln(x, 660, x, 594));
     T('Gerät', 66, 645); T('Messwert', 186, 645); T('Bemerkung', 296, 645); T('RCD', 66, 623);
     pg.drawRectangle({x:60, y:540, width:10, height:10, borderColor:k, borderWidth:0.8}); T('bestanden', 76, 541);
     pg.drawRectangle({x:160, y:540, width:10, height:10, borderColor:k, borderWidth:0.8}); T('nicht bestanden', 176, 541);
     Ln(60, 450, 250, 450); T('Unterschrift Prüfer', 60, 438, 9);
     Ln(40, 400, 555, 400, 1.5);   // Trennlinie (soll kein Feld werden)
     T('Dieser Text steht unter der Trennlinie und hat keine Lücke.', 60, 380);
     await reopen(await d.save(), 'formular.pdf'); const t0 = performance.now();
     await detectFields(false); const p = pages[0];
     return (performance.now() - t0).toFixed(0) + ' ms | ' + p.annots.filter(a => a.t === 'field').map(a => a.kind + ':' + a.name + '@' + a.p[0].map(Math.round)).join(' ; '); }`],
  ['Erkannte Felder speichern', `async () => { ${H} const b = await buildPdf(pages); const d = await PDFLib.PDFDocument.load(b);
     return d.getForm().getFields().map(f => f.constructor.name.length + ':' + f.getName()).length + ' Felder: ' + d.getForm().getFields().map(f => f.getName()).join(', '); }`],
  ['Zuletzt-Menü öffnen', `async () => { ${H} document.getElementById('bRecent').click(); await wait(100); const m = document.getElementById('ctxMenu');
     const t = m.classList.contains('open') + ' | ' + m.textContent.slice(0, 80); closeCtx(); return t; }`],
  ['Werkzeuge umschalten ohne Fehler', `async () => { ${H} for (const t of ['field', 'area', 'count', 'measure', 'select']) setTool(t); return document.body.className + ' | fieldProps ' + document.getElementById('fieldProps').style.display; }`],
];
module.exports = tests;
