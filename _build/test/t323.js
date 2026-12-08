// ===== Tests v3.23: bearbeitete PDF-Zeile mit Entf löschen (Abdeckung bleibt, Original kommt nicht zurück) =====
const H = `const px = async (bytes, x, y) => { const d = await pdfjsLib.getDocument({data: bytes.slice()}).promise, pg = await d.getPage(1), vp = pg.getViewport({scale:1});
     const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height); await pg.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
     const q = vp.convertToViewportPoint(x, y), dt = c.getContext('2d').getImageData(Math.round(q[0]) - 30, Math.round(q[1]) - 8, 60, 12).data;
     let dark = 0; for (let i = 0; i < dt.length; i += 4) if (dt[i] < 128) dark++; return dark + ' dunkle Pixel'; };
   const at = (x, y) => { const p = pages[0], e = pageEls.get(p.id), b = e.svg.getBoundingClientRect(), v = V(e.vp, [x, y]); return [b.left + v[0], b.top + v[1]]; };
   const info = () => { const a = pages[0].annots; return a.length + ' Objekt(e) ' + JSON.stringify(a.map(x => ({text: x.text, cover: !!x.cover}))) + ' | gewählt ' + (selAnn ? selAnn.i : '-'); };`;
const tests = [
  ['PDF mit Textzeile', `async () => { ${H} await newDocument('A4', false, 1);
     pages[0].annots.push({t:'text', p:[[100,700]], text:'Hallo Welt Zeile', size:14, fam:'sans', color:'#000000'});
     const b = await buildPdf(pages); dirty = false; await openFiles([new File([b], 'pw-test323.pdf', {type:'application/pdf'})]);
     document.getElementById('pages').parentElement.scrollTop = 0; await new Promise(z => setTimeout(z, 300));
     return 'Original ' + await px(sources[pages[0].src].bytes, 150, 704) + ' | ' + info(); }`],
  ['Zeile anklicken (Text bearbeiten)', `async () => { ${H} setTool('edit'); return {__clicks: [at(130, 704)]}; }`],
  ['Editor offen, schließen, verschieben', `async () => { ${H} await new Promise(z => setTimeout(z, 600)); const ok = !!editing; setTool('select');
     const a = pages[0].annots[0]; if (a) a.p = a.p.map(q => [q[0], q[1] - 60]); drawAnnots(pages[0].id);
     return 'Editor ' + ok + ' | ' + info(); }`],
  ['Verschobenen Text anklicken', `async () => { ${H} await new Promise(z => setTimeout(z, 500)); return {__clicks: [at(130, 644)]}; }`],
  ['Entf drücken', `async () => { ${H} await new Promise(z => setTimeout(z, 500)); return {__keys: ['Delete'], sel: info()}; }`],
  ['Nach Entf', `async () => { ${H} await new Promise(z => setTimeout(z, 100)); const b = await buildPdf(pages);
     return info() + ' | Originalstelle ' + await px(b, 150, 704) + ' (0 = weg) | neue Stelle ' + await px(b, 150, 644) + ' | ' + document.getElementById('msg').textContent; }`],
  ['Strg+Z', `async () => { ${H} undo(); return info(); }`],
  ['Entf (nach Redo) zweimal', `async () => { ${H} redo(); selAnn = {pid: pages[0].id, i: 0}; return {__keys: ['Delete']}; }`],
  ['Danach', `async () => { ${H} await new Promise(z => setTimeout(z, 100)); return info() + ' | ' + document.getElementById('msg').textContent; }`],
  ['Eigener Text + Rücktaste', `async () => { ${H} pages[0].annots.push({t:'text', p:[[100,500]], text:'Eigen', size:12, fam:'sans', color:'#000000'}); drawAnnots(pages[0].id);
     await new Promise(z => setTimeout(z, 100)); return {__clicks: [at(110, 504)]}; }`],
  ['Rücktaste drücken', `async () => { ${H} await new Promise(z => setTimeout(z, 500)); return {__keys: ['Backspace'], sel: info()}; }`],
  ['Nach Rücktaste', `async () => { ${H} await new Promise(z => setTimeout(z, 100)); return info(); }`],
];
module.exports = tests;
