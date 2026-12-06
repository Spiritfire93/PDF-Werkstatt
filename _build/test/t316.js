// ===== Tests v3.16: OCR deckungsgleich (inkl. gespeicherter Textebene), Kamera-Scan-Übergabe =====
const ocr = require('./t316ocr.js')[0][1];
const prep = ocr.slice(0, ocr.indexOf('const id = pages[0].id'));
module.exports = [
  ['OCR-Zeilen und gespeicherte Ebene', `${prep}
     const id = pages[0].id; delete linesCache[id]; const lines = await textLines(id);
     const app = lines.map(L => L.str + ' | x0 ' + L.x0.toFixed(1) + ' y0 ' + L.y0.toFixed(1) + ' size ' + L.size.toFixed(1) + ' x1 ' + L.x1.toFixed(1));
     const out = await buildPdf(pages); const doc = await pdfjsLib.getDocument({data: out}).promise; const tc = await (await doc.getPage(1)).getTextContent();
     const pdf = tc.items.filter(i => i.str.trim()).slice(0, 4).map(i => i.str + ' @' + i.transform[4].toFixed(1) + ',' + i.transform[5].toFixed(1) + ' w' + i.width.toFixed(1));
     return {app, pdf}; }`],
  ['Kamera-Scan: Fenster und Übergabe', `async () => {
     await newDocument('A4', false, 2); const n0 = pages.length; curId = pages[0].id;
     CamScan.open(); const w = window.open('', 'pw-foto-zu-pdf');
     for (let k = 0; k < 60 && !(w.FZP && w.document.querySelector('#bHand')); k++) await new Promise(r => setTimeout(r, 250));
     const hand = !!w.document.querySelector('#bHand');
     // künstliches „Foto“: weißes Blatt mit Text auf grauem Grund
     const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 1600; const c = cv.getContext('2d'); c.fillStyle = '#777'; c.fillRect(0, 0, 1200, 1600);
     c.fillStyle = '#fff'; c.fillRect(150, 150, 900, 1270); c.fillStyle = '#000'; c.font = '48px Arial'; c.fillText('Kamera Testseite', 250, 400);
     const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const file = new w.File([blob], 'foto.png', {type: 'image/png'});
     const dt = new w.DataTransfer(); dt.items.add(file); const inp = w.document.querySelector('#file'); inp.files = dt.files; inp.dispatchEvent(new w.Event('change'));
     for (let k = 0; k < 80 && !w.FZP.pages.length; k++) await new Promise(r => setTimeout(r, 250));
     await new Promise(r => setTimeout(r, 1500));
     w.document.querySelector('#outMode').value = 'foto'; w.document.querySelector('#bHand').click();
     for (let k = 0; k < 120 && pages.length === n0; k++) await new Promise(r => setTimeout(r, 250));
     await new Promise(r => setTimeout(r, 500)); w.close();
     return {knopfDa: hand, seitenVorher: n0, seitenNachher: pages.length, eingefuegtNachSeite1: pages[1] && pages[1].src !== pages[0].src, status: $('#msg').textContent}; }`],
];
