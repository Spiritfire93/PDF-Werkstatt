// ===== App: Winkel, Text erkennen, Text-Editor, Eigenschaften, Bilder =====
/* ---------- Winkel ---------- */
let angleDraft = null;
function angleDeg(a){ const [v, p1, p2] = a.p; const a1 = Math.atan2(p1[1]-v[1], p1[0]-v[0]), a2 = Math.atan2(p2[1]-v[1], p2[0]-v[0]); let d = Math.abs(a1 - a2)*180/Math.PI; if (d > 180) d = 360 - d; return d; }
function angleGeom(a, vp, scale){
  const Vv = V(vp, a.p[0]), A = V(vp, a.p[1]), B = V(vp, a.p[2]);
  const t1 = Math.atan2(A[1]-Vv[1], A[0]-Vv[0]); let t2 = Math.atan2(B[1]-Vv[1], B[0]-Vv[0]);
  let d = t2 - t1; while (d > Math.PI) d -= 2*Math.PI; while (d < -Math.PI) d += 2*Math.PI;
  const l1 = Math.hypot(A[0]-Vv[0], A[1]-Vv[1]), l2 = Math.hypot(B[0]-Vv[0], B[1]-Vv[1]);
  const r = Math.max(6*scale, Math.min(22*scale, Math.min(l1, l2)*0.45));
  const arc = []; const n = Math.max(4, Math.ceil(Math.abs(d)*180/Math.PI/6));
  for (let k=0; k<=n; k++){ const t = t1 + d*k/n; arc.push([Vv[0] + r*Math.cos(t), Vv[1] + r*Math.sin(t)]); }
  const deg = angleDeg(a), label = deg.toLocaleString('de-DE', {minimumFractionDigits:1, maximumFractionDigits:1}) + '°';
  const fs = 9*scale; mctx.font = `bold ${fs}px ${CSSFAM.sans}`; const lw = mctx.measureText(label).width;
  const mid = t1 + d/2, lr = r + 4*scale + Math.max(lw, fs)/2;
  return {v:Vv, a:A, b:B, arc, label, fs, lw, lx: Vv[0] + lr*Math.cos(mid), ly: Vv[1] + lr*Math.sin(mid) + fs*0.35};
}
function angleMove(ev, id){
  if (!angleDraft || angleDraft.pid !== id) return false;
  const p = pageById(id), e = pageEls.get(id), a = p.annots[angleDraft.i]; if (!a) return false;
  const vv = V(e.vp, a.p[0]), v1 = V(e.vp, a.p[1]);
  a.p[2] = P(e.vp, snapAngle(vv, vpt(ev, id), ev.shiftKey, [Math.atan2(v1[1]-vv[1], v1[0]-vv[0])])); drawAnnots(id); return true;
}
function finishAngle(){ const d = angleDraft; angleDraft = null; if (!d) return; const a = pageById(d.pid)?.annots[d.i]; if (a) msg('Winkel: ' + angleDeg(a).toLocaleString('de-DE', {maximumFractionDigits:1}) + '°'); drawAnnots(d.pid); }
function cancelAngleDraft(){ const d = angleDraft; angleDraft = null; if (!d) return; const p = pageById(d.pid); if (p && p.annots[d.i]){ p.annots.splice(d.i, 1); undoStack.pop(); } drawAnnots(d.pid); }
function snapLine(a, b){ const dx=b[0]-a[0], dy=b[1]-a[1]; return Math.abs(dx) > Math.abs(dy) ? [b[0], a[1]] : [a[0], b[1]]; }
function startDrag(ev, id, mode){
  const p = pageById(id), e = pageEls.get(id), a = p.annots[selAnn.i], v0 = vpt(ev, id);
  const orig = JSON.parse(JSON.stringify(a)); let moved = false;
  // v3.14: Textfelder und Tabellen beim Verschieben an die DIN-5008-Seitenränder binden
  const bindM = mode === 'move' && marginsOn && !a.rot && (a.t === 'table' || isLayText(a));
  let B0 = null; if (bindM){ try { B0 = annBox(a, e.vp, e.svg.querySelector(`g[data-i="${selAnn.i}"]`)); } catch(_){} }
  e.svg.setPointerCapture(ev.pointerId);
  e.svg.onpointermove = me => {
    const v = vpt(me, id); let dx = v[0]-v0[0], dy = v[1]-v0[1];
    if (!moved && Math.hypot(dx,dy) < 2) return;
    if (!moved){ snap(); moved = true; }
    if (mode === 'move'){
      if (B0 && !me.altKey){ const M = marginBox(e.vp, zoom), w = a.wrapW ? Math.min(B0.w, 2*a.size*zoom) : B0.w;   // Alt = frei verschieben
        if (w <= M.x1 - M.x0) dx = Math.max(M.x0 - B0.x, Math.min(M.x1 - B0.x - w, dx));
        if (B0.h <= M.y1 - M.y0) dy = Math.max(M.y0 - B0.y, Math.min(M.y1 - B0.y - B0.h, dy)); }
      const o = P(e.vp,[0,0]), d = P(e.vp,[dx,dy]); const ddx = d[0]-o[0], ddy = d[1]-o[1];
      a.p = orig.p.map(pt => [pt[0]+ddx, pt[1]+ddy]);
      if (B0 && a.wrapW){ const v1 = vpOf(p, 1); a.wrapW = Math.max(a.size*2, marginBox(v1, 1).x1 - V(v1, a.p[0])[0]); }   // Text fließt am rechten Rand neu um
    } else {
      if (a.t === 'img'){ const k = Math.max(0.05, (orig.iw*zoom + dx) / (orig.iw*zoom)); a.iw = orig.iw*k; a.ih = orig.ih*k; }
      else { const r = vRect(e.vp, orig.p[0], orig.p[1]); a.p = [P(e.vp,[r.x, r.y]), P(e.vp,[Math.max(r.x+3, r.x+r.w+dx), Math.max(r.y+3, r.y+r.h+dy)])]; }
    }
    drawAnnots(id);
  };
  e.svg.onpointerup = e.svg.onpointercancel = () => { e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null;   // v2.0: auch bei Abbruch (Touch) lösen
    if (moved && mode !== 'move' && a.t === 'table'){ setRowMin(p, a); if (fitTableRows(p, a)) drawAnnots(id); }
    if (moved && a.t === 'table') tableAfterChange(p, a); };   // v3.18: Fortsetzungen mitziehen, Zeilen zurückholen   // v3.15: gezogene Größe = Mindesthöhe
}
function onDbl(ev, id){
  const i = hitAnn(ev); const p = pageById(id);
  if (editing && editing.pid === id && editing.i === i) return;   // v2.0: schon im Bearbeiten (eigene Doppelklick-Erkennung) – sonst doppelter Rückgängig-Schritt
  if (i >= 0 && p.annots[i].t === 'text') startEdit(id, i, false, vpt(ev, id));
}
function deleteAnn(){
  if (!selAnn) return; const p = pageById(selAnn.pid); if (!p) return;
  if (multiActive()){ multiDelete(); return; }   // v3.25
  const a = p.annots[selAnn.i];
  // v3.23: bearbeitete PDF-Zeile – nur den Text löschen, die Abdeckung bleibt. Vorher verschwand die Abdeckung mit,
  // die Originalzeile war wieder da (sah aus, als springe der Text zurück und ließe sich nicht löschen).
  if (a && a.t === 'text' && a.cover && !a.math && (a.text || '').trim()){
    snap(); a.text = ''; ['colors', 'scr', 'cb', 'ci', 'cu', 'cz'].forEach(k => delete a[k]);
    drawAnnots(selAnn.pid); updateButtons();
    msg('Text gelöscht, die Originalzeile bleibt abgedeckt. Nochmal Entf = Originalzeile wiederherstellen.'); return;
  }
  snap(); p.annots.splice(selAnn.i, 1); const id = selAnn.pid; selAnn = null; drawAnnots(id); updateButtons();
  if (a && a.cover) msg('Originalzeile wiederhergestellt.');
}

/* ---------- Vorhandenen Text erkennen ---------- */
// Text einer OCR-Ebene (unsichtbare PDF von Tesseract) in Koordinaten der Originalseite holen
async function ocrTextContent(p){
  const o = store[p.ocr]; if (!o) return null;
  if (!o.tc) o.tc = (async () => {
    const doc = await pdfjsLib.getDocument({data: o.pdf.slice(), isEvalSupported:false}).promise;
    const op = await doc.getPage(1), ov = op.getViewport({scale:1}), tc = await op.getTextContent();
    const vo = sources[p.src].pp[p.idx].getViewport({scale:1, rotation: p.ocrR});
    const kx = vo.width / ov.width, ky = vo.height / ov.height, f = (x, y) => P(vo, [x*kx, vo.height - y*ky]);
    const o0 = f(0,0), ox = f(1,0), oy = f(0,1);
    await doc.destroy();   // v1.26: abwarten, sonst scheitert ein direkt folgendes Öffnen („worker is being destroyed“)
    return {tc, M: [ox[0]-o0[0], ox[1]-o0[1], oy[0]-o0[0], oy[1]-o0[1], o0[0], o0[1]]};
  })();
  return o.tc;
}
const matMul = (A, B) => [A[0]*B[0] + A[1]*B[2], A[0]*B[1] + A[1]*B[3], A[2]*B[0] + A[3]*B[2], A[2]*B[1] + A[3]*B[3], A[4]*B[0] + A[5]*B[2] + B[4], A[4]*B[1] + A[5]*B[3] + B[5]];
async function textLines(id){
  const p = pageById(id), s = sources[p.src], ck = p.idx + (p.ocr ? ':' + p.ocr : '');
  if (s.lines[ck]) return s.lines[ck];
  const pdfPage = await pp(p); const tc = await pdfPage.getTextContent();
  const parts = [{tc, M: null}];
  const ow = p.ocr && store[p.ocr] && store[p.ocr].words;   // v3.16: Wortlage direkt aus der Erkennung (deckungsgleich)
  if (p.ocr && !ow){ try { const o = await ocrTextContent(p); if (o) parts.push(o); } catch(e){ console.warn('OCR-Text nicht lesbar', e); } }
  // 1) Nur echte Textstücke (reine Leerzeichen-Stücke markieren bei pdf.js nur Lücken und würden Felder verbinden)
  const segs = ow ? ocrSegs(ow) : [];
  for (const {tc, M} of parts) for (const it0 of tc.items){
    if (!it0.transform || !it0.str || !it0.str.trim()) continue;
    const it = M ? {...it0, transform: matMul(it0.transform, M), width: it0.width * Math.hypot(M[0], M[1])} : it0;
    const tr = it.transform, size = Math.hypot(tr[2], tr[3]) || Math.hypot(tr[0], tr[1]) || 10;
    const dir = Math.atan2(tr[1], tr[0]), cos = Math.cos(dir), sin = Math.sin(dir);
    // führende/folgende Leerzeichen abschneiden und Position anpassen
    const lead = it.str.length - it.str.trimStart().length, trail = it.str.length - it.str.trimEnd().length;
    const cw = it.width / Math.max(1, it.str.length);
    const x0 = tr[4] + lead*cw*cos, y0 = tr[5] + lead*cw*sin, len = Math.max(0, it.width - (lead+trail)*cw);
    segs.push({str: it.str.trim(), x0, y0, x1: x0 + len*cos, y1: y0 + len*sin, size, dir, fontName: it.fontName, style: tc.styles[it.fontName],
      along: x0*cos + y0*sin, across: -x0*sin + y0*cos});
  }
  // 2) Zu Zeilen gruppieren (unabhängig von der Reihenfolge in der Datei)
  segs.sort((A, B) => (Math.round(A.dir*100) - Math.round(B.dir*100)) || (B.across - A.across) || (A.along - B.along));
  const rows = [];
  for (const sg of segs){
    const r = rows.find(r => Math.abs(r.dir - sg.dir) < 0.02 && Math.abs(r.across - sg.across) < Math.min(r.size, sg.size)*0.35);
    if (r) r.segs.push(sg); else rows.push({dir: sg.dir, across: sg.across, size: sg.size, segs: [sg]});
  }
  // 3) Innerhalb einer Zeile nur nahe Stücke verbinden; größere Lücken (Tabellenspalten, Formularfelder) trennen
  const lines = [];
  for (const r of rows){
    r.segs.sort((A, B) => A.along - B.along);
    let L = null;
    for (const sg of r.segs){
      const endAlong = L ? L.x1*Math.cos(L.dir) + L.y1*Math.sin(L.dir) : 0;
      const gap = L ? sg.along - endAlong : 0;
      if (L && sg.fontName === L.items[L.items.length-1].fontName && gap < Math.max(L.size, sg.size)*0.75 && gap > -L.size*0.5){
        L.str += (gap > Math.min(L.size, sg.size)*0.1 ? ' ' : '') + sg.str;
        L.x1 = sg.x1; L.y1 = sg.y1; L.size = Math.max(L.size, sg.size); L.items.push(sg);
      } else {
        L = {str: sg.str, x0: sg.x0, y0: sg.y0, x1: sg.x1, y1: sg.y1, size: sg.size, dir: sg.dir, fontName: sg.fontName, style: sg.style, items: [sg]};
        lines.push(L);
      }
    }
  }
  return s.lines[ck] = lines.filter(L => L.str.trim());
}
function lineQuad(L){
  const cos = Math.cos(L.dir), sin = Math.sin(L.dir), up = L.size*0.92, dn = L.size*0.26;
  const nx = -sin, ny = cos;   // Normale (nach oben)
  return [[L.x0+nx*up, L.y0+ny*up], [L.x1+nx*up, L.y1+ny*up], [L.x1-nx*dn, L.y1-ny*dn], [L.x0-nx*dn, L.y0-ny*dn]];
}
function lineViewRect(L, vp){
  const pts = lineQuad(L).map(q => V(vp, q)); const xs = pts.map(q=>q[0]), ys = pts.map(q=>q[1]);
  return {x:Math.min(...xs), y:Math.min(...ys), w:Math.max(...xs)-Math.min(...xs), h:Math.max(...ys)-Math.min(...ys)};
}
const linesCache = {};
// Originalzeilen, die schon durch ein Textfeld ersetzt sind (bearbeitet: lineKey, übersetzter Absatz: lineKeys)
function usedLines(p){ const s = new Set(); for (const a of p.annots){ if (a.lineKey !== undefined) s.add(a.lineKey); if (a.lineKeys) a.lineKeys.forEach(k => s.add(k)); } return s; }
function lineAt(id, v){
  const L = linesCache[id]; if (!L) return null; const vp = pageEls.get(id).vp; const p = pageById(id);
  const used = usedLines(p);
  let best = null, bd = 1e9;
  L.forEach((ln, k) => { if (used.has(k)) return; const r = lineViewRect(ln, vp);
    if (v[0] >= r.x-2 && v[0] <= r.x+r.w+2 && v[1] >= r.y-2 && v[1] <= r.y+r.h+2){ const d = Math.abs(v[1] - (r.y+r.h/2)); if (d < bd){ bd = d; best = {ln, k}; } } });
  return best;
}
async function onHover(ev, id){
  if (tool === 'angle' && angleMove(ev, id)) return;
  if (tool === 'area' && areaMove(ev, id)) return;   // v3.28
  if (tool !== 'edit' || editing) return clearHover(id);
  if (!linesCache[id]){ linesCache[id] = []; linesCache[id] = await textLines(id); }
  const hit = lineAt(id, vpt(ev, id)); const svg = pageEls.get(id)?.svg; if (!svg) return;
  let h = svg.querySelector('.hov');
  if (!hit){ h && h.remove(); return; }
  const r = lineViewRect(hit.ln, pageEls.get(id).vp);
  if (!h) h = el('rect', {class:'hov'}, svg);
  h.setAttribute('x', r.x-1); h.setAttribute('y', r.y-1); h.setAttribute('width', r.w+2); h.setAttribute('height', r.h+2);
}
function clearHover(id){ pageEls.get(id)?.svg.querySelector('.hov')?.remove(); }

function fontInfo(id, L){
  const p = pageById(id); const pdfPage = sources[p.src].pp[p.idx];
  let name = '', fam = 'sans', bold = false, ital = false;
  try { if (pdfPage.commonObjs.has(L.fontName)){ const f = pdfPage.commonObjs.get(L.fontName); name = (f.name || f.loadedName || '') + ' ' + (f.fallbackName||''); bold = !!f.bold; ital = !!f.italic; } } catch(e){}
  const ff = (L.style && L.style.fontFamily) || '';
  const n = name.toLowerCase();
  if (/courier|mono|consol/.test(n) || ff === 'monospace') fam = 'mono';
  else if (/times|serif|roman|garamond|georgia|cambria|minion|book/.test(n.replace('sans','')) && !/sans/.test(n) || (ff === 'serif' && !/arial|helv|sans|calibri|verdana/.test(n))) fam = 'serif';
  if (/bold|black|heavy|semibold|demi/.test(n)) bold = true;
  if (/italic|oblique/.test(n)) ital = true;
  return {fam, bold, ital, name: name.trim()};
}
function sampleColors(id, r){
  // r: Rechteck in Ansichtskoordinaten; liefert Text- und Hintergrundfarbe aus dem gerenderten Bild
  const e = pageEls.get(id); return colorsFromCanvas(e.canvas, e.canvas.width / e.vp.width, r);
}
// v3.0: auch für eigene (unsichtbare) Renderings, z. B. beim Übersetzen; k = Canvas-Pixel je Ansichtspixel
function colorsFromCanvas(cv, k, r){
  const ctx = cv.getContext('2d');
  const x = Math.max(0, Math.floor((r.x-2)*k)), y = Math.max(0, Math.floor((r.y-2)*k));
  const w = Math.min(cv.width - x, Math.ceil((r.w+4)*k)), h = Math.min(cv.height - y, Math.ceil((r.h+4)*k));
  if (w <= 2 || h <= 2) return {fg:'#000000', bg:'#ffffff'};
  let d; try { d = ctx.getImageData(x, y, w, h).data; } catch(err){ return {fg:'#000000', bg:'#ffffff'}; }
  const counts = new Map(); const lum = i => 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2];
  const border = []; for (let xx=0; xx<w; xx++){ border.push((0*w+xx)*4, ((h-1)*w+xx)*4); } for (let yy=0; yy<h; yy++){ border.push((yy*w)*4, (yy*w+w-1)*4); }
  for (const i of border){ const key = (d[i]>>3)<<10 | (d[i+1]>>3)<<5 | (d[i+2]>>3); counts.set(key, (counts.get(key)||0)+1); }
  let bk = 0, bc = -1; counts.forEach((c, key) => { if (c > bc){ bc = c; bk = key; } });
  let sr=0, sg=0, sb=0, sn=0;
  for (const i of border){ const key = (d[i]>>3)<<10 | (d[i+1]>>3)<<5 | (d[i+2]>>3); if (key === bk){ sr+=d[i]; sg+=d[i+1]; sb+=d[i+2]; sn++; } }
  const bgc = [sr/sn, sg/sn, sb/sn];
  const bgl = 0.299*bgc[0] + 0.587*bgc[1] + 0.114*bgc[2];
  // Textfarbe: Pixel mit größtem Kontrast zum Hintergrund (oberste 15 %)
  const px = []; for (let i=0; i<d.length; i+=4) px.push([Math.abs(lum(i)-bgl), i]);
  px.sort((a,b) => b[0]-a[0]); const top = px.slice(0, Math.max(1, Math.floor(px.length*0.04)));
  let fr=0, fg=0, fb=0; top.forEach(([, i]) => { fr+=d[i]; fg+=d[i+1]; fb+=d[i+2]; });
  const n = top.length, toHex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2,'0')).join('');
  let fgc = [fr/n, fg/n, fb/n];
  if (top[0][0] < 40) fgc = [0,0,0];
  // fast schwarz/grau -> neutral
  const mx = Math.max(...fgc), mn = Math.min(...fgc); if (mx - mn < 30) fgc = fgc.map(() => mx < 90 ? 0 : (fgc[0]+fgc[1]+fgc[2])/3);
  const bgn = Math.max(...bgc) - Math.min(...bgc) < 14 && bgl > 235 ? [255,255,255] : bgc;
  return {fg: toHex(fgc), bg: toHex(bgn)};
}
async function beginEditLine(id, hit, clickV){
  const p = pageById(id);
  await renderPage(id);
  const {a, fi} = lineToAnn(id, hit.ln, hit.k);
  snap();
  p.annots.push(a); clearHover(id);
  syncPropsFrom(a);
  startEdit(id, p.annots.length-1, true, clickV);
  msg(`Text bearbeiten – Originalschrift: ${fi.name || 'unbekannt'} → ersetzt durch ${stdFontName(a)}, ${a.size} pt.`);
}
// v3.26: Originalzeile → Textfeld mit Abdeckung (auch für den Auswahlrahmen, Seite muss gerendert sein)
function lineToAnn(id, L, k){
  const e = pageEls.get(id);
  const vr = lineViewRect(L, e.vp);
  const col = sampleColors(id, vr);
  const fi = fontInfo(id, L);
  // Abdeckung leicht größer als die Zeile
  const pad = 1.2;
  const coverV = {x:vr.x - pad*zoom, y:vr.y - pad*zoom*0.5, w:vr.w + 2*pad*zoom, h:vr.h + pad*zoom};
  const cover = {p:[P(e.vp,[coverV.x, coverV.y]), P(e.vp,[coverV.x+coverV.w, coverV.y+coverV.h])], color: col.bg};
  // Grundlinie: Anfang der Zeile, in Ansicht ausgerichtet
  const b = V(e.vp, [L.x0, L.y0]);
  const a = {t:'text', p:[P(e.vp, b)], text:L.str, size: Math.round(L.size*10)/10, fam:fi.fam, bold:fi.bold, ital:fi.ital, color: col.fg, cover, lineKey: k, orig: L.str, srcFont: fi.name};
  return {a, fi};
}

/* ---------- Text-Editor ---------- */
let editing = null; // {pid, i, ta, isNew}
function startEdit(id, i, isNew, clickV){
  if (editing) commitEdit();
  const p = pageById(id), a = p.annots[i], e = pageEls.get(id);
  multiKeep(a);   // v3.26: per Rahmen übernommene Zeile bleibt, sobald sie bearbeitet wird
  if (!isNew && !undoStackTopIsCurrent()) snap();
  // v3.14: weicher Umbruch bis zum rechten Rand auch für ältere eigene Texte (nicht für bearbeitete PDF-Zeilen)
  if (!a.math && !a.cover && a.lineKey === undefined && !a.wrapW && marginsOn){ const v1 = vpOf(p, 1), w = marginBox(v1, 1).x1 - V(v1, a.p[0])[0]; if (w > a.size * 2) a.wrapW = w; }
  editing = {pid:id, i, isNew};
  selAnn = {pid:id, i}; drawAnnots(id); updateButtons(); syncPropsFrom(a);   // Werkzeugleiste zeigt die Werte des angeklickten Textes
  const ta = document.createElement('textarea'); ta.className = 'editor'; setSpell(ta, !a.math);   // v3.12: Rechtschreibprüfung (nicht bei Formeln)
  ta.value = a.text || '';
  editing.ta = ta; e.div.append(ta); styleEditor(); ta.focus(); enhanceEditor(ta);
  const caret = clickV && !a.math ? caretAt(a, e.vp, clickV) : ta.value.length;
  ta.setSelectionRange(caret, caret);
  const v0 = ta.value; setTimeout(() => { if (editing && editing.ta === ta && ta.value === v0) ta.setSelectionRange(caret, caret); }, 0);
  if (!a.math) ta._rich = true;   // v1.27: Kürzel _x / ^x stellen echt tief/hoch (nicht nur per Unicode)
  if (!a.math){ layEditorEvents(ta, a, id); layEditor(); }   // v3.14: Text in eigener Ebene (Layout wie in der PDF)
  ta.addEventListener('input', () => { if (!a.wrapW) wrapTextLive(ta, a, p); if (!a.math) renumberList(ta); const old = a.text || ''; remapColors(a, old, ta.value); if (!a.math){ remapStyles(a, old, ta.value); typeStyleApply(a, old, ta.value); }
    if (a.scr || editing?.typeScr || ta._mark){ a.scr = remapArr(a.scr, old, ta.value, editing?.typeScr); if (ta._mark){ a.scr[ta._mark.at] = ta._mark.s; ta._mark = null; } a.scr = normScr(a.scr, ta.value.length); if (!a.scr) delete a.scr; }
    a.text = ta.value; if (a.math){ drawAnnots(id); styleEditor(); } else sizeEditor(); fillEditBack(); updateCalcChip(); });
  // Farbe an der Cursorstelle in der Leiste anzeigen
  const showCaretColor = () => { if (!a.colors || editing?.ta !== ta) return; const c = a.colors[Math.max(0, Math.min(ta.selectionStart, a.text.length-1))] || a.color; $('#pColor').value = c; markSwatch(); };
  ta.addEventListener('keyup', showCaretColor); ta.addEventListener('mouseup', showCaretColor);
  setTimeout(fillEditBack, 0);
  setTimeout(updateCalcChip, 0);
  ta.addEventListener('keydown', ev => {
    if (!a.math && listKey(ev, ta)) return;   // v3.11: Aufzählung
    if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))){ ev.preventDefault(); commitEdit(); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'f'){ ev.preventDefault(); commitEdit(); $('#q').focus(); $('#q').select(); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's'){ ev.preventDefault(); commitEdit(); save(ev.shiftKey); }
    if (ev.key === 'Enter' && a.lineKey !== undefined && !ev.shiftKey && !ev.ctrlKey){ /* Zeilenumbruch bei bearbeiteter Zeile erlaubt */ }
    ev.stopPropagation();
  });
  // Der Mausklick, der den Editor öffnet, nimmt ihm sonst sofort wieder den Fokus -> kurz danach erneut fokussieren
  const t0 = Date.now();
  setTimeout(() => { if (editing && editing.ta === ta) ta.focus(); }, 0);
  ta.addEventListener('blur', () => setTimeout(() => {
    if (!editing || editing.ta !== ta || document.activeElement === ta) return;
    if (editing.chip && editing.chip.contains(document.activeElement)) return;   // Wert im Rechenfeld eintragen
    if (['#pColor', '#pSize', '#pFam'].some(s => document.activeElement === $(s))) return;   // Farbe/Größe für markiertes Stück wählen
    if (Date.now() - t0 < 600){ ta.focus(); return; }
    commitEdit();
  }, 120));
}
let lastSnapRef = null;
// Zeichenposition unter dem Mausklick (Cursor dorthin, nichts vorausgewählt)
function caretAt(a, vp, v){
  if (!a.math) return layHit(a, vp, v);   // v3.14: Textlayout
  const b = V(vp, a.p[0]), fs = a.size*zoom, lines = (a.text||'').split('\n');
  const li = Math.max(0, Math.min(lines.length-1, Math.floor((v[1] - (b[1] - ASC*fs)) / (LH*fs))));
  const dx = v[0] - b[0], ln = lines[li]; let ci = ln.length;
  let off = 0; for (let k = 0; k < li; k++) off += lines[k].length + 1;
  const fo = fontStr(a);   // v1.27: Breiten mit Hoch-/Tiefstellung
  for (let k = 0; k < ln.length; k++){ const w0 = richWidth(ln, off, a.scr, k, fs, fo), w1 = richWidth(ln, off, a.scr, k+1, fs, fo); if (dx < (w0+w1)/2){ ci = k; break; } }
  return off + ci;
}
function undoStackTopIsCurrent(){ return false; }
function styleEditor(){
  if (!editing) return; const a = pageById(editing.pid).annots[editing.i], e = pageEls.get(editing.pid), ta = editing.ta;
  const b = V(e.vp, a.p[0]), fs = a.size*zoom;
  ta.classList.toggle('math', !!a.math);
  if (a.math){
    // Eingabefeld unter der Formel, die Formel selbst bleibt als Vorschau sichtbar
    const F = layFormula(a.text, a.size, screenMeas(a));
    ta.style.left = (b[0]-1) + 'px'; ta.style.top = (b[1] + F.bottom*zoom + 6) + 'px';
    ta.style.fontSize = Math.max(12, Math.min(fs, 16)) + 'px'; ta.style.color = '#222'; ta.style.minWidth = '160px';
    ta.title = 'Formel-Eingabe: a/b oder (Zähler)/(Nenner) = Bruch, √(x) = Wurzel. Esc = fertig';
    sizeEditor(); return;
  }
  ta.style.left = (b[0]-1) + 'px'; ta.style.top = (b[1] - ASC*fs - 1) + 'px';
  ta.style.fontSize = fs + 'px'; ta.style.fontFamily = famOf(a);
  ta.style.fontWeight = a.bold ? 'bold' : 'normal'; ta.style.fontStyle = a.ital ? 'italic' : 'normal';
  ta.style.color = a.color; ta.style.background = a.cover ? a.cover.color : 'rgba(255,255,255,.6)';
  ta.style.minWidth = a.cover ? (vRect(e.vp, a.cover.p[0], a.cover.p[1]).w - (b[0] - vRect(e.vp, a.cover.p[0], a.cover.p[1]).x)) + 'px' : '40px';
  // v3.14: gedrehter Text – Editor um den Textanfang mitdrehen
  ta.style.transformOrigin = `1px ${ASC*fs + 1}px`; ta.style.transform = a.rot ? `rotate(${-a.rot}deg)` : '';
  sizeEditor();
}
function sizeEditor(){ if (!editing.cell && isLayText(pageById(editing.pid)?.annots[editing.i])) return layEditor();   // v3.14
  const ta = editing.ta; ta.style.width = '10px'; ta.style.height = '10px'; ta.style.width = (ta.scrollWidth + 6) + 'px'; ta.style.height = (ta.scrollHeight + 2) + 'px'; if (editing.back) fillEditBack(); }
function commitEdit(){
  if (!editing) return; const editing0 = editing, {pid, i, ta, cell, isNew, chip} = editing; editing = null;
  const p = pageById(pid); ta.remove(); if (chip) chip.remove(); if (editing0.back) editing0.back.remove(); scrUi();
  if (cell){ if (p && p.annots[i]) p.annots[i].cells[cell[0]][cell[1]] = ta.value; drawAnnots(pid); updateButtons(); if (search.q) refreshSearchSoon(); return; }
  if (p && p.annots[i]){
    const a = p.annots[i]; remapColors(a, a.text || '', ta.value); a.text = ta.value;
    if (a.math){ applyLiveCalc(a); delete a.colors; }
    normColors(a);
    if (a.scr){ a.scr = normScr(a.scr, (a.text || '').length); if (!a.scr) delete a.scr; }
    if (!a.math) normStyles(a);
    if (!a.text.trim() && !a.cover){ p.annots.splice(i,1); selAnn = null; if (isNew) undoStack.pop(); }
  }
  drawAnnots(pid); updateButtons();
  if (search.q) refreshSearchSoon();
}
let rsT; function refreshSearchSoon(){ clearTimeout(rsT); rsT = setTimeout(() => { const c = search.cur; runSearch(true).then(() => {}); }, 300); }

/* ---------- Eigenschaften ---------- */
// Werkzeugleiste zeigt die Eigenschaften des gewählten Elements – und genau diese gelten dann auch für das nächste neue Element
function syncPropsFrom(a){
  $('#pMath').classList.toggle('on', !!(a.t === 'text' && a.math));
  if (a.t === 'text' || a.t === 'table'){ $('#pFam').value = state.fam = a.fam||'sans'; $('#pSize').value = state.size = (a.t === 'text' && a.cz && a.cz[0] != null) ? a.cz[0] : a.size; /* v3.29: Größe des ersten Zeichens */ state.bold = !!a.bold; state.ital = !!a.ital; setTog('#pBold', a.bold); setTog('#pItal', a.ital); setTog('#pUnder', a.under); }
  if (a.color && a.t !== 'measure' && a.t !== 'angle' && a.t !== 'hl') $('#pColor').value = state.color = a.color;
  if (a.w && a.t !== 'measure' && a.t !== 'angle'){ const w0 = a.op ? Math.max(0.5, a.w/4) : a.w, sel = $('#pWidth'), v = String(w0); if (![...sel.options].some(o => o.value === v)){ const o = document.createElement('option'); o.textContent = v; sel.append(o); } sel.value = v; state.width = w0; }
  if (a.t === 'measure') showMeasureCfg(a.sc ?? measureCfg.scale, a.un ?? measureCfg.unit);
  markSwatch();
}
function setTog(s, on){ $(s).classList.toggle('on', !!on); }
let lastProp = null;
// v3.12: Standardschriftgröße für neuen Text (übernimmt nicht die Größe eines zuvor bearbeiteten PDF-Textes)
const DEFAULT_TEXT_SIZE = 10; let newTextSize = DEFAULT_TEXT_SIZE;   // v3.29: 12 → 10
// v3.12: native Rechtschreibprüfung in der Sprache der Oberfläche (offline über den Browser)
function setSpell(ta, on){ ta.spellcheck = !!on; ta.lang = (typeof I18N !== 'undefined' && I18N.lang === 'en') ? 'en' : 'de'; }
function applyProp(k, v, typing, whole){
  state[k] = v;
  if (!editing && multiActive()){ multiApply(k, v); return; }   // v3.25: für alle gewählten Elemente
  const tgt = editing ? {pid:editing.pid, i:editing.i} : selAnn;
  if (!tgt){ if (k === 'size') newTextSize = v; return; }
  const a = pageById(tgt.pid)?.annots[tgt.i]; if (!a) return;
  // beim Tippen/Ziehen nur ein Rückgängig-Schritt pro Element und Eigenschaft
  const now = Date.now(), same = lastProp && lastProp.a === a && lastProp.k === k && now - lastProp.t < 2000;
  if (!editing && !same) snap();
  lastProp = {a, k, t: now};
  if (k === 'color' && a.t === 'text' && !a.math && editing && !editing.cell && editing.ta.selectionStart !== editing.ta.selectionEnd){
    const ta = editing.ta, s0 = ta.selectionStart, e0 = ta.selectionEnd, n = (a.text||'').length;
    if (!a.colors) a.colors = new Array(n).fill(null);
    for (let q = s0; q < e0 && q < n; q++) a.colors[q] = v;
    normColors(a); fillEditBack();
    state.color = v;
  } else if (k === 'color'){ a.color = v; if (a.colors) delete a.colors; if (editing) fillEditBack(); }
  if (k === 'width' && a.w !== undefined) a.w = a.op ? Math.max(6, v*4) : v;   // Textmarker bleibt breit
  if (a.t === 'text'){ if (k==='fam') a.fam = v;
    // v3.14: Teiltext-Formatierung – mit Markierung nur für die markierten Zeichen, sonst für das ganze Textfeld
    if (['size','bold','ital','under'].includes(k)){
      const ta = editing && !editing.cell && !a.math ? editing.ta : null;
      if (ta && ta.selectionStart !== ta.selectionEnd) styleRange(a, k, v, ta.selectionStart, ta.selectionEnd);
      else if (!whole && typeStyleSet(a, k, v)) return;   // v3.18: ohne Markierung „ab jetzt“ (formatierung.js)
      else { a[k] = v; styleClear(a, k); } } }
  if (a.t === 'table'){ if (k==='fam') a.fam = v; if (k==='size') a.size = v; if (k==='width') a.w = v; }
  drawAnnots(tgt.pid); if (editing){ editing.cell ? styleCellEditor() : styleEditor(); if (!typing) editing.ta.focus(); }
}
$('#pFam').onchange = e => applyProp('fam', e.target.value);
// Größe sofort beim Tippen/Pfeilklick übernehmen (nicht erst beim Verlassen des Feldes – sonst landete sie beim nächsten Text)
$('#pSize').oninput = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (v >= 2 && v <= 400) applyProp('size', v, true); };
$('#pSize').onchange = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); applyProp('size', Math.max(2, v || DEFAULT_TEXT_SIZE)); $('#pSize').value = Math.max(2, v || DEFAULT_TEXT_SIZE); };
$('#pColor').oninput = e => { applyProp('color', e.target.value, true); markSwatch(); };
// Schnellauswahl-Farben
function markSwatch(){ const c = $('#pColor').value.toLowerCase(); $$('#pSwatches button').forEach(b => b.classList.toggle('on', b.dataset.c === c)); }
$$('#pSwatches button').forEach(b => { b.style.background = b.dataset.c;
  b.onmousedown = e => e.preventDefault();   // Fokus im Textfeld behalten
  b.onclick = () => { $('#pColor').value = b.dataset.c; applyProp('color', b.dataset.c); markSwatch(); }; });
markSwatch();
$('#pWidth').onchange = e => applyProp('width', +e.target.value);
$('#pBold').onmousedown = e => e.preventDefault();
$('#pItal').onmousedown = e => e.preventDefault();
$('#pBold').onclick = () => { const v = !$('#pBold').classList.contains('on'); setTog('#pBold', v); applyProp('bold', v); };
$('#pItal').onclick = () => { const v = !$('#pItal').classList.contains('on'); setTog('#pItal', v); applyProp('ital', v); };
$('#pUnder').onclick = () => { const v = !$('#pUnder').classList.contains('on'); setTog('#pUnder', v); applyProp('under', v); };   // v3.14

/* ---------- Bilder & Unterschrift ---------- */
function placeImage(dataUrl){
  const im = new Image(); im.onload = () => {
    const key = nid('img'); store[key] = dataUrl;
    // Pixel -> Punkt (96 dpi), längste Seite höchstens 200 pt; danach mit dem Eckpunkt frei skalierbar
    const w = im.naturalWidth * 0.75, h = im.naturalHeight * 0.75, k = Math.min(1, 200 / Math.max(w, h));
    pendingImg = {key, w: w*k, h: h*k};
    setTool('place');
  }; im.src = dataUrl;
}
$('#bImg').onclick = () => $('#fImg').click();
function loadImageFile(f){ const r = new FileReader(); r.onload = () => toPngIfNeeded(r.result, f.type).then(placeImage).catch(e => alert(e.message)); r.readAsDataURL(f); }
$('#fImg').onchange = e => { const f = e.target.files[0]; e.target.value=''; if (!f || !pages.length) return; loadImageFile(f); };
function jpegOrientation(url){
  try { const b = atob(url.slice(url.indexOf(',')+1, url.indexOf(',')+1+90000)); const u = i => b.charCodeAt(i);
    if (u(0) !== 0xFF || u(1) !== 0xD8) return 1; let o = 2;
    while (o < b.length - 10){ if (u(o) !== 0xFF) return 1; const m = u(o+1), len = u(o+2)<<8 | u(o+3);
      if (m === 0xE1 && b.slice(o+4, o+10) === 'Exif\0\0'){ const t = o+10, le = b.slice(t, t+2) === 'II';
        const r16 = i => le ? u(i) | u(i+1)<<8 : u(i)<<8 | u(i+1), r32 = i => le ? (u(i) | u(i+1)<<8 | u(i+2)<<16 | u(i+3)<<24)>>>0 : ((u(i)<<24 | u(i+1)<<16 | u(i+2)<<8 | u(i+3))>>>0);
        const ifd = t + r32(t+4), n = r16(ifd); for (let k=0;k<n;k++){ const e = ifd + 2 + 12*k; if (r16(e) === 0x0112) return r16(e+8); } return 1; }
      o += 2 + len; }
  } catch(e){} return 1;
}
// PNG/JPEG direkt übernehmen; andere Formate und gedrehte Handyfotos (EXIF) über eine Zeichenfläche neu erzeugen,
// sonst stünde das Foto in der gespeicherten PDF anders als in der Vorschau.
async function toPngIfNeeded(url, type){
  const rotJpeg = type === 'image/jpeg' && jpegOrientation(url) > 1;
  if (type === 'image/png' || (type === 'image/jpeg' && !rotJpeg)) return url;
  const im = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => j(Error('Bild kann nicht gelesen werden')); i.src = url; });
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im,0,0);
  return rotJpeg ? c.toDataURL('image/jpeg', 0.92) : c.toDataURL('image/png'); }
(function signature(){
  const c = $('#sigPad'), ctx = c.getContext('2d'); let down = false, last = null, any = false;
  const clear = () => { ctx.clearRect(0,0,c.width,c.height); any = false; };
  c.onpointerdown = e => { down = true; last = [e.offsetX, e.offsetY]; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!down) return; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = state.color === '#000000' ? '#0b1f6b' : state.color;
    ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(e.offsetX, e.offsetY); ctx.stroke(); last = [e.offsetX, e.offsetY]; any = true; };
  c.onpointerup = () => down = false;
  $('#sigClear').onclick = clear;
  $('#bSign').onclick = () => { if (!pages.length) return; clear(); $('#dSign').showModal(); };
  $('#sigOk').onclick = () => {
    if (!any){ $('#dSign').close(); return; }
    const d = ctx.getImageData(0,0,c.width,c.height).data; let x0=c.width, y0=c.height, x1=0, y1=0;
    for (let y=0;y<c.height;y++) for (let x=0;x<c.width;x++) if (d[(y*c.width+x)*4+3] > 0){ x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); }
    const w = x1-x0+8, h = y1-y0+8, t = document.createElement('canvas'); t.width = w*2; t.height = h*2;
    t.getContext('2d').drawImage(c, x0-4, y0-4, w, h, 0, 0, w*2, h*2);
    $('#dSign').close();
    const key = nid('img'); store[key] = t.toDataURL('image/png');
    const k = 150 / Math.max(w, 1); pendingImg = {key, w: w*k, h: h*k}; setTool('place');
  };
})();

