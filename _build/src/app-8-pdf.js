// ===== App: PDF erzeugen, Originaltext entfernen, Speichern, ZIP =====
/* ---------- PDF erzeugen ---------- */
// Speichert die Seitenliste als PDF.
// Unveränderte Seitenfolge EINER Datei (nur Anmerkungen/Drehung/OCR) -> Originaldatei wird ergänzt: Lesezeichen,
// Links, Formulare und Metadaten bleiben erhalten. Sonst werden die Seiten in eine neue PDF kopiert.
/* Breiten der 14 Standardschriften (für PDFs ohne /Widths) */
const STDW = (() => {
  const W1252 = {128:'€',130:'‚',131:'ƒ',132:'„',133:'…',134:'†',135:'‡',136:'ˆ',137:'‰',138:'Š',139:'‹',140:'Œ',142:'Ž',145:'‘',146:'’',147:'“',148:'”',149:'•',150:'–',151:'—',152:'˜',153:'™',154:'š',155:'›',156:'œ',158:'ž',159:'Ÿ'};
  const cache = {};
  function emb(base){
    const n = base.toLowerCase(); let fam = null;
    if (/helvetica|arial|sans/.test(n)) fam = 'Helvetica'; else if (/times|roman|serif/.test(n)) fam = 'Times'; else if (/courier|mono/.test(n)) fam = 'Courier';
    if (!fam) return null;
    const b = /bold|black|heavy|semibold/.test(n), it = /italic|oblique/.test(n);
    const key = fam === 'Times' ? 'TimesRoman' + (b ? 'Bold' : '') + (it ? 'Italic' : '') : fam + (b ? 'Bold' : '') + (it ? 'Oblique' : '');
    return cache[key] || (cache[key] = PDFLib.StandardFontEmbedder.for(PDFLib.StandardFonts[key]));
  }
  return (base, code) => {
    const e = emb(base); if (!e) return null;
    const ch = code >= 128 && code <= 159 ? W1252[code] : String.fromCharCode(code);
    if (!ch) return null;
    try { return e.widthOfTextAtSize(ch, 1000); } catch(err){ return null; }
  };
})();

/* ---------- Originaltext wirklich entfernen ----------
   Liest den Inhaltsstrom einer Seite, verfolgt Grafik- und Textzustand und entfernt alle Zeichen,
   deren Mitte in einem der Rechtecke (PDF-Koordinaten) liegt. Der Platz der entfernten Zeichen
   bleibt über TJ-Abstände erhalten, damit nachfolgender Text nicht verrutscht. */
const TR = (() => {
  const { PDFName, PDFArray, PDFDict, PDFNumber, PDFRef, PDFRawStream, decodePDFRawStream } = PDFLib;
  const WS = new Set([0, 9, 10, 12, 13, 32]), DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
  const isWS = c => WS.has(c), isDelim = c => DELIM.has(c);

  function tokenize(b){
    const toks = []; let i = 0; const n = b.length;
    while (i < n){
      const c = b[i];
      if (isWS(c)){ i++; continue; }
      if (c === 37){ while (i < n && b[i] !== 10 && b[i] !== 13) i++; continue; }            // % Kommentar
      const st = i;
      if (c === 40){                                                                          // (literal)
        const out = []; let depth = 1; i++;
        while (i < n && depth > 0){
          let ch = b[i];
          if (ch === 92){ i++; ch = b[i];
            if (ch === 110) out.push(10); else if (ch === 114) out.push(13); else if (ch === 116) out.push(9);
            else if (ch === 98) out.push(8); else if (ch === 102) out.push(12);
            else if (ch >= 48 && ch <= 55){ let v = ch - 48, k = 1; while (k < 3 && b[i+1] >= 48 && b[i+1] <= 55){ i++; v = v*8 + b[i] - 48; k++; } out.push(v & 255); }
            else if (ch === 13){ if (b[i+1] === 10) i++; }
            else if (ch === 10){}
            else out.push(ch);
            i++; continue; }
          if (ch === 40) depth++; else if (ch === 41){ depth--; if (!depth){ i++; break; } }
          out.push(ch); i++;
        }
        toks.push({t:'str', v:Uint8Array.from(out), s:st, e:i}); continue;
      }
      if (c === 60 && b[i+1] === 60){ toks.push({t:'d<', s:i, e:i+2}); i += 2; continue; }
      if (c === 62 && b[i+1] === 62){ toks.push({t:'d>', s:i, e:i+2}); i += 2; continue; }
      if (c === 60){                                                                          // <hex>
        i++; let hex = ''; while (i < n && b[i] !== 62){ if (!isWS(b[i])) hex += String.fromCharCode(b[i]); i++; } i++;
        if (hex.length % 2) hex += '0'; const out = new Uint8Array(hex.length/2); for (let k=0; k<out.length; k++) out[k] = parseInt(hex.substr(k*2, 2), 16) || 0;
        toks.push({t:'str', v:out, s:st, e:i}); continue;
      }
      if (c === 91){ toks.push({t:'[', s:i, e:i+1}); i++; continue; }
      if (c === 93){ toks.push({t:']', s:i, e:i+1}); i++; continue; }
      if (c === 123 || c === 125){ i++; continue; }
      if (c === 47){ i++; while (i < n && !isWS(b[i]) && !isDelim(b[i])) i++; toks.push({t:'name', v:String.fromCharCode(...b.subarray(st+1, i)), s:st, e:i}); continue; }
      while (i < n && !isWS(b[i]) && !isDelim(b[i])) i++;
      if (i === st){ i++; continue; }
      const w = String.fromCharCode(...b.subarray(st, i));
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) toks.push({t:'num', v:parseFloat(w), s:st, e:i});
      else {
        toks.push({t:'op', v:w, s:st, e:i});
        if (w === 'ID'){                                                                      // Inline-Bild: Binärdaten bis EI überspringen
          i++; while (i < n && !(b[i] === 69 && b[i+1] === 73 && isWS(b[i-1]) && (i+2 >= n || isWS(b[i+2]) || isDelim(b[i+2])))) i++;
          toks.push({t:'op', v:'EI', s:i, e:i+2}); i += 2;
        }
      }
    }
    return toks;
  }
  // Operatoren mit ihren Operanden gruppieren
  function ops(toks){
    const res = []; let stack = [], arr = null, dictDepth = 0;
    for (const t of toks){
      if (t.t === 'd<'){ dictDepth++; stack.push(t); continue; }
      if (t.t === 'd>'){ dictDepth--; stack.push(t); continue; }
      if (dictDepth > 0){ stack.push(t); continue; }
      if (t.t === '['){ arr = {t:'arr', v:[], s:t.s}; continue; }
      if (t.t === ']'){ if (arr){ arr.e = t.e; stack.push(arr); arr = null; } continue; }
      if (arr){ arr.v.push(t); continue; }
      if (t.t === 'op'){ res.push({op:t.v, args:stack, s: stack.length ? stack[0].s : t.s, e:t.e}); stack = []; continue; }
      stack.push(t);
    }
    return res;
  }
  const mul = (A, B) => [A[0]*B[0] + A[1]*B[2], A[0]*B[1] + A[1]*B[3], A[2]*B[0] + A[3]*B[2], A[2]*B[1] + A[3]*B[3], A[4]*B[0] + A[5]*B[2] + B[4], A[4]*B[1] + A[5]*B[3] + B[5]];
  const apply = (M, x, y) => [x*M[0] + y*M[2] + M[4], x*M[1] + y*M[3] + M[5]];
  const num = o => (o && typeof o.asNumber === 'function') ? o.asNumber() : 0;

  // Schriftinfos: Breiten pro Zeichencode, Bytes pro Code
  function fontInfo(doc, fontDict, stdWidth){
    const lk = (d, k) => d && d.lookup(PDFName.of(k));
    const sub = lk(fontDict, 'Subtype'), subtype = sub ? sub.asString().slice(1) : '';
    const base = lk(fontDict, 'BaseFont'), baseName = base ? base.asString().slice(1).replace(/^[A-Z]{6}\+/, '') : '';
    if (subtype === 'Type0'){
      const desc = lk(fontDict, 'DescendantFonts'); const df = desc && desc.lookup(0);
      const dw = num(lk(df, 'DW')) || 1000; const W = lk(df, 'W'); const map = new Map();
      if (W instanceof PDFArray){
        const a = W.asArray().map(x => doc.context.lookup(x)); let k = 0;
        while (k < a.length){
          const c1 = num(a[k]); const nx = a[k+1];
          if (nx instanceof PDFArray){ nx.asArray().forEach((w, j) => map.set(c1 + j, num(doc.context.lookup(w)))); k += 2; }
          else { const c2 = num(nx), w = num(a[k+2]); for (let c = c1; c <= c2 && c - c1 < 70000; c++) map.set(c, w); k += 3; }
        }
      }
      return {bytes: 2, width: c => map.has(c) ? map.get(c) : dw, base: baseName};
    }
    const fc = num(lk(fontDict, 'FirstChar')), Wd = lk(fontDict, 'Widths');
    const widths = Wd instanceof PDFArray ? Wd.asArray().map(x => num(doc.context.lookup(x))) : null;
    const fd = lk(fontDict, 'FontDescriptor'), missing = num(lk(fd, 'MissingWidth'));
    let scale = 1;
    if (subtype === 'Type3'){ const fm = lk(fontDict, 'FontMatrix'); if (fm instanceof PDFArray) scale = num(doc.context.lookup(fm.get(0))) * 1000; }
    return {bytes: 1, base: baseName, width: c => {
      if (widths && c >= fc && c - fc < widths.length) return widths[c - fc] * scale;
      if (!widths){ const w = stdWidth(baseName, c); if (w != null) return w; }
      return missing || 500;
    }};
  }

  function esc(bytes){
    let s = '(';
    for (const c of bytes){ if (c === 40 || c === 41 || c === 92) s += '\\' + String.fromCharCode(c); else if (c < 32 || c > 126) s += '\\' + c.toString(8).padStart(3, '0'); else s += String.fromCharCode(c); }
    return s + ')';
  }
  const fmt = v => (Math.round(v*1000)/1000).toString();

  // Hauptfunktion: entfernt Zeichen in rects (Array von {x0,y0,x1,y1}); liefert Anzahl je Rechteck
  function removeText(doc, page, rects, stdWidth){
    const node = page.node; node.normalize();
    const contents = node.Contents(); if (!contents) return rects.map(() => 0);
    const streams = contents instanceof PDFArray ? contents.asArray().map(r => doc.context.lookup(r)) : [contents];
    const parts = streams.map(st => { try { if (st instanceof PDFRawStream) return decodePDFRawStream(st).decode(); if (st.getUnencodedContents) return st.getUnencodedContents(); } catch(e){ console.warn('Inhaltsstrom nicht lesbar', e); } return null; });
    if (parts.some(p => !p)) return rects.map(() => 0);
    const total = parts.reduce((s, p) => s + p.length + 1, 0), bytes = new Uint8Array(total); let off = 0;
    for (const p of parts){ bytes.set(p, off); off += p.length; bytes[off++] = 10; }
    const res = node.Resources(), fontsDict = res && res.lookup(PDFName.of('Font'));
    const fcache = {};
    const getFont = name => { if (fcache[name] !== undefined) return fcache[name]; const fd = fontsDict && fontsDict.lookup(PDFName.of(name)); return fcache[name] = fd instanceof PDFDict ? fontInfo(doc, fd, stdWidth) : null; };
    const hits = rects.map(() => 0);
    const inRect = (x, y) => { for (let k=0; k<rects.length; k++){ const r = rects[k]; if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return k; } return -1; };

    let gs = {ctm:[1,0,0,1,0,0], Tc:0, Tw:0, Th:1, TL:0, Tf:null, Tfs:0, Ts:0}; const stack = [];
    let Tm = [1,0,0,1,0,0], Tlm = [1,0,0,1,0,0];
    const edits = [];   // {s, e, text}
    const list = ops(tokenize(bytes));
    function showGlyphs(strBytes, out){
      // out: Array mit Teilen für ein neues TJ; gibt true zurück, wenn etwas entfernt wurde
      const f = gs.Tf ? getFont(gs.Tf) : null; if (!f || !gs.Tfs){ out.push({k:'s', b:Array.from(strBytes)}); return false; }
      let removed = false;
      for (let p = 0; p < strBytes.length; p += f.bytes){
        const code = f.bytes === 2 ? (strBytes[p] << 8) | (strBytes[p+1] || 0) : strBytes[p];
        const w0 = f.width(code) / 1000;
        const tx = (w0*gs.Tfs + gs.Tc + (f.bytes === 1 && code === 32 ? gs.Tw : 0)) * gs.Th;
        const trm = mul(mul([gs.Tfs*gs.Th, 0, 0, gs.Tfs, 0, gs.Ts], Tm), gs.ctm);
        const [cx, cy] = apply(trm, w0/2, 0.3);
        const k = inRect(cx, cy);
        if (k >= 0){ if (!(code === 32 && f.bytes === 1)) hits[k]++; removed = true; out.push({k:'n', v: -(tx / gs.Th / gs.Tfs) * 1000}); }
        else out.push({k:'s', b: f.bytes === 2 ? [strBytes[p], strBytes[p+1]] : [strBytes[p]]});
        Tm = mul([1, 0, 0, 1, tx, 0], Tm);
      }
      return removed;
    }
    function tjText(parts){
      // zusammenhängende Teile zusammenfassen
      const merged = [];
      for (const q of parts){ const L = merged[merged.length-1];
        if (L && L.k === q.k){ if (q.k === 's') L.b = L.b.concat(q.b); else L.v += q.v; } else merged.push({...q, b: q.b ? q.b.slice() : undefined}); }
      return '[' + merged.filter(q => q.k === 's' || Math.abs(q.v) > 1e-4).map(q => q.k === 's' ? esc(q.b) : fmt(q.v)).join(' ') + '] TJ';
    }
    for (const o of list){
      const a = o.args, N = k => a[k] && a[k].t === 'num' ? a[k].v : 0;
      switch (o.op){
        case 'q': stack.push({...gs, ctm: gs.ctm.slice()}); break;
        case 'Q': if (stack.length) gs = stack.pop(); break;
        case 'cm': gs.ctm = mul([N(0),N(1),N(2),N(3),N(4),N(5)], gs.ctm); break;
        case 'BT': Tm = [1,0,0,1,0,0]; Tlm = [1,0,0,1,0,0]; break;
        case 'Tc': gs.Tc = N(0); break;
        case 'Tw': gs.Tw = N(0); break;
        case 'Tz': gs.Th = N(0)/100; break;
        case 'TL': gs.TL = N(0); break;
        case 'Ts': gs.Ts = N(0); break;
        case 'Tf': gs.Tf = a[0] && a[0].t === 'name' ? a[0].v : null; gs.Tfs = N(1); break;
        case 'Td': Tlm = mul([1,0,0,1,N(0),N(1)], Tlm); Tm = Tlm.slice(); break;
        case 'TD': gs.TL = -N(1); Tlm = mul([1,0,0,1,N(0),N(1)], Tlm); Tm = Tlm.slice(); break;
        case 'Tm': Tlm = [N(0),N(1),N(2),N(3),N(4),N(5)]; Tm = Tlm.slice(); break;
        case 'T*': Tlm = mul([1,0,0,1,0,-gs.TL], Tlm); Tm = Tlm.slice(); break;
        case 'Tj': case "'": case '"': {
          let prefix = '';
          if (o.op === '"'){ gs.Tw = N(0); gs.Tc = N(1); prefix = `${fmt(N(0))} Tw ${fmt(N(1))} Tc `; }
          if (o.op !== 'Tj'){ Tlm = mul([1,0,0,1,0,-gs.TL], Tlm); Tm = Tlm.slice(); prefix += 'T* '; }
          const sTok = a.find(x => x.t === 'str'); if (!sTok) break;
          const parts = []; if (showGlyphs(sTok.v, parts)) edits.push({s:o.s, e:o.e, text: prefix + tjText(parts)});
          break; }
        case 'TJ': {
          const arr = a.find(x => x.t === 'arr'); if (!arr) break;
          const parts = []; let removed = false;
          for (const el of arr.v){
            if (el.t === 'str'){ if (showGlyphs(el.v, parts)) removed = true; }
            else if (el.t === 'num'){ parts.push({k:'n', v:el.v}); Tm = mul([1,0,0,1, -el.v/1000*gs.Tfs*gs.Th, 0], Tm); }
          }
          if (removed) edits.push({s:o.s, e:o.e, text: tjText(parts)});
          break; }
      }
    }
    if (!edits.length) return hits;
    // neuen Inhaltsstrom zusammensetzen
    const enc = new TextEncoder(), chunks = []; let pos = 0;
    for (const ed of edits){ chunks.push(bytes.subarray(pos, ed.s), enc.encode(ed.text)); pos = ed.e; }
    chunks.push(bytes.subarray(pos));
    const len = chunks.reduce((s, c) => s + c.length, 0), outB = new Uint8Array(len); let o2 = 0; for (const c of chunks){ outB.set(c, o2); o2 += c.length; }
    const old = contents instanceof PDFArray ? contents.asArray().filter(x => x instanceof PDFRef) : [];
    const ref = doc.context.register(doc.context.flateStream(outB));
    node.set(PDFName.of('Contents'), doc.context.obj([ref]));
    hits.oldRefs = old;
    return hits;
  }
  return {removeText};
})();

const STDKEY = {'Helvetica':'Helvetica','Helvetica-Bold':'HelveticaBold','Helvetica-Oblique':'HelveticaOblique','Helvetica-BoldOblique':'HelveticaBoldOblique','Times-Roman':'TimesRoman','Times-Bold':'TimesRomanBold','Times-Italic':'TimesRomanItalic','Times-BoldItalic':'TimesRomanBoldItalic','Courier':'Courier','Courier-Bold':'CourierBold','Courier-Oblique':'CourierOblique','Courier-BoldOblique':'CourierBoldOblique'};
async function libOf(s){ return s.lib || (s.lib = await PDFCrypt.load(PDFLib, s.bytes, s.password)); }
async function buildPdf(list){
  let out = null, copied = null;
  const s0 = sources[list[0]?.src];
  const inPlace = list === pages && s0 && list.length === s0.pdf.numPages && list.every((pg, k) => pg.src === list[0].src && pg.idx === k);
  if (inPlace){
    try { out = await PDFCrypt.load(PDFLib, s0.bytes, s0.password); copied = out.getPages(); out.setModificationDate(new Date()); }
    catch(e){ console.warn('Ergänzen der Originaldatei nicht möglich, kopiere Seiten', e); out = null; }
  }
  if (!out){
    out = await PDFDocument.create();
    out.setProducer('PDF-Werkstatt (offline)'); out.setCreator('PDF-Werkstatt');
    // Seiten je Quelle gesammelt kopieren (gemeinsame Ressourcen nur einmal)
    const bySrc = new Map();
    list.forEach((pg, k) => { if (!bySrc.has(pg.src)) bySrc.set(pg.src, []); bySrc.get(pg.src).push(k); });
    copied = new Array(list.length);
    for (const [sid, ks] of bySrc){
      const lib = await libOf(sources[sid]);
      const cps = await out.copyPages(lib, ks.map(k => list[k].idx));
      ks.forEach((k, j) => copied[k] = cps[j]);
    }
    copied.forEach(page => out.addPage(page));
  }
  out.registerFontkit(fontkit);
  const fonts = {}, imgs = {};
  const font = async n => fonts[n] || (fonts[n] = await out.embedFont(StandardFonts[STDKEY[n]]));
  let uni = null; const uniFont = async () => uni || (uni = await out.embedFont(b64bytes('d-unifont'), {subset:true}));
  let warned = new Set(), pwAny = false; const oldContentRefs = new Set();
  const pwCtx = {doc: out, imgs: new Map()}, fieldItems = [];   // v3.28: Bilder je Datei einmal; Formularfelder am Ende
  // Text schreiben: Zeichen, die die Standardschrift nicht kennt (Ω, ≤, ≥, Δ, √, …), mit eingebetteter Unicode-Schrift (DejaVu Sans)
  async function drawRuns(page, text, v1, bx, by, size, f, color, R, rt){   // rt = {b, rot}: v3.14 gedrehter Text
    const runs = [];
    for (const ch of text){
      let useF = f, c = ch;
      try { f.encodeText(ch); } catch(e){ const u = await uniFont(); if (u.embedder.font.hasGlyphForCodePoint(ch.codePointAt(0))) useF = u; else { warned.add(ch); c = '?'; } }
      const last = runs[runs.length-1]; if (last && last.f === useF) last.t += c; else runs.push({f: useF, t: c});
    }
    let x = bx;
    for (const r of runs){ const q = P(v1, rt ? rotPt([x, by], rt.b, rt.rot) : [x, by]); page.drawText(r.t, {x:q[0], y:q[1], size, font:r.f, color, rotate:degrees(R + (rt ? rt.rot : 0))}); x += r.f.widthOfTextAtSize(r.t, size); }
    return x;
  }
  // v1.27: Stücke mit Farbe und Hoch-/Tiefstellung (kleinere Schrift, versetzte Grundlinie) – echte Formatierung in der PDF
  async function drawRich(page, segs, v1, bx, by, size, f, R){
    let x = bx;
    for (const sg of segs) x = await drawRuns(page, sg.t, v1, x, by + (sg.s ? SCR_DY[sg.s]*size : 0), sg.s ? size*SCR_K : size, f, hex2rgb(sg.c), R);
    return x;
  }
  for (let k=0; k<list.length; k++){
    const pg = list[k], page = copied[k];
    const R = rotOf(pg); page.setRotation(degrees(R));
    const v1 = vpOf(pg, 1);
    // Bearbeitete Zeilen: Originaltext wirklich aus dem Inhaltsstrom entfernen (nicht nur überdecken)
    const edited = pg.annots.filter(a => a.t === 'text' && a.cover && !a.math);
    // v3.13: Abdeckungen des Radierers – Originaltext darunter ebenfalls entfernen (kleine Quadrate entlang des Strichs)
    const maskRects = []; for (const a of pg.annots) if (a.mask){ const r = a.w * 0.38; let last = null;   // Quadrat liegt innerhalb des runden Strichs
      for (const q of a.p){ if (last && Math.hypot(q[0]-last[0], q[1]-last[1]) < r * 0.5) continue; last = q; maskRects.push({x0:q[0]-r, y0:q[1]-r, x1:q[0]+r, y1:q[1]+r}); }
      for (let i = 1; i < a.p.length; i++){ const A = a.p[i-1], B = a.p[i], L = Math.hypot(B[0]-A[0], B[1]-A[1]), n = Math.floor(L / Math.max(1, r * 0.8));
        for (let s = 1; s < n; s++){ const x = A[0] + (B[0]-A[0])*s/n, y = A[1] + (B[1]-A[1])*s/n; maskRects.push({x0:x-r, y0:y-r, x1:x+r, y1:y+r}); } } }
    const removed = new Map(); let ocrBytes = pg.ocr && store[pg.ocr] ? store[pg.ocr].pdf : null;
    const ocrWords = pg.ocr && store[pg.ocr] && store[pg.ocr].words;   // v3.16: eigene, deckungsgleiche OCR-Textebene
    let allRects = [];
    if (edited.length || maskRects.length){
      const rects = edited.map(a => { const c = a.cover.p; return {x0:Math.min(c[0][0],c[1][0]), y0:Math.min(c[0][1],c[1][1]), x1:Math.max(c[0][0],c[1][0]), y1:Math.max(c[0][1],c[1][1])}; }).concat(maskRects);
      allRects = rects;
      let hits = rects.map(() => 0);
      try { const h = TR.removeText(out, page, rects, STDW); hits = h.slice(); (h.oldRefs||[]).forEach(r => oldContentRefs.add(r)); }
      catch(e){ console.warn('Originaltext nicht entfernbar, wird überdeckt', e); }
      if (ocrBytes && !ocrWords){   // unsichtbare OCR-Textebene ebenfalls bereinigen
        try {
          const od = await PDFDocument.load(ocrBytes), op = od.getPages()[0], os = op.getSize();
          const vo = sources[pg.src].pp[pg.idx].getViewport({scale:1, rotation: pg.ocrR});
          const kx = vo.width / os.width, ky = vo.height / os.height, f = (x, y) => P(vo, [x*kx, vo.height - y*ky]);
          const o0 = f(0,0), ox = f(1,0), oy = f(0,1), M = [ox[0]-o0[0], ox[1]-o0[1], oy[0]-o0[0], oy[1]-o0[1], o0[0], o0[1]];
          const det = M[0]*M[3] - M[1]*M[2], inv = (x, y) => { x -= M[4]; y -= M[5]; return [(x*M[3] - y*M[2])/det, (y*M[0] - x*M[1])/det]; };
          const orects = rects.map(r => { const q = [inv(r.x0,r.y0), inv(r.x1,r.y0), inv(r.x0,r.y1), inv(r.x1,r.y1)];
            return {x0:Math.min(...q.map(v=>v[0])), y0:Math.min(...q.map(v=>v[1])), x1:Math.max(...q.map(v=>v[0])), y1:Math.max(...q.map(v=>v[1]))}; });
          const h2 = TR.removeText(od, op, orects, STDW);
          if (h2.some(n => n > 0)) ocrBytes = await od.save();   // Bildinhalt bleibt sichtbar -> Abdeckung trotzdem nötig
        } catch(e){ console.warn('OCR-Ebene nicht bereinigt', e); }
      }
      // Überdecken nur noch, wenn nicht (fast) alle Zeichen der alten Zeile im Seiteninhalt gefunden wurden
      edited.forEach((a, k) => { const need = (a.orig || '').replace(/\s+/g, '').length; removed.set(a, need > 0 && hits[k] >= Math.ceil(need * 0.8)); });
    }
    if (pg.ocr || pg.annots.length){
      // Inhalt der Originalseite in q/Q einschließen: manche PDFs hinterlassen eine veränderte Grafik-Matrix,
      // dann landeten Anmerkungen verschoben oder verzerrt
      page.node.normalize();
      const st = out.context.register(page.createContentStream(PDFLib.pushGraphicsState())), en = out.context.register(page.createContentStream(PDFLib.popGraphicsState()));
      page.node.wrapContentStreams(st, en);
    }
    if (ocrWords) await drawOcrLayer(out, page, ocrWords, allRects, fonts);   // v3.16
    else if (pg.ocr && store[pg.ocr]){
      const pdfPage = sources[pg.src].pp[pg.idx];
      const vo = pdfPage.getViewport({scale:1, rotation: pg.ocrR});
      const [ep] = await out.embedPdf(ocrBytes);
      await ep.embed();   // v1.26: sofort einbetten – sonst scheiterte das Speichern nach OCR + „Text bearbeiten“ (alte Inhaltsströme werden unten gelöscht)
      const bl = P(vo, [0, vo.height]);
      page.drawPage(ep, {x: bl[0], y: bl[1], width: vo.width, height: vo.height, rotate: degrees(pg.ocrR)});
    }
    const pwList = pg.annots.filter(PWObj.keep);   // v3.22: Zeichenobjekte mit Daten einbetten (siehe zeichen-objekte.js)
    PWObj.store(page, pwList, pwCtx); if (pwList.length) pwAny = true;
    for (const a of pg.annots){
      const pwk = PWObj.keep(a); if (pwk) PWObj.begin(page);
      try {
      if (a.t === 'rect' || a.t === 'hl'){
        const x = Math.min(a.p[0][0], a.p[1][0]), y = Math.min(a.p[0][1], a.p[1][1]), w = Math.abs(a.p[0][0]-a.p[1][0]), h = Math.abs(a.p[0][1]-a.p[1][1]);
        if (a.t === 'rect') page.drawRectangle({x, y, width:w, height:h, borderColor:hex2rgb(a.color), borderWidth:a.w});
        else if (a.t === 'hl') page.drawRectangle({x, y, width:w, height:h, color:hex2rgb(a.color), opacity:0.35, blendMode:BlendMode.Multiply});
      } else if (a.t === 'line'){
        page.drawLine({start:{x:a.p[0][0], y:a.p[0][1]}, end:{x:a.p[1][0], y:a.p[1][1]}, thickness:a.w, color:hex2rgb(a.color), lineCap:LineCapStyle.Round});
      } else if (a.t === 'ink'){
        const pts = a.p.slice(); if (pts.length === 1) pts.push([pts[0][0]+0.1, pts[0][1]]);   // v2.0: Kopie – Speichern veränderte sonst den Strich im Dokument
        const path = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + (-q[1]).toFixed(2)).join(' ') + (a.closed ? ' Z' : '');
        const o = {x:0, y:0, borderColor:hex2rgb(a.color), borderWidth:a.w, borderLineCap:LineCapStyle.Round};
        if (a.op){ o.borderOpacity = a.op; o.blendMode = BlendMode.Multiply; }
        page.drawSvgPath(path, o);
      } else if (a.t === 'text' && a.math){
        const f = await font(stdFontName(a)), u = await uniFont(), col = hex2rgb(a.color);
        const meas = (t, size) => { let w = 0; for (let ch of t){ let ff = f; try { f.encodeText(ch); } catch(e){ ff = u.embedder.font.hasGlyphForCodePoint(ch.codePointAt(0)) ? u : f; if (ff === f) ch = '?'; } try { w += ff.widthOfTextAtSize(ch, size); } catch(e){ w += size*0.5; } } return w; };
        const b = V(v1, a.p[0]), F = layFormula(a.text, a.size, meas);
        for (const o of F.ops){
          if (o.k === 't'){ if (o.s.trim()) await drawRuns(page, o.s, v1, b[0] + o.x, b[1] + o.y, o.size, f, col, R); }
          else { const q1 = P(v1, [b[0] + o.x1, b[1] + o.y1]), q2 = P(v1, [b[0] + o.x2, b[1] + o.y2]); page.drawLine({start:{x:q1[0], y:q1[1]}, end:{x:q2[0], y:q2[1]}, thickness:o.th, color:col, lineCap:LineCapStyle.Round}); }
        }
      } else if (a.t === 'text'){
        if (a.cover && !removed.get(a)){ const c = a.cover.p; page.drawRectangle({x:Math.min(c[0][0],c[1][0]), y:Math.min(c[0][1],c[1][1]), width:Math.abs(c[0][0]-c[1][0]), height:Math.abs(c[0][1]-c[1][1]), color:hex2rgb(a.cover.color)}); }
        // v3.14: gemeinsames Textlayout (weicher Umbruch, Listen, Teilformatierung, Drehung); v3.0: Unicode-Schrift für Übersetzungen
        await pdfText(page, a, v1, R, font, uniFont, drawRuns);
      } else if (a.t === 'table'){
        const T = tableGeom(a, v1, 1), col = hex2rgb(a.color), ln = (x1,y1,x2,y2) => { const q1 = P(v1,[x1,y1]), q2 = P(v1,[x2,y2]); page.drawLine({start:{x:q1[0],y:q1[1]}, end:{x:q2[0],y:q2[1]}, thickness:a.w, color:col, lineCap:LineCapStyle.Projecting}); };
        if (a.head){ const q1 = P(v1,[T.x, T.y]), q2 = P(v1,[T.x+T.w, T.y+T.rh[0]]); page.drawRectangle({x:Math.min(q1[0],q2[0]), y:Math.min(q1[1],q2[1]), width:Math.abs(q1[0]-q2[0]), height:Math.abs(q1[1]-q2[1]), color:rgb(0.914,0.925,0.937)}); }
        T.xs.forEach(x => ln(x, T.y, x, T.y+T.h)); T.ys.forEach(y => ln(T.x, y, T.x+T.w, y));
        const fN = await font(stdFontName({fam:a.fam})), fB = await font(stdFontName({fam:a.fam, bold:true}));
        for (let r=0; r<a.cells.length; r++) for (let c=0; c<a.cells[r].length; c++){ const txt = a.cells[r][c]; if (!txt) continue; const f = a.head && r===0 ? fB : fN;
          const lines = wrapCell(a, T, r, c, a.size), top = cellTextTop(T, r), sc = cellScr(a, r, c);
          for (let li=0; li<lines.length; li++) if (lines[li].t){ const y = top + ASC*a.size + li*LH*a.size;
            const x = T.xs[c] + T.pad + lines[li].ind;
            if (sc) await drawRich(page, richSegs(lines[li].t, lines[li].s, null, sc, a.color), v1, x, y, a.size, f, R);
            else await drawRuns(page, lines[li].t, v1, x, y, a.size, f, col, R); } }
      } else if (a.t === 'measure'){
        const M = measureGeom(a, v1, 1), col = hex2rgb(a.color), th = Math.max(0.5, a.w);
        const ln = (A, B) => { const q1 = P(v1, A), q2 = P(v1, B); page.drawLine({start:{x:q1[0],y:q1[1]}, end:{x:q2[0],y:q2[1]}, thickness:th, color:col, lineCap:LineCapStyle.Round}); };
        ln(M.a, M.b); M.ticks.forEach(t => ln(t[0], t[1]));
        const fB = await font('Helvetica-Bold'), w = fB.widthOfTextAtSize(M.label, M.fs);
        const bl = P(v1, [M.lx - M.lw/2 - 2, M.ly + M.fs*0.3]), tr = P(v1, [M.lx + M.lw/2 + 2, M.ly - M.fs*0.95]);
        page.drawRectangle({x:Math.min(bl[0],tr[0]), y:Math.min(bl[1],tr[1]), width:Math.abs(bl[0]-tr[0]), height:Math.abs(bl[1]-tr[1]), color:rgb(1,1,1), opacity:0.85});
        const q = P(v1, [M.lx - w/2, M.ly]); page.drawText(M.label, {x:q[0], y:q[1], size:M.fs, font:fB, color:col, rotate:degrees(R)});
      } else if (a.t === 'angle'){
        const G = angleGeom(a, v1, 1), col = hex2rgb(a.color), th = Math.max(0.5, a.w);
        const ln = (A, B) => { const q1 = P(v1, A), q2 = P(v1, B); page.drawLine({start:{x:q1[0],y:q1[1]}, end:{x:q2[0],y:q2[1]}, thickness:th, color:col, lineCap:LineCapStyle.Round}); };
        ln(G.v, G.a); ln(G.v, G.b); for (let k=1; k<G.arc.length; k++) ln(G.arc[k-1], G.arc[k]);
        const fB = await font('Helvetica-Bold'), lab = G.label.replace('°', '\u00b0'), w = fB.widthOfTextAtSize(lab, G.fs);
        const bl = P(v1, [G.lx - G.lw/2 - 2, G.ly + G.fs*0.3]), tr = P(v1, [G.lx + G.lw/2 + 2, G.ly - G.fs*0.95]);
        page.drawRectangle({x:Math.min(bl[0],tr[0]), y:Math.min(bl[1],tr[1]), width:Math.abs(bl[0]-tr[0]), height:Math.abs(bl[1]-tr[1]), color:rgb(1,1,1), opacity:0.85});
        const q = P(v1, [G.lx - w/2, G.ly]); page.drawText(lab, {x:q[0], y:q[1], size:G.fs, font:fB, color:col, rotate:degrees(R)});
      } else if (a.t === 'area' || a.t === 'count'){   // v3.28
        await pdfMeasureExtra(page, a, v1, R, list, font);
      } else if (a.t === 'field'){   // v3.28: Formularfelder erst nach allen Seiten anlegen
        fieldItems.push({page, a, R});
      } else if (a.t === 'img'){
        const url = store[a.img]; if (!url) continue;
        if (!imgs[a.img]){ const bytes = await (await fetch(url)).arrayBuffer(); imgs[a.img] = url.startsWith('data:image/png') ? await out.embedPng(bytes) : await out.embedJpg(bytes); }
        const tl = V(v1, a.p[0]); const q = P(v1, [tl[0], tl[1] + a.ih]);
        page.drawImage(imgs[a.img], {x:q[0], y:q[1], width:a.iw, height:a.ih, rotate:degrees(R)});
      }
      } finally { if (pwk) PWObj.end(page); }
    }
  }
  await pdfFields(out, fieldItems);   // v3.28
  PWObj.mark(out, pwAny);
  // Alte Inhaltsströme mit dem entfernten Text nicht mehr mitspeichern
  if (oldContentRefs.size){
    const used = new Set();
    for (const pg of out.getPages()){ const c = pg.node.get(PDFLib.PDFName.of('Contents')); if (c instanceof PDFLib.PDFRef) used.add(c.toString()); else if (c instanceof PDFLib.PDFArray) c.asArray().forEach(r => used.add(r.toString())); }
    for (const r of oldContentRefs) if (!used.has(r.toString())) out.context.delete(r);
  }
  if (warned.size) alert('Hinweis: Diese Zeichen sind in keiner eingebauten Schrift enthalten und wurden durch „?“ ersetzt:\n' + [...warned].join(' '));
  return await out.save({useObjectStreams:true});
}
// Speichern: ERST den Speichern-Dialog öffnen (solange der Klick noch "frisch" ist), DANN die PDF erzeugen.
// Sonst blockiert der Browser den Dialog, wenn das Erzeugen länger dauert.
async function pickTarget(name, type){
  if (!window.showSaveFilePicker) return {download:true};
  const zipT = type === 'application/zip';
  const isWin = /Windows/i.test(navigator.userAgent);
  const opts = {suggestedName: isWin ? name.replace(/\.(pdf|zip)$/i, '') : name, types:[{description: zipT ? 'ZIP-Archiv' : 'PDF-Dokument', accept:{[type]:[zipT ? '.zip' : '.pdf']}}]};
  const tries = srcHandle ? [{...opts, startIn: srcHandle}, {...opts, id:'pdfwerkstatt'}, opts] : [{...opts, id:'pdfwerkstatt'}, opts];
  let lastErr = null;
  for (const o of tries){
    try { return {handle: await showSaveFilePicker(o)}; }
    catch(e){ if (e.name === 'AbortError') return null; lastErr = e; console.warn('Speichern-Dialog:', e); }
  }
  console.warn('Speichern-Dialog nicht möglich, nutze Download', lastErr);
  return {download:true};
}
async function writeTarget(tgt, bytes, name, type){
  if (tgt.handle){
    try {
      const w = await tgt.handle.createWritable(); await w.write(bytes); await w.close();
      // doppelte oder fehlende Endung reparieren (z. B. „x.pdf.pdf“)
      const ext = type === 'application/zip' ? '.zip' : '.pdf', nm = tgt.handle.name;
      const want = nm.replace(/(\.(pdf|zip))+$/i, '') + ext;
      if (!tgt.quick && nm !== want && tgt.handle.move){ try { await tgt.handle.move(want); } catch(e){ console.warn('Umbenennen nicht möglich', e); } }
      if (type === 'application/pdf'){ srcHandle = tgt.handle; Recent.add(tgt.handle); }   // nächstes Speichern startet wieder hier; v3.28: Zuletzt-Liste
      if (tgt.remember){ quickHandle = tgt.handle; updateSaveTitle(); }
      return tgt.handle.name;
    }
    catch(e){ console.warn(e); alert('Die Datei konnte nicht geschrieben werden (' + (e.message || e.name) + ').\nSie wird stattdessen in den Download-Ordner gespeichert.'); }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], {type})); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); return name + ' (Download-Ordner)';
}
// Schreibrecht für eine gemerkte Datei sicherstellen (fragt der Browser höchstens einmal)
async function canWrite(h){
  try { if (await h.queryPermission({mode:'readwrite'}) === 'granted') return true;
    return await h.requestPermission({mode:'readwrite'}) === 'granted'; } catch(e){ console.warn(e); return false; }
}
function updateSaveTitle(){ const b = $('#bSave'); if (!b) return;
  b.title = quickHandle ? `Speichern (Strg+S): schreibt ohne Nachfrage in „${quickHandle.name}“` : 'Speichern (Strg+S): beim ersten Mal Datei wählen, danach ohne Nachfrage'; }
async function saveWith(name, type, produce, o = {}){
  let tgt = null;
  if (o.quick && quickHandle){ if (await canWrite(quickHandle)) tgt = {handle: quickHandle, quick:true}; else msg('Keine Schreibfreigabe – bitte Datei wählen.'); }
  if (!tgt) tgt = await pickTarget(name, type); if (!tgt){ msg('Speichern abgebrochen.'); return null; }
  if (o.remember) tgt.remember = true;
  const bytes = await produce(); const n = await writeTarget(tgt, bytes, name, type);
  return {name: n, bytes};
}
async function busy(label, fn){ msg(label); document.body.style.cursor = 'progress'; try { return await fn(); } catch(e){ console.error(e); alert('Fehler: ' + (e.message||e)); } finally { document.body.style.cursor = ''; } }
async function save(asNew){
  if (!pages.length) return; if (editing) commitEdit();
  multiDrop([]);   // v3.26: nur gewählte, nicht geänderte PDF-Zeilen bleiben Original
  const quick = !asNew && !!quickHandle;
  await busy('Speichere …', async () => { const r = await saveWith(docName === 'Neues Dokument' ? (typeof I18N !== 'undefined' ? I18N.t(docName) : docName) + '.pdf' : docName.replace(/_bearbeitet$/i, '') + '_bearbeitet.pdf', 'application/pdf', () => buildPdf(pages), {quick, remember:true});
    if (r){ dirty = false; if (typeof Autosave !== 'undefined') Autosave.clean(); const t = new Date().toLocaleTimeString('de-DE', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
      msg(`Gespeichert ${quick ? '(Schnellspeichern) ' : ''}um ${t}: ${r.name} (${(r.bytes.length/1024/1024).toFixed(2)} MB)` + (quick ? '' : ' – ab jetzt speichert Strg+S ohne Nachfrage in diese Datei.')); } });
}
const saveAs = () => save(true);
async function extract(){
  const t = pages.filter(p=>selPages.has(p.id)); if (!t.length){ alert('Bitte zuerst links Seiten auswählen (Strg/Umschalt + Klick für mehrere).'); return; }
  await busy('Erzeuge Auszug …', async () => { const n = pages.filter(p=>selPages.has(p.id)).map(p => pages.indexOf(p)+1); const r = await saveWith(`${docName}_Seiten_${compactRanges(n)}.pdf`, 'application/pdf', () => buildPdf(t)); if (r) msg(`Gespeichert: ${r.name}`); });
}
function compactRanges(n){ const out = []; for (let i=0;i<n.length;i++){ let j=i; while (j+1<n.length && n[j+1]===n[j]+1) j++; out.push(i===j ? n[i] : `${n[i]}-${n[j]}`); i=j; } return out.join('_'); }

/* ---------- ZIP (ohne Kompression) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n=0;n<256;n++){ let c=n; for (let k=0;k<8;k++) c = c&1 ? 0xEDB88320 ^ (c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u){ let c = 0xFFFFFFFF; for (let i=0;i<u.length;i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files){
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const now = new Date(), dt = ((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(), tm = (now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  for (const f of files){
    const name = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(10,tm,true); h.setUint16(12,dt,true); h.setUint32(14,crc,true); h.setUint32(18,sz,true); h.setUint32(22,sz,true); h.setUint16(26,name.length,true);
    parts.push(new Uint8Array(h.buffer), name, f.data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(12,tm,true); c.setUint16(14,dt,true); c.setUint32(16,crc,true); c.setUint32(20,sz,true); c.setUint32(24,sz,true); c.setUint16(28,name.length,true); c.setUint32(42,off,true);
    central.push(new Uint8Array(c.buffer), name); off += 30 + name.length + sz;
  }
  const csz = central.reduce((s,a)=>s+a.length,0);
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,csz,true); e.setUint32(16,off,true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)]);
}
function parseRanges(s, max){
  const groups = [];
  for (const part of s.split(/[,;]/)){ const t = part.trim(); if (!t) continue;
    const m = t.match(/^(\d+)\s*(?:-\s*(\d+))?$/); if (!m) throw Error(`„${t}“ ist kein gültiger Bereich`);
    const a = +m[1], b = m[2] ? +m[2] : a; if (a<1 || b>max || a>b) throw Error(`Bereich „${t}“ liegt außerhalb von 1–${max}`);
    groups.push([a,b]); }
  return groups;
}
$('#bSplit').onclick = () => $('#dSplit').showModal();
$('#sGo').onclick = async () => {
  const mode = document.querySelector('input[name=sm]:checked').value; let groups = [];
  try {
    if (mode === 'each') groups = pages.map((_,i) => [i+1,i+1]);
    else if (mode === 'n'){ const n = Math.max(1, +$('#sN').value|0); for (let i=1;i<=pages.length;i+=n) groups.push([i, Math.min(pages.length, i+n-1)]); }
    else groups = parseRanges($('#sR').value, pages.length);
  } catch(e){ alert(e.message); return; }
  if (!groups.length) return;
  $('#dSplit').close();
  await busy('Teile Dokument …', async () => {
    const r = await saveWith(`${docName}_geteilt.zip`, 'application/zip', async () => {
      const files = [];
      for (const [a,b] of groups){ msg(`Erzeuge Seiten ${a}–${b} …`); const bytes = await buildPdf(pages.slice(a-1, b)); files.push({name: `${docName}_${a===b ? a : a+'-'+b}.pdf`, data: bytes}); }
      return new Uint8Array(await zip(files).arrayBuffer());
    });
    if (r) msg(`${groups.length} Dateien gespeichert in ${r.name}`);
  });
};

