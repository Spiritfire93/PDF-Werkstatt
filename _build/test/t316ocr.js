// ===== Test v3.16: OCR-Ebene deckungsgleich? Künstlicher Scan mit bekannter Textlage =====
module.exports = [
  ['OCR-Ausrichtung', `async () => {
     // 1) PDF mit Text an bekannten Stellen -> als Bild rendern -> Bild-PDF (wie ein Scan)
     const d = await PDFLib.PDFDocument.create(); const pg = d.addPage([595, 842]); const f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
     const rows = [[72, 760, 24, 'Spannungsfall Leitung'], [72, 700, 14, 'Querschnitt sechzehn Quadratmillimeter'], [300, 400, 18, 'Schutzleiter gruen gelb'], [72, 120, 11, 'Bemessungsstrom zweiunddreissig Ampere']];
     for (const [x, y, s, t] of rows) pg.drawText(t, {x, y, size: s, font: f});
     const src = await pdfjsLib.getDocument({data: await d.save()}).promise, sp = await src.getPage(1), vp = sp.getViewport({scale: 200/72});
     const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
     await sp.render({canvasContext: cx, viewport: vp}).promise;
     const png = await (await fetch(cv.toDataURL('image/png'))).arrayBuffer();
     const d2 = await PDFLib.PDFDocument.create(); const p2 = d2.addPage([595, 842]); const im = await d2.embedPng(png); p2.drawImage(im, {x: 0, y: 0, width: 595, height: 842});
     dirty = false; await openFiles([new File([await d2.save()], 'scan-test.pdf', {type: 'application/pdf'})]);
     // 2) OCR wie über den Dialog
     $('#oWhich').value = 'cur'; $('#oLang').value = 'deu'; $('#oSkip').checked = false; await $('#oGo').onclick();
     const id = pages[0].id; delete linesCache[id]; const lines = await textLines(id);
     // 3) Vergleich: Grundlinie/Anfang/Größe erkannter Zeilen gegen die echten Werte
     return lines.map(L => { const r = rows.find(r => Math.abs(r[1] - L.y0) < 30 && Math.abs(r[0] - L.x0) < 60);
       return L.str.slice(0, 22) + ' | x0 ' + L.x0.toFixed(1) + (r ? ' (soll ' + r[0] + ')' : '') + ' | y0 ' + L.y0.toFixed(1) + (r ? ' (soll ' + r[1] + ')' : '') + ' | size ' + (L.size || 0).toFixed(1) + (r ? ' (soll ' + r[2] + ')' : '') + ' | x1 ' + (L.x1 || 0).toFixed(1); }); }`],
];
