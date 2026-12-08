// ===== v3.22: Zeichenobjekte nach dem Speichern wieder bearbeitbar =====
"use strict";
/* Speichern: Jedes Zeichenobjekt (Stift, Markieren, Rechteck, Linie, Messen, Winkel) wird wie bisher sichtbar in die Seite
   gezeichnet, aber in eine Klammer „/PWDraw BMC … EMC“ gesetzt. Die Objektdaten liegen als JSON im Seitenwörterbuch
   (/PWObjects), im Info-Wörterbuch steht /PWObjects als Kennung (pdf.js liest sie ohne zweites Laden aus).
   Öffnen: Kennung gefunden → Klammern aus den Inhaltsströmen entfernen und die Objekte wieder als Anmerkungen anlegen.
   Stimmt die Zahl der Klammern einer Seite nicht mit den Daten überein (z. B. von einem anderen Programm umgebaut),
   bleibt diese Seite unverändert: nichts verschwindet, nichts erscheint doppelt.
   Radierer-Abdeckungen (mask) bleiben eingebrannt, weil darunter Originaltext entfernt wurde. */
const PWObj = (() => {
  const L = PDFLib, KEY = 'PWObjects', TAG = 'PWDraw', VER = 1;
  const TYPES = ['ink', 'hl', 'rect', 'line', 'measure', 'angle'];
  const keep = a => !!a && !a.mask && TYPES.includes(a.t) && Array.isArray(a.p);
  const SEC = /\/PWDraw\s+BMC\b[\s\S]*?\bEMC\b/g;

  // ===== Speichern =====
  const begin = page => page.pushOperators(L.beginMarkedContent(TAG));
  const end = page => page.pushOperators(L.endMarkedContent());
  // Objektdaten der Seite ablegen (leere Liste = alte Daten entfernen, z. B. beim Ergänzen einer früher gespeicherten Datei)
  function store(page, list){
    const k = L.PDFName.of(KEY);
    if (list.length) page.node.set(k, L.PDFHexString.fromText(JSON.stringify({v:VER, o:list})));
    else page.node.delete(k);
  }
  function mark(doc, any){
    try { const info = doc.getInfoDict(), k = L.PDFName.of(KEY); if (any) info.set(k, L.PDFString.of(String(VER))); else info.delete(k); }
    catch(e){ console.warn('Kennung für Zeichenobjekte nicht gesetzt', e); }
  }

  // ===== Öffnen =====
  function latin1(u8){ let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return s; }
  function bytesOf(s){ const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function decode(st){
    if (st instanceof L.PDFRawStream) return L.decodePDFRawStream(st).decode();
    if (st && st.getUnencodedContents) return st.getUnencodedContents();
    return null;
  }
  // Klammern aus den Inhaltsströmen der Seite entfernen; nur wenn genau „expected“ Stück gefunden werden
  function strip(doc, page, expected){
    const n = page.node, c = n.get(L.PDFName.of('Contents')); if (!c) return false;
    const entries = c instanceof L.PDFArray ? c.asArray() : [c];
    const texts = [], hits = [];
    let total = 0;
    for (const e of entries){
      const st = e instanceof L.PDFRef ? doc.context.lookup(e) : e;
      let u; try { u = decode(st); } catch(err){ console.warn('Inhaltsstrom nicht lesbar', err); return false; }
      if (!u) return false;
      const s = latin1(u); texts.push(s);
      const m = s.indexOf(TAG) < 0 ? 0 : (s.match(SEC) || []).length; hits.push(m); total += m;
    }
    if (total !== expected) return false;
    // geänderte Ströme neu anlegen (nicht überschreiben: ein Strom könnte von mehreren Seiten benutzt werden)
    const refs = entries.map((e, i) => {
      if (!hits[i]) return e instanceof L.PDFRef ? e : doc.context.register(e);
      return doc.context.register(doc.context.flateStream(bytesOf(texts[i].replace(SEC, ''))));
    });
    n.set(L.PDFName.of('Contents'), doc.context.obj(refs));
    return true;
  }
  // src = Eintrag aus sources. Liefert null (nichts zu tun) oder {bytes: bereinigte PDF, pages: {Seitenindex: [Objekte]}, count}
  async function restore(src){
    let meta = null; try { meta = await src.pdf.getMetadata(); } catch(e){ return null; }
    const cu = meta && meta.info && meta.info.Custom;
    if (!cu || cu[KEY] == null) return null;
    const doc = await PDFCrypt.load(L, src.bytes, src.password);
    const found = {}; let count = 0;
    doc.getPages().forEach((page, idx) => {
      const raw = page.node.get(L.PDFName.of(KEY)); if (!raw || !raw.decodeText) return;
      let data = null; try { data = JSON.parse(raw.decodeText()); } catch(e){ console.warn('Zeichenobjekte unlesbar, Seite', idx + 1, e); return; }
      if (!data || data.v !== VER || !Array.isArray(data.o)) return;
      const objs = data.o.filter(keep); if (!objs.length || objs.length !== data.o.length) return;
      if (!strip(doc, page, objs.length)){ console.warn('Zeichenobjekte passen nicht zum Seiteninhalt, Seite', idx + 1, 'bleibt unverändert'); return; }
      page.node.delete(L.PDFName.of(KEY));
      found[idx] = objs; count += objs.length;
    });
    if (!count) return null;
    mark(doc, false);
    return {bytes: await doc.save({useObjectStreams:true}), pages: found, count};
  }
  return {keep, begin, end, store, mark, restore};
})();
