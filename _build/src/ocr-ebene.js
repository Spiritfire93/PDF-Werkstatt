// ===== v3.16: OCR-Ebene deckungsgleich zum Scan =====
/* Bisher kam die Lage des erkannten Textes aus der unsichtbaren PDF von Tesseract. Deren Schrift-Maße passen nicht
   zum Scan (gemessen: Grundlinie ~1 pt zu tief, Größe 1–2 pt zu klein, Wortbreiten ~8 % zu kurz – Zeilen zerfielen
   dadurch in einzelne Wörter). Jetzt werden die Wort-Rahmen und Grundlinien aus der Erkennung selbst genommen
   (Bildpixel → Seitenkoordinaten über denselben Maßstab wie beim Rendern) und daraus
   - die Textzeilen für „Text bearbeiten“, Suche und Übersetzen gebildet und
   - beim Speichern eine eigene unsichtbare Textebene geschrieben (Wort für Wort auf Rahmenbreite gestaucht/gedehnt). */

// Wörter aus der Tesseract-Ausgabe (blocks) in Seitenkoordinaten (PDF-Punkte) der Originalseite
function ocrWordsFromBlocks(blocks, vo, scale){
  const out = [], toPdf = (x, y) => P(vo, [x / scale, y / scale]);
  for (const b of blocks || []) for (const pa of b.paragraphs || []) for (const l of pa.lines || []){
    const bl = l.baseline || {}, ok = bl.has_baseline && bl.x1 !== bl.x0;
    const baseAt = x => ok ? bl.y0 + (bl.y1 - bl.y0) * (x - bl.x0) / (bl.x1 - bl.x0) : l.bbox.y1 - (l.rowAttributes ? l.rowAttributes.descenders : 0);
    // Schriftgröße: Abstand Grundlinie–Oberkante / Ober­längen-Höhe (0,73 der Schriftgröße); Zeilen ohne Großbuchstaben/
    // Oberlängen über die Zeilenhöhe von Tesseract (x-Höhe + Ober- + Unterlänge ≈ 0,925 der Schriftgröße)
    const txt = (l.text || '').trim(), mid = (l.bbox.x0 + l.bbox.x1) / 2;
    const tall = /[A-ZÄÖÜ0-9bdfhklßtj()\[\]{}|\/]/.test(txt);
    let sizePx = tall ? (baseAt(mid) - l.bbox.y0) / 0.73 : (l.rowAttributes ? l.rowAttributes.row_height / 0.925 : (l.bbox.y1 - l.bbox.y0) / 0.95);
    if (!(sizePx > 2)) sizePx = (l.bbox.y1 - l.bbox.y0) / 0.95;
    const size = sizePx / scale;
    for (const w of l.words || []){ const t = (w.text || '').trim(); if (!t) continue;
      const a = toPdf(w.bbox.x0, baseAt(w.bbox.x0)), c = toPdf(w.bbox.x1, baseAt(w.bbox.x1));
      out.push({t, x0: a[0], y0: a[1], x1: c[0], y1: c[1], s: Math.round(size * 10) / 10}); }
  }
  return out;
}
// Textstücke für textLines (gleiches Format wie aus pdf.js)
function ocrSegs(words){
  return words.map(w => { const dir = Math.atan2(w.y1 - w.y0, w.x1 - w.x0), cos = Math.cos(dir), sin = Math.sin(dir);
    return {str: w.t, x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, size: w.s, dir, fontName: 'ocr', style: {fontFamily: 'sans-serif'},
      along: w.x0 * cos + w.y0 * sin, across: -w.x0 * sin + w.y0 * cos}; });
}
// Beim Speichern: unsichtbare Textebene schreiben (Textdarstellung 3 = unsichtbar, Breite per Tz auf den Wort-Rahmen).
// Wörter, deren Mitte in einem der Rechtecke liegt (bearbeitete Zeilen, Radierer-Abdeckungen), entfallen.
async function drawOcrLayer(out, page, words, rects, fontCache){
  const L = PDFLib;
  const f = fontCache.ocr || (fontCache.ocr = await out.embedFont(L.StandardFonts.Helvetica));
  const key = page.node.newFontDictionary('PWOcr', f.ref);
  const ops = [L.pushGraphicsState(), L.beginText(), L.setTextRenderingMode(L.TextRenderingMode.Invisible)];
  for (const w of words){
    const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
    if (rects.some(r => cx >= r.x0 && cx <= r.x1 && cy >= r.y0 && cy <= r.y1)) continue;
    let t = ''; for (const ch of w.t){ try { f.encodeText(ch); t += ch; } catch(e){ t += '?'; } }
    const len = Math.hypot(w.x1 - w.x0, w.y1 - w.y0), nat = f.widthOfTextAtSize(t, w.s); if (!(len > 0) || !(nat > 0)) continue;
    const dir = Math.atan2(w.y1 - w.y0, w.x1 - w.x0), c = Math.cos(dir), s = Math.sin(dir);
    ops.push(L.setFontAndSize(key, w.s), L.setCharacterSqueeze(Math.max(1, Math.min(1000, 100 * len / nat))),
      L.setTextMatrix(c, s, -s, c, w.x0, w.y0), L.showText(f.encodeText(t)));
  }
  ops.push(L.endText(), L.popGraphicsState());
  page.pushOperators(...ops);
}
