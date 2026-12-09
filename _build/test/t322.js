// ===== Tests v3.22: Zeichenobjekte überstehen Speichern + Öffnen (eingebettete Daten, Klammern entfernt), Schnellzugriff „Auswahl“ =====
const H = `const px = async (bytes, x, y, n = 1) => { const d = await pdfjsLib.getDocument({data: bytes.slice()}).promise, pg = await d.getPage(n), vp = pg.getViewport({scale:1});
     const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height); await pg.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
     const q = vp.convertToViewportPoint(x, y), v = c.getContext('2d').getImageData(Math.round(q[0]), Math.round(q[1]), 1, 1).data; return [v[0], v[1], v[2]].join(','); };
   const reopen = async (bytes, name) => { dirty = false; await openFiles([new File([bytes], name || 'pw-test_bearbeitet.pdf', {type:'application/pdf'})]); };`;
const OBJ = "{t:'line', p:[[100,700],[300,700]], color:'#ff0000', w:4}, {t:'rect', p:[[100,650],[300,550]], color:'#0000ff', w:2}, {t:'hl', p:[[350,650],[500,600]], color:'#ffd400', w:1},"
  + " {t:'ink', p:[[100,500],[200,520],[300,500]], color:'#16a34a', w:3}, {t:'measure', p:[[100,450],[300,450]], color:'#d6336c', w:1, sc:1, un:'mm'},"
  + " {t:'angle', p:[[350,450],[450,450],[400,520]], color:'#000000', w:1}, {t:'ink', p:[[100,300],[200,300]], color:'#ffffff', w:12, mask:true},"
  + " {t:'text', p:[[100,200]], text:'Hallo', size:12, fam:'sans', color:'#000000'}";
const tests = [
  ['Speichern mit Objekten', `async () => { ${H} await newDocument('A4', false, 1); pages[0].annots.push(${OBJ});
     window.__b1 = await buildPdf(pages); const d = await pdfjsLib.getDocument({data: __b1.slice()}).promise, m = await d.getMetadata();
     return 'Kennung ' + JSON.stringify(m.info.Custom) + ' | Linie sichtbar ' + await px(__b1, 200, 700); }`],
  ['Öffnen: Objekte zurück', `async () => { ${H} await reopen(__b1); const a = pages[0].annots;
     return a.length + ' Objekte (' + a.map(x => x.t).join(',') + ')' + (a.length === 7 ? ' OK' : ' FALSCH') + ' | ' + document.getElementById('msg').textContent; }`],
  ['Quelle ohne eingebrannte Striche', `async () => { ${H} const s = sources[pages[0].src];
     return 'Linie ' + await px(s.bytes, 200, 700) + ' | Rechteck ' + await px(s.bytes, 100, 600) + ' | Abdeckung bleibt ' + await px(s.bytes, 150, 300) + ' | Text ' + (await (await s.pdf.getPage(1)).getTextContent()).items.map(i => i.str).join(''); }`],
  ['Umfärben, verschieben, speichern', `async () => { ${H} const a = pages[0].annots[0]; a.color = '#1d4ed8'; a.p = a.p.map(q => [q[0], q[1] - 20]);
     window.__b2 = await buildPdf(pages); return 'neu ' + await px(__b2, 200, 680) + ' | alt weg ' + await px(__b2, 200, 700); }`],
  ['Zweites Öffnen', `async () => { ${H} await reopen(__b2); const a = pages[0].annots;
     return a.length + ' Objekte, Linie ' + a[0].color + ' y=' + a[0].p[0][1] + ' | Quelle bei Linie ' + await px(sources[pages[0].src].bytes, 200, 680); }`],
  ['Fremd umgebaut: Seite bleibt', `async () => { ${H} const L = PDFLib, d = await L.PDFDocument.load(__b2), p = d.getPages()[0], k = L.PDFName.of('PWObjects');
     const r = p.node.lookup(k), o = JSON.parse(r.decodeText ? r.decodeText() : new TextDecoder().decode(L.decodePDFRawStream(r).decode())); o.o.push({t:'line', p:[[1,1],[2,2]], color:'#000000', w:1}); p.node.set(k, L.PDFHexString.fromText(JSON.stringify(o)));
     await reopen(await d.save()); return pages[0].annots.length + ' Objekte (erwartet 0) | Linie weiter sichtbar ' + await px(sources[pages[0].src].bytes, 200, 680); }`],
  ['Gedrehte Seite', `async () => { ${H} await newDocument('A4', false, 1); pages[0].rot = 90; pages[0].annots.push({t:'line', p:[[100,700],[300,700]], color:'#ff0000', w:4});
     const b = await buildPdf(pages); await reopen(b); const a = pages[0].annots[0];
     return 'rotOf ' + rotOf(pages[0]) + ' | Linie ' + JSON.stringify(a && a.p) + ' | Quelle ' + await px(sources[pages[0].src].bytes, 200, 700); }`],
  ['Schnellzugriff Auswahl', `async () => { setTool('ink'); const q = document.querySelector('#quickGrp [data-qtool="select"]'); q.click();
     const first = document.querySelector('#quickGrp [data-qtool]').dataset.qtool;
     const caps = [...document.querySelectorAll('#toolrow .grp.dd')].filter(g => g.offsetParent !== null).map(g => g.querySelector('.gcap').textContent);
     return 'Werkzeug ' + tool + ' | erster Knopf ' + first + ' | Menüs: ' + caps.join(' / '); }`],
];
module.exports = tests;
