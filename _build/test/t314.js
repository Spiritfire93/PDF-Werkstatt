// ===== Tests v3.14: weicher Umbruch, Randbindung, Listen, Teilformatierung, Drehen =====
const H = `
  const fake = (id, v, extra = {}) => { const r = pageEls.get(id).svg.getBoundingClientRect(); return Object.assign({button:0, pointerType:'mouse', pointerId:1, clientX:r.left + v[0], clientY:r.top + v[1], target:pageEls.get(id).svg, preventDefault(){}}, extra); };
  const type = (s) => { const ta = editing.ta; ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); };
  const key = (k, o = {}) => { const ev = new KeyboardEvent('keydown', Object.assign({key: k, bubbles: true, cancelable: true}, o)); editing.ta.dispatchEvent(ev); };
  const newText = async () => { await newDocument('A4', false, 1); const id = pages[0].id; setTool('text'); onPointerDown(fake(id, [10, 120]), id); return id; };
`;
module.exports = [
  ['Weicher Umbruch', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     type('Dies ist ein langer Satz, der am rechten Rand der Seite weich umbrechen soll und beim Einfügen weiter vorne neu fließt. '.repeat(3));
     const n1 = layText(a, 1).lines.length, hard = a.text.includes('\\n');
     editing.ta.setSelectionRange(0, 0); type('NEU EINGEFÜGT ');
     const L = layText(a, 1), M = marginBox(vpOf(pages[0], 1), 1), x0 = V(vpOf(pages[0], 1), a.p[0])[0];
     const maxRight = Math.max(...L.lines.map(l => x0 + l.x + l.w - (a.text.slice(l.e - 1, l.e) === ' ' ? 4 : 0)));
     commitEdit(); return {zeilen: n1, harteUmbrueche: hard, startX: Math.round(x0), linkerRand: Math.round(M.x0), rechts: Math.round(maxRight), rechterRand: Math.round(M.x1), wrapW: Math.round(a.wrapW)}; }`],
  ['Liste: Folgezeilen unter dem Text', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     toggleList('dot'); type('Erster Punkt mit sehr viel Text, damit er auf jeden Fall über mehrere Zeilen umbricht und die Einrückung sichtbar wird.');
     key('Enter', {ctrlKey: true}); type('Folgezeile im selben Punkt'); key('Enter'); type('Zweiter Punkt');
     const L = layText(a, 1); const r = {text: a.text.replace(/\\n/g, '⏎'), x: L.lines.map(l => Math.round(l.x * 10) / 10)}; commitEdit(); return r; }`],
  ['Nummerierte Liste + Tab', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     key('7', {code: 'Digit7', ctrlKey: true, shiftKey: true}); type('eins'); key('Enter'); type('zwei'); key('Enter'); key('Tab'); type('unter'); key('Enter'); key('Tab', {shiftKey: true}); type('drei');
     const t = a.text; commitEdit(); return t.replace(/\\n/g, ' ⏎ '); }`],
  ['Teilformatierung', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     type('normal FETT rot'); editing.ta.setSelectionRange(7, 11); $('#pBold').click(); editing.ta.setSelectionRange(12, 15); applyProp('color', '#ff0000'); applyProp('size', 18);
     editing.ta.setSelectionRange(0, 6); $('#pUnder').click(); commitEdit();
     const L = layText(a, 1); const segs = L.lines[0].segs.map(s => s.t + '[' + (s.st.b ? 'b' : '') + (s.st.u ? 'u' : '') + s.st.c + ' ' + s.st.z + ']');
     const out = await buildPdf(pages); const doc = await pdfjsLib.getDocument({data: out}).promise; const tc = await (await doc.getPage(1)).getTextContent();
     return {segs, pdf: tc.items.map(i => i.str + '@' + i.fontName.slice(-6)).join(' | ')}; }`],
  ['Drehen', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0]; type('Gedreht'); commitEdit();
     a.rot = 30; drawAnnots(id); const tr = pageEls.get(id).svg.querySelector('text.txt').getAttribute('transform');
     const out = await buildPdf(pages); const doc = await pdfjsLib.getDocument({data: out}).promise; const it = (await (await doc.getPage(1)).getTextContent()).items[0];
     return {svg: tr, pdfWinkel: Math.round(Math.atan2(it.transform[1], it.transform[0]) * 180 / Math.PI)}; }`],
  ['Randbindung beim Verschieben', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0]; type('Verschieben'); commitEdit();
     setTool('select'); const e = pageEls.get(id); e.svg.setPointerCapture = () => {}; selAnn = {pid: id, i: 0}; drawAnnots(id);
     const b = V(e.vp, a.p[0]); startDrag(fake(id, b), id, 'move'); e.svg.onpointermove(fake(id, [b[0] - 300, b[1] - 300])); e.svg.onpointerup(fake(id, b));
     const g = e.svg.querySelector('g[data-i="0"]'), bb = annBox(a, e.vp, g), M = marginBox(e.vp, zoom);
     return {boxLinks: Math.round(bb.x), randLinks: Math.round(M.x0), boxOben: Math.round(bb.y), randOben: Math.round(M.y0)}; }`],
  ['Editor-Klick (Layout)', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0]; type('Hallo Welt'); const e = pageEls.get(id);
     const b = V(e.vp, a.p[0]), L = layText(a, zoom), x = L.pos(6).x; const k = layHit(a, e.vp, [b[0] + x + 1, b[1] - 2]);
     const hasCaret = !!editing.back.querySelector('.lcaret'); commitEdit(); return {index: k, caret: hasCaret}; }`],
];
