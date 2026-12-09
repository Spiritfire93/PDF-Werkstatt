// ===== v3.22: Zeichenobjekte nach dem Speichern wieder bearbeitbar =====
"use strict";
/* Speichern: Jedes Zeichenobjekt (Stift, Markieren, Rechteck, Linie, Messen, Winkel) wird wie bisher sichtbar in die Seite
   gezeichnet, aber in eine Klammer „/PWDraw BMC … EMC“ gesetzt. Die Objektdaten liegen als JSON im Seitenwörterbuch
   (/PWObjects), im Info-Wörterbuch steht /PWObjects als Kennung (pdf.js liest sie ohne zweites Laden aus).
   Öffnen: Kennung gefunden → Klammern aus den Inhaltsströmen entfernen und die Objekte wieder als Anmerkungen anlegen.
   Stimmt die Zahl der Klammern einer Seite nicht mit den Daten überein (z. B. von einem anderen Programm umgebaut),
   bleibt diese Seite unverändert: nichts verschwindet, nichts erscheint doppelt.
   Radierer-Abdeckungen (mask) bleiben eingebrannt, weil darunter Originaltext entfernt wurde.
   v3.28: auch Text (mit Formeln, bearbeiteten Zeilen), Tabellen (mit Fortsetzungen), Bilder, Flächen, Zählmarken und
   Formularfelder. Daten jetzt als komprimierter Strom (VER 2; VER 1 = Text-String wird weiter gelesen). Bilder liegen
   zusätzlich einmal je Datei als eigener Strom (/PWImages im Seitenwörterbuch: Schlüssel → Strom mit PNG/JPEG-Bytes).
   Formularfelder der Werkstatt (/PWField) werden beim Öffnen aus dem Formular entfernt; Eingetragenes wird Vorgabe. */
const PWObj = (() => {
  const L = PDFLib, KEY = 'PWObjects', IMGKEY = 'PWImages', TAG = 'PWDraw', VER = 2;
  const TYPES = ['ink', 'hl', 'rect', 'line', 'measure', 'angle', 'area', 'count', 'field', 'text', 'table', 'img'];
  const keep = a => !!a && !a.mask && !a.tmp && TYPES.includes(a.t) && Array.isArray(a.p);
  const SEC = /\/PWDraw\s+BMC\b[\s\S]*?\bEMC\b/g;

  // ===== Speichern =====
  const begin = page => page.pushOperators(L.beginMarkedContent(TAG));
  const end = page => page.pushOperators(L.endMarkedContent());
  const utf8 = s => new TextEncoder().encode(s);
  function urlBytes(url){ const i = url.indexOf(','), b = atob(url.slice(i + 1)), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k); return u; }
  // Objektdaten der Seite ablegen (leere Liste = alte Daten entfernen, z. B. beim Ergänzen einer früher gespeicherten Datei)
  // ctx = {doc, imgs: Map(Bildschlüssel → Strom-Verweis)} – jedes Bild nur einmal je Datei
  // (heißt intern saveData, weil „store“ hier das globale Bilderlager meint)
  function saveData(page, list, ctx){
    const k = L.PDFName.of(KEY), ik = L.PDFName.of(IMGKEY);
    if (!list.length){ page.node.delete(k); page.node.delete(ik); return; }
    const doc = ctx.doc, im = {};
    for (const a of list) if (a.t === 'img' && a.img && typeof store[a.img] === 'string' && !im[a.img]){
      let ref = ctx.imgs.get(a.img);
      if (!ref){ const url = store[a.img]; ref = doc.context.register(doc.context.stream(urlBytes(url), {PWMime: L.PDFName.of(url.startsWith('data:image/png') ? 'png' : 'jpeg')})); ctx.imgs.set(a.img, ref); }
      im[a.img] = ref;
    }
    page.node.set(k, doc.context.register(doc.context.flateStream(utf8(JSON.stringify({v:VER, o:list})))));
    if (Object.keys(im).length){ const d = doc.context.obj({}); for (const n in im) d.set(L.PDFName.of(n), im[n]); page.node.set(ik, d); }
    else page.node.delete(ik);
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
    const vals = fieldValues(doc), done = new Set();
    const found = {}; let count = 0;
    doc.getPages().forEach((page, idx) => {
      const data = readData(doc, page, idx); if (!data) return;
      const objs = data.o.filter(keep); if (!objs.length || objs.length !== data.o.length) return;
      const imgs = readImages(doc, page);
      if (objs.some(a => a.t === 'img' && !imgs[a.img])){ console.warn('Bilddaten fehlen, Seite', idx + 1, 'bleibt unverändert'); return; }
      if (!strip(doc, page, objs.length)){ console.warn('Zeichenobjekte passen nicht zum Seiteninhalt, Seite', idx + 1, 'bleibt unverändert'); return; }
      page.node.delete(L.PDFName.of(KEY)); page.node.delete(L.PDFName.of(IMGKEY));
      for (const a of objs) fixUp(a, imgs, vals);
      found[idx] = objs; count += objs.length; objs.forEach(a => { if (a.t === 'field' && a.fid) done.add(a.fid); });
    });
    if (!count) return null;
    removeFields(doc, done);
    mark(doc, false);
    return {bytes: await doc.save({useObjectStreams:true}), pages: found, count};
  }
  // Daten der Seite: VER 1 = Text-String, VER 2 = komprimierter Strom
  function readData(doc, page, idx){
    let raw = page.node.get(L.PDFName.of(KEY)); if (!raw) return null;
    let txt = null;
    try {
      if (raw instanceof L.PDFRef) raw = doc.context.lookup(raw);
      if (raw && raw.decodeText) txt = raw.decodeText();
      else { const u = decode(raw); if (u) txt = new TextDecoder().decode(u); }
    } catch(e){ console.warn('Zeichenobjekte unlesbar, Seite', idx + 1, e); return null; }
    let data = null; try { data = JSON.parse(txt); } catch(e){ console.warn('Zeichenobjekte unlesbar, Seite', idx + 1, e); return null; }
    return data && (data.v === 1 || data.v === VER) && Array.isArray(data.o) ? data : null;
  }
  // Bilder der Seite → {alter Schlüssel: dataURL}
  function readImages(doc, page){
    const out = {}, d = page.node.lookupMaybe(L.PDFName.of(IMGKEY), L.PDFDict); if (!d) return out;
    for (const [n, ref] of d.entries()){
      try { const st = doc.context.lookup(ref); const u = decode(st); if (!u) continue;
        const mime = String(st.dict.get(L.PDFName.of('PWMime')) || '').includes('png') ? 'image/png' : 'image/jpeg';
        let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        out[n.decodeText ? n.decodeText() : n.asString().slice(1)] = `data:${mime};base64,` + btoa(s);
      } catch(e){ console.warn('Bild nicht lesbar', e); }
    }
    return out;
  }
  // Formularfelder der Werkstatt (/PWField): Eingetragenes lesen, danach nur die Felder wiederhergestellter Seiten
  // aus dem Formular nehmen (ihre Rahmen kommen aus den Daten; Seiten, die unverändert bleiben, behalten ihre Felder)
  const fidOf = f => { const id = f.acroField.dict.get(L.PDFName.of('PWField')); return id ? (id.decodeText ? id.decodeText() : String(id)) : null; };
  function fieldValues(doc){
    const vals = {};
    try { for (const f of doc.getForm().getFields()){ const id = fidOf(f); if (!id) continue;
      try { vals[id] = f instanceof L.PDFTextField ? f.getText() : f instanceof L.PDFCheckBox ? f.isChecked() : null; } catch(e){ vals[id] = null; } } }
    catch(e){ console.warn('Formularfelder nicht gelesen', e); }
    return vals;
  }
  function removeFields(doc, ids){
    if (!ids.size) return;
    try { const form = doc.getForm(); for (const f of form.getFields()){ const id = fidOf(f); if (id && ids.has(id)) form.removeField(f); } }
    catch(e){ console.warn('Formularfelder nicht entfernt', e); }
  }
  // Objekte nach dem Öffnen anpassen: Bilder neu ablegen, Feldwerte übernehmen, Bezug zu Originalzeilen lösen
  function fixUp(a, imgs, vals){
    if (a.t === 'img'){ const url = imgs[a.img]; if (url){ const key = nid('img'); store[key] = url; a.img = key; } else a.img = null; }
    if (a.t === 'text'){ delete a.lineKey; delete a.lineKeys; if (a.cover) a.orig = ''; }   // Originalzeile ist schon entfernt
    if (a.t === 'field' && a.fid && a.fid in vals){ const v = vals[a.fid]; if (v) a.val = v; else delete a.val; }
  }
  return {keep, begin, end, store: saveData, mark, restore};
})();
