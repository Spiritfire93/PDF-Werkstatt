// ===== Tests v3.18: Listenart von Hand, „ab jetzt fett“, Zeilenhöhe je Schrift, Tabellen zurückholen/mitschieben, gedrehter Text im Editor =====
const H = `
  const fake = (id, v, extra = {}) => { const r = pageEls.get(id).svg.getBoundingClientRect(); return Object.assign({button:0, pointerType:'mouse', pointerId:1, clientX:r.left + v[0], clientY:r.top + v[1], target:pageEls.get(id).svg, preventDefault(){}}, extra); };
  const type = (s) => { const ta = editing.ta; ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); };
  const key = (k, o = {}) => { const ev = new KeyboardEvent('keydown', Object.assign({key: k, bubbles: true, cancelable: true}, o)); editing.ta.dispatchEvent(ev); };
  const newText = async () => { await newDocument('A4', false, 1); const id = pages[0].id; setTool('text'); onPointerDown(fake(id, [10, 120]), id); return id; };
  const mkTable = (p, y, rows, head) => { const v1 = vpOf(p, 1), M = marginBox(v1, 1), h = 20;
    const a = {t:'table', p:[P(v1, [M.x0, y]), P(v1, [M.x0 + 300, y + rows*h])], rows, cols:2, head, cells: Array.from({length: rows}, (_, r) => ['Zeile ' + (r+1), '']),
      colW:[0.5, 0.5], rowH: Array(rows).fill(1/rows), size: 11, fam:'sans', color:'#000000', w:0.75, rowMin: Array(rows).fill(h)};
    p.annots.push(a); drawAnnots(p.id); return p.annots.length - 1; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
`;
module.exports = [
  ['Liste: Punkt ↔ Nummer, Ebenen bleiben', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     setList('dot'); type('eins'); key('Enter'); type('zwei'); key('Enter'); key('Tab'); type('unter'); key('Enter', {ctrlKey: true}); type('folge');
     const t0 = a.text; editing.ta.select(); setList('num'); const t1 = a.text, k1 = listKindAt();
     editing.ta.setSelectionRange(1, 1); setList('dot'); const t2 = a.text;
     editing.ta.select(); setList('none'); const t3 = a.text;
     commitEdit(); const f = s => s.replace(/\\n/g, ' ⏎ ');
     return {start: f(t0), nummern: f(t1), art: k1, ersteWiederPunkt: f(t2), keine: f(t3)}; }`],
  ['Liste: Menü am Schnellzugriff', `async () => { ${H} const id = await newText(); type('Zeile');
     const q = document.querySelector('#quickGrp [data-qtool="list"]'); q.click(); const m = document.getElementById('listMenu');
     const labels = [...m.querySelectorAll('button')].map(b => b.textContent), offen = m.classList.contains('open');
     m.querySelector('[data-list="num"]').click(); const t = pages[0].annots[0].text; commitEdit();
     return {label: q.textContent, offen, labels, text: t, zu: !m.classList.contains('open')}; }`],
  ['Ab jetzt fett tippen', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     type('normal '); $('#pBold').click(); const btn1 = $('#pBold').classList.contains('on'); type('fett'); $('#pBold').click(); type(' wieder');
     const wholeBold = !!a.bold; commitEdit();
     const segs = layText(a, 1).lines[0].segs.map(s => s.t + (s.st.b ? '[b]' : ''));
     return {knopfAn: btn1, ganzesFeldFett: wholeBold, segs}; }`],
  ['Vormerkung verfällt beim Wegklicken; aus mitten im Fetten', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     type('abc def'); $('#pBold').click(); editing.ta.setSelectionRange(1, 1); document.dispatchEvent(new Event('selectionchange')); type('X');
     editing.ta.setSelectionRange(0, 8); $('#pBold').click(); editing.ta.setSelectionRange(4, 4); $('#pBold').click(); type('n');
     commitEdit(); return layText(a, 1).lines[0].segs.map(s => s.t + (s.st.b ? '[b]' : '')); }`],
  ['Fett bei leerem Text = ganzes Feld', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     $('#pBold').click(); type('alles fett'); const r = {bold: !!a.bold, cb: !!a.cb}; $('#pBold').click(); commitEdit(); return r; }`],
  ['Zeilenhöhe je größter Schrift', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0];
     type('klein\\nGROSS gemischt\\nklein'); editing.ta.setSelectionRange(6, 11); applyProp('size', 30); commitEdit();
     const L = layText(a, 1), y = L.lines.map(l => Math.round(l.y * 10) / 10);
     const out = await buildPdf(pages); const doc = await pdfjsLib.getDocument({data: out}).promise; const tc = await (await doc.getPage(1)).getTextContent();
     const ys = tc.items.filter(i => i.str.trim()).map(i => i.str + '@' + Math.round(i.transform[5]));
     return {zeilenY: y, abstand12: Math.round((y[1] - y[0]) * 10) / 10, abstand23: Math.round((y[2] - y[1]) * 10) / 10, pdf: ys}; }`],
  ['Tabelle: Zeilen zurückholen', `async () => { ${H} await newDocument('A4', false, 1); const p = pages[0], M = marginBox(vpOf(p, 1), 1);
     const i = mkTable(p, M.y1 - 5*20 - 2, 5, true), a = p.annots[i]; a.cells[0] = ['Kopf A', 'Kopf B'];
     startCellEdit(p.id, i, [3, 1]); type('Viel Text\\nmit mehreren\\nZeilen\\nder die Zeile\\nüber den Rand\\nwachsen lässt'); await wait(600);
     const b = pages[1] && pages[1].annots.find(x => x.t === 'table'), vorher = {a: a.cells.map(r => r[0]).join(','), b: b && b.cells.map(r => r[0]).join(',')};
     const ed = editing; const pg = pages.find(x => x.id === ed.pid), ta = ed.ta; ta.select(); type('kurz'); await wait(300); commitEdit();
     const b2 = pages[1].annots.find(x => x.t === 'table');
     return {vorher, ersteNachher: a.cells.map(r => r[0]).join(','), fortsetzungNachher: b2 ? b2.cells.map(r => r[0]).join(',') : 'entfernt'}; }`],
  ['Tabelle: Fortsetzung zieht mit', `async () => { ${H} await newDocument('A4', false, 1); const p = pages[0], M = marginBox(vpOf(p, 1), 1);
     const i = mkTable(p, M.y1 - 5*20 - 2, 5, false), a = p.annots[i]; a.cells[3][1] = 'A\\nB\\nC\\nD\\nE\\nF'; fitTableRows(p, a); await tableOverflow(p.id, i);
     const q = pages[1], b = q.annots.find(x => x.t === 'table');
     setTool('select'); selAnn = {pid: p.id, i}; drawAnnots(p.id); const e = pageEls.get(p.id); e.svg.setPointerCapture = () => {};
     const T = tableGeom(a, e.vp, zoom); startDrag(fake(p.id, [T.x + 10, T.y + 5]), p.id, 'move'); e.svg.onpointermove(fake(p.id, [T.x + 10 + 40*zoom, T.y + 5])); e.svg.onpointerup(fake(p.id, [0, 0]));
     const xa = Math.round(vRect(vpOf(p,1), a.p[0], a.p[1]).x), xb = Math.round(vRect(vpOf(q,1), b.p[0], b.p[1]).x);
     return {xErste: xa, xFortsetzung: xb, gleich: xa === xb}; }`],
  ['Gedrehter Text: Klick und Markieren im Editor', `async () => { ${H} const id = await newText(); const a = pages[0].annots[0]; type('Gedrehter Text'); commitEdit();
     a.rot = 30; drawAnnots(id); const e = pageEls.get(id); startEdit(id, 0, false);
     const b = V(e.vp, a.p[0]), L = layText(a, zoom), at = k => rotPt([b[0] + L.pos(k).x + 1, b[1] - 3], b, 30);
     const k1 = layHit(a, e.vp, at(9)), ta = editing.ta;
     ta.dispatchEvent(new PointerEvent('pointerdown', {button: 0, clientX: e.svg.getBoundingClientRect().left + at(0)[0], clientY: e.svg.getBoundingClientRect().top + at(0)[1], bubbles: true, pointerId: 1}));
     ta.onpointermove && ta.onpointermove({clientX: e.svg.getBoundingClientRect().left + at(8)[0], clientY: e.svg.getBoundingClientRect().top + at(8)[1]});
     const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd), lsel = editing.back.querySelectorAll('.lsel').length, tr = editing.back.style.transform;
     ta.onpointerup && ta.onpointerup(); commitEdit(); return {klickIndex: k1, markiert: sel, markierungsKaesten: lsel, editorGedreht: tr}; }`],
];
