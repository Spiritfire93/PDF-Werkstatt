// ===== v3.28: Fläche messen und Zählen =====
/* Fläche (t:'area'): Ecken nacheinander anklicken, Doppelklick, Klick auf den ersten Punkt oder Enter schließt die Fläche
   (Esc/Rechtsklick = abbrechen). Angezeigt werden Fläche und Umfang im Maßstab der Messung (sc/un wie bei „Strecke“).
   Zählen (t:'count'): Jeder Klick setzt eine Nummer. Gezählt wird je Farbe über das ganze Dokument (Reihenfolge = Seiten,
   dann Einfügereihenfolge); gelöschte Marken lassen keine Lücke, die Nummern werden immer neu vergeben. */
let areaDraft = null;   // {pid, i, t:letzter Klick, v:Ansichtspunkt}

// ===== Berechnung =====
function polyArea(ps){ let s = 0; for (let k = 0; k < ps.length; k++){ const a = ps[k], b = ps[(k+1) % ps.length]; s += a[0]*b[1] - b[0]*a[1]; } return Math.abs(s) / 2; }
function polyLen(ps, closed){ let s = 0; for (let k = 1; k < ps.length; k++) s += Math.hypot(ps[k][0]-ps[k-1][0], ps[k][1]-ps[k-1][1]);
  if (closed && ps.length > 2) s += Math.hypot(ps[0][0]-ps[ps.length-1][0], ps[0][1]-ps[ps.length-1][1]); return s; }
// Fläche in PDF-Punkt² → Text mit Einheit (große Werte in m²)
function fmtArea(pt2, a){
  const sc = a?.sc ?? measureCfg.scale, un = a?.un ?? measureCfg.unit;
  const mm2 = pt2 * (25.4/72) * (25.4/72) * sc * sc;
  let v, u;
  if (un === 'm' || (un === 'cm' && mm2 >= 1e6) || (un === 'mm' && mm2 >= 1e6)){ v = mm2 / 1e6; u = 'm²'; }
  else if (un === 'cm'){ v = mm2 / 100; u = 'cm²'; } else { v = mm2; u = 'mm²'; }
  const dec = v >= 100 ? 1 : 2;
  return v.toLocaleString('de-DE', {minimumFractionDigits:dec, maximumFractionDigits:dec}) + ' ' + u;
}
// Während des Zeichnens ist der letzte Punkt der bewegliche (folgt der Maus)
function areaGeom(a, vp, scale){
  const ps = a.p, vs = ps.map(q => V(vp, q));
  const closed = !(areaDraft && pageById(areaDraft.pid)?.annots[areaDraft.i] === a);
  const label = ps.length >= 3 ? fmtArea(polyArea(ps), a) + '  (U = ' + fmtLen(polyLen(ps, true), a) + ')' : fmtLen(polyLen(ps, false), a);
  let cx = 0, cy = 0; vs.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= vs.length || 1; cy /= vs.length || 1;
  const fs = 9*scale; mctx.font = `bold ${fs}px ${CSSFAM.sans}`; const lw = mctx.measureText(label).width;
  return {vs, closed, label, fs, lw, lx:cx, ly:cy + fs*0.35};
}
// Nummer jeder Zählmarke: je Farbe fortlaufend über alle Seiten
function countNumbers(list = pages){
  const n = new Map(), per = {};
  for (const p of list) for (const a of p.annots) if (a.t === 'count'){ const c = a.color || '#000000'; per[c] = (per[c] || 0) + 1; n.set(a, per[c]); }
  return {n, per};
}
function countR(scale){ return 7*scale; }

// ===== Anzeige (aus annotSvg) =====
function measureExtraSvg(g, a, vp, scale){
  if (a.t === 'area'){
    const G = areaGeom(a, vp, scale), pts = G.vs.map(q => q.join(',')).join(' ');
    const st = {stroke:a.color, 'stroke-width':Math.max(0.5, a.w)*scale, 'stroke-linejoin':'round'};
    el(G.closed ? 'polygon' : 'polyline', {points:pts, fill:a.color, 'fill-opacity':G.closed ? 0.12 : 0, class:'area', ...st}, g);
    el(G.closed ? 'polygon' : 'polyline', {points:pts, fill:'none', stroke:'transparent', 'stroke-width':10}, g);
    if (!G.closed) G.vs.forEach(q => el('circle', {cx:q[0], cy:q[1], r:2.5*scale, fill:a.color}, g));
    el('rect', {x:G.lx - G.lw/2 - 2*scale, y:G.ly - G.fs*0.95, width:G.lw + 4*scale, height:G.fs*1.25, fill:'#ffffff', 'fill-opacity':0.85, rx:2*scale}, g);
    const tx = el('text', {x:G.lx, y:G.ly, fill:a.color, 'font-size':G.fs, 'font-family':CSSFAM.sans, 'text-anchor':'middle', 'font-weight':'bold'}, g); tx.textContent = G.label;
  } else if (a.t === 'count'){
    const c = V(vp, a.p[0]), r = countR(scale), num = countNumbers().n.get(a) || 1;
    el('circle', {cx:c[0], cy:c[1], r, fill:a.color, 'fill-opacity':0.9, stroke:'#ffffff', 'stroke-width':1*scale}, g);
    const tx = el('text', {x:c[0], y:c[1] + r*0.38, fill:'#ffffff', 'font-size':(num > 99 ? 6.5 : 8.5)*scale, 'font-family':CSSFAM.sans, 'text-anchor':'middle', 'font-weight':'bold'}, g);
    tx.textContent = num;
  }
}
// Zusammenfassung „Gezählt“ in der Werkzeugzeile
function updateCountInfo(){
  const box = $('#countInfo'); if (!box) return;
  const {per} = countNumbers(), keys = Object.keys(per);
  box.innerHTML = keys.length ? '' : '<span style="color:var(--mut)">noch nichts gezählt</span>';
  keys.forEach(c => { const s = document.createElement('span'); s.className = 'cnt'; s.innerHTML = `<i style="background:${c}"></i>${per[c]}`; box.append(s); });
  box.title = keys.length ? 'Summe je Farbe im ganzen Dokument: ' + keys.map(c => per[c]).join(' + ') + ' = ' + keys.reduce((s, c) => s + per[c], 0) : '';
}

// ===== Bedienung =====
// Klick mit Werkzeug „Fläche“ (aus onPointerDown)
function areaClick(id, v){
  const p = pageById(id), e = pageEls.get(id), pt = P(e.vp, v), now = Date.now();
  if (areaDraft && areaDraft.pid !== id) finishArea();
  if (!areaDraft){
    snap();
    p.annots.push({t:'area', p:[pt, pt], color: state.color === '#000000' ? '#7048e8' : state.color, w:1, sc:measureCfg.scale, un:measureCfg.unit});
    areaDraft = {pid:id, i:p.annots.length-1, t:now, v};
    msg('Fläche: weitere Ecken anklicken. Doppelklick, Klick auf den ersten Punkt oder Enter = fertig, Esc = abbrechen.');
    drawAnnots(id); return;
  }
  const a = p.annots[areaDraft.i]; if (!a){ areaDraft = null; return; }
  const first = V(e.vp, a.p[0]), near = Math.hypot(v[0]-first[0], v[1]-first[1]) < 9;
  const dbl = now - areaDraft.t < 450 && Math.hypot(v[0]-areaDraft.v[0], v[1]-areaDraft.v[1]) < 6;
  if ((near && a.p.length >= 4) || dbl){ finishArea(); return; }
  a.p[a.p.length-1] = pt; a.p.push(pt); areaDraft.t = now; areaDraft.v = v; drawAnnots(id);
}
function areaMove(ev, id){
  if (!areaDraft || areaDraft.pid !== id) return false;
  const p = pageById(id), e = pageEls.get(id), a = p.annots[areaDraft.i]; if (!a) return false;
  const last = V(e.vp, a.p[a.p.length-2]);
  a.p[a.p.length-1] = P(e.vp, snapAngle(last, vpt(ev, id), ev.shiftKey)); drawAnnots(id); return true;
}
// Fläche abschließen: beweglichen Punkt und doppelte Punkte entfernen; unter 3 Ecken wird sie verworfen
function finishArea(){
  const d = areaDraft; areaDraft = null; if (!d) return;
  const p = pageById(d.pid), a = p?.annots[d.i]; if (!a) return;
  const ps = a.p.slice(0, -1).filter((q, k, arr) => !k || Math.hypot(q[0]-arr[k-1][0], q[1]-arr[k-1][1]) > 0.5);
  if (ps.length < 3){ p.annots.splice(d.i, 1); undoStack.pop(); drawAnnots(d.pid); msg('Fläche verworfen: mindestens 3 Ecken nötig.'); return; }
  a.p = ps; drawAnnots(d.pid);
  msg('Fläche: ' + fmtArea(polyArea(a.p), a) + ', Umfang ' + fmtLen(polyLen(a.p, true), a) + '.');
}
function cancelAreaDraft(){ const d = areaDraft; areaDraft = null; if (!d) return; const p = pageById(d.pid); if (p && p.annots[d.i]){ p.annots.splice(d.i, 1); undoStack.pop(); } drawAnnots(d.pid); }
// Klick mit Werkzeug „Zählen“
function countClick(id, v){
  const p = pageById(id), e = pageEls.get(id);
  snap(); p.annots.push({t:'count', p:[P(e.vp, v)], color: state.color === '#000000' ? '#e8590c' : state.color, w:1});
  pages.forEach(q => { if (pageEls.has(q.id) && q.annots.some(a => a.t === 'count')) drawAnnots(q.id); });   // Nummern nach dieser Seite verschieben sich
  updateCountInfo();
  const a = p.annots[p.annots.length-1], {n, per} = countNumbers();
  msg(`Gezählt: Nr. ${n.get(a)} in dieser Farbe (zusammen ${Object.values(per).reduce((s, x) => s + x, 0)}). Andere Farbe = eigene Zählung. Entf/Strg+Z entfernt Marken.`);
}

// ===== Speichern (aus buildPdf) =====
async function pdfMeasureExtra(page, a, v1, R, list, font){
  const col = hex2rgb(a.color), th = Math.max(0.5, a.w);
  if (a.t === 'area'){
    const path = a.p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + (-q[1]).toFixed(2)).join(' ') + ' Z';
    page.drawSvgPath(path, {x:0, y:0, color:col, opacity:0.12, borderColor:col, borderWidth:th, borderOpacity:1});
    const G = areaGeom(a, v1, 1), fB = await font('Helvetica-Bold'), lab = G.label.replace('²', '²'), w = fB.widthOfTextAtSize(lab, G.fs);
    const bl = P(v1, [G.lx - w/2 - 2, G.ly + G.fs*0.3]), tr = P(v1, [G.lx + w/2 + 2, G.ly - G.fs*0.95]);
    page.drawRectangle({x:Math.min(bl[0],tr[0]), y:Math.min(bl[1],tr[1]), width:Math.abs(bl[0]-tr[0]), height:Math.abs(bl[1]-tr[1]), color:rgb(1,1,1), opacity:0.85});
    const q = P(v1, [G.lx - w/2, G.ly]); page.drawText(lab, {x:q[0], y:q[1], size:G.fs, font:fB, color:col, rotate:degrees(R)});
  } else if (a.t === 'count'){
    const r = countR(1), num = String(countNumbers(list).n.get(a) || 1), fB = await font('Helvetica-Bold'), fs = num.length > 2 ? 6.5 : 8.5;
    page.drawCircle({x:a.p[0][0], y:a.p[0][1], size:r, color:col, opacity:0.9, borderColor:rgb(1,1,1), borderWidth:1});
    const c = V(v1, a.p[0]), w = fB.widthOfTextAtSize(num, fs), q = P(v1, [c[0] - w/2, c[1] + r*0.38]);
    page.drawText(num, {x:q[0], y:q[1], size:fs, font:fB, color:rgb(1,1,1), rotate:degrees(R)});
  }
}

// ===== Knöpfe =====
$('#mModeArea').onclick = () => setTool('area'); $('#mModeCount').onclick = () => setTool('count');
