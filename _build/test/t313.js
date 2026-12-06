// ===== Tests v3.13: Wurzel über Bruch, „=“-Rechner, Radierer für alles =====
const helpers = `
  const line = (x0, y0, x1, y1, n = 12) => Array.from({length: n}, (_, k) => ({x: x0 + (x1 - x0) * k / (n - 1), y: y0 + (y1 - y0) * k / (n - 1)}));
  const fake = (id, v, pid = 1) => { const r = pageEls.get(id).svg.getBoundingClientRect(); return {button:0, pointerType:'mouse', pointerId:pid, clientX:r.left + v[0], clientY:r.top + v[1], target:pageEls.get(id).svg, preventDefault(){}}; };
`;
module.exports = [
  ['Wurzel über Bruch', `() => { ${helpers}
     const root = [...line(30, 95, 45, 140, 8), ...line(45, 140, 62, 5, 14), ...line(62, 5, 170, 5, 20)]; root.id = 1;
     const one = line(110, 22, 110, 62); one.id = 2;
     const bar = line(85, 76, 150, 76); bar.id = 3;
     const one2 = line(110, 90, 110, 130); one2.id = 4;
     const r = HW._parse([root, one, bar, one2]); return r.text + '  [' + r.items.map(i => i.kind).join(',') + ']'; }`],
  ['Rechner √(9/4)', `() => { const L = liveCalc('√(9/4) ='); return L && L.value; }`],
  ['= setzt Ergebnis', `async () => { ${helpers} await newDocument('A4', false, 1); const id = pages[0].id;
     setTool('formula'); pendingFormula = '√(9/4)'; pendingResult = '= 1,50';
     onPointerDown(fake(id, [150, 200]), id);
     return pages[0].annots.map(a => (a.math ? 'Formel:' : 'Text:') + a.text).join(' | '); }`],
  ['Radierer löscht eigene Elemente', `async () => { ${helpers} await newDocument('A4', false, 1); const id = pages[0].id, e = pageEls.get(id); e.svg.setPointerCapture = () => {};
     const vp = e.vp; pages[0].annots.push({t:'ink', p:[P(vp,[100,100]), P(vp,[200,100])], color:'#000000', w:2});
     pages[0].annots.push({t:'rect', p:[P(vp,[100,300]), P(vp,[200,350])], color:'#000000', w:2});
     pages[0].annots.push({t:'text', p:[P(vp,[100,500])], text:'Hallo', size:12, fam:'sans', color:'#000000'});
     drawAnnots(id); setTool('ink'); penCfg.mode = 'eraser';
     startErase(fake(id, [150, 100]), id); e.svg.onpointermove(fake(id, [150, 320])); e.svg.onpointermove(fake(id, [120, 497])); e.svg.onpointerup(fake(id, [120, 497]));
     return pages[0].annots.map(a => a.t + (a.mask ? '(Abdeckung)' : '')).join(','); }`],
  ['Abdeckung entfernt Originaltext beim Speichern', `async () => { ${helpers}
     const d = await PDFLib.PDFDocument.create(); const pg = d.addPage([595, 842]); const f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
     pg.drawText('Hallo Welt', {x: 100, y: 700, size: 20, font: f}); const bytes = await d.save();
     dirty = false; await openFiles([new File([bytes], 'radierer-test.pdf', {type:'application/pdf'})]);
     const id = pages[0].id, e = pageEls.get(id); e.svg.setPointerCapture = () => {}; setTool('ink'); penCfg.mode = 'eraser'; penCfg.eraseW = 24;
     const a = V(e.vp, [100, 707]), b = V(e.vp, [150, 707]);
     startErase(fake(id, a), id); e.svg.onpointermove(fake(id, b)); e.svg.onpointerup(fake(id, b));
     const out = await buildPdf(pages); const doc = await pdfjsLib.getDocument({data: out}).promise; const tc = await (await doc.getPage(1)).getTextContent();
     return 'Text danach: ' + JSON.stringify(tc.items.map(i => i.str).join('')) + ', Abdeckungen: ' + pages[0].annots.filter(x => x.mask).length; }`],
];
