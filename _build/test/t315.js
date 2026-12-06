// ===== Tests v3.15: dynamische Zeilenhöhe, Spaltenbreite, seitenübergreifende Tabellen; Regression „Text bearbeiten“ =====
const H = `
  const fake = (id, v) => { const r = pageEls.get(id).svg.getBoundingClientRect(); return {button:0, pointerType:'mouse', pointerId:1, clientX:r.left + v[0], clientY:r.top + v[1], target:pageEls.get(id).svg, preventDefault(){}}; };
  const type = (s) => { const ta = editing.ta; ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); };
  const mkTable = (p, y, rows, head) => { const v1 = vpOf(p, 1), M = marginBox(v1, 1), h = 20;
    const a = {t:'table', p:[P(v1, [M.x0, y]), P(v1, [M.x0 + 300, y + rows*h])], rows, cols:2, head, cells: Array.from({length: rows}, (_, r) => ['Zeile ' + (r+1), '']),
      colW:[0.5, 0.5], rowH: Array(rows).fill(1/rows), size: 11, fam:'sans', color:'#000000', w:0.75, rowMin: Array(rows).fill(h)};
    p.annots.push(a); drawAnnots(p.id); return p.annots.length - 1; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
`;
module.exports = [
  ['Wachsen und Schrumpfen', `async () => { ${H} await newDocument('A4', false, 1); const p = pages[0], i = mkTable(p, 100, 3, false), a = p.annots[i];
     const h = () => tableGeom(a, vpOf(p, 1), 1).rh.map(x => Math.round(x));
     startCellEdit(p.id, i, [1, 1]); const h0 = h(); type('Ein langer Text, der in der schmalen Zelle über mehrere Zeilen umbricht und die Zeile wachsen lässt.'); await wait(50); const h1 = h();
     editing.ta.select(); type('kurz'); await wait(50); const h2 = h(); commitEdit(); return {vorher: h0, gewachsen: h1, geschrumpft: h2}; }`],
  ['Spaltenbreite ändert Zeilenhöhe', `async () => { ${H} await newDocument('A4', false, 1); const p = pages[0], i = mkTable(p, 100, 2, false), a = p.annots[i];
     a.cells[0][0] = 'Text der bei schmaler Spalte umbrechen muss'; fitTableRows(p, a); const h0 = Math.round(tableGeom(a, vpOf(p,1), 1).rh[0]);
     setTool('select'); selAnn = {pid: p.id, i}; drawAnnots(p.id); const e = pageEls.get(p.id); e.svg.setPointerCapture = () => {};
     const T = tableGeom(a, e.vp, zoom); startBorderDrag(fake(p.id, [T.xs[1], T.y + 5]), p.id, 'col', 1); e.svg.onpointermove(fake(p.id, [T.xs[1] - 90, T.y + 5])); e.svg.onpointerup(fake(p.id, [0, 0]));
     const h1 = Math.round(tableGeom(a, vpOf(p,1), 1).rh[0]); return {vorher: h0, nachSchmaler: h1}; }`],
  ['Seitenumbruch mit Kopfzeile', `async () => { ${H} await newDocument('A4', false, 1); const p = pages[0], M = marginBox(vpOf(p, 1), 1);
     const i = mkTable(p, M.y1 - 5*20 - 2, 5, true), a = p.annots[i]; a.cells[0] = ['Kopf A', 'Kopf B'];
     startCellEdit(p.id, i, [3, 1]); type('Viel Text\\nmit mehreren\\nZeilen\\nder die Zeile\\nüber den Rand\\nwachsen lässt'); await wait(600);
     const q = pages[1], b = q && q.annots.find(x => x.t === 'table');
     return {seiten: pages.length, ersteTabelle: a.cells.map(r => r[0]).join(','), fortsetzung: b && b.cells.map(r => r[0]).join(','), kopfWdh: b && b.headRep,
       editiertAufSeite: editing ? pages.findIndex(x => x.id === editing.pid) + 1 : null, zelle: editing && editing.cell }; }`],
  ['Regression: PDF-Zeile bearbeiten', `async () => { ${H}
     const d = await PDFLib.PDFDocument.create(); const pg = d.addPage([595, 842]); const f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
     pg.drawText('Originalzeile zum Bearbeiten', {x: 100, y: 700, size: 14, font: f}); const bytes = await d.save();
     dirty = false; await openFiles([new File([bytes], 'edit-test.pdf', {type:'application/pdf'})]); const id = pages[0].id; await renderPage(id);
     setTool('edit'); linesCache[id] = await textLines(id); const e = pageEls.get(id), v = V(e.vp, [120, 705]), hit = lineAt(id, v);
     await beginEditLine(id, hit, v); const ok = !!editing && !!editing.back; type(' – geändert'); commitEdit();
     const out = await buildPdf(pages); const doc = await pdfjsLib.getDocument({data: out}).promise; const tc = await (await doc.getPage(1)).getTextContent();
     return {editorEbene: ok, text: tc.items.map(x => x.str).join('|')}; }`],
];
