// ===== App: Mehrfarbiger Text, Hoch-/Tiefstellen, Stift, Formerkennung, Radierer =====
/* ---------- Mehrere Farben in einem Text ----------
   a.colors: Farbe je Zeichen (gleich lang wie a.text, null = a.color). Fehlt es, hat der ganze Text a.color. */
function colorSegs(a, line0, line){   // Stücke gleicher Farbe einer Zeile; line0 = Startindex der Zeile im Text
  const out = []; for (let k = 0; k < line.length; k++){ const c = (a.colors && a.colors[line0 + k]) || a.color, L = out[out.length-1];
    if (L && L.c === c) L.t += line[k]; else out.push({t: line[k], c}); }
  return out;
}
function lineStarts(text){ const st = []; let o = 0; for (const ln of text.split('\n')){ st.push(o); o += ln.length + 1; } return st; }
function normColors(a){ if (!a.colors) return; if (a.colors.length !== (a.text||'').length){ a.colors.length = (a.text||'').length; }
  const set = new Set(a.colors.map(c => c || a.color)); if (set.size <= 1){ if (set.size === 1) a.color = [...set][0]; delete a.colors; } }
// Farben an geänderten Text anpassen (Einfügen übernimmt die Farbe des Zeichens davor)
function remapColors(a, oldT, newT){
  if (!a.colors) return; const n0 = oldT.length, n1 = newT.length; let p0 = 0;
  while (p0 < n0 && p0 < n1 && oldT[p0] === newT[p0]) p0++;
  let s0 = 0; while (s0 < n0 - p0 && s0 < n1 - p0 && oldT[n0-1-s0] === newT[n1-1-s0]) s0++;
  const ins = n1 - p0 - s0, fill = p0 > 0 ? a.colors[p0-1] : a.colors[0];
  a.colors = a.colors.slice(0, p0).concat(new Array(ins).fill(fill ?? null), a.colors.slice(n0 - s0));
}
/* ---------- v1.27: Echtes Hoch-/Tiefstellen ----------
   a.scr (Text) bzw. a.cscr[r][c] (Tabellenzelle): je Zeichen 'b' = tiefgestellt, 'p' = hochgestellt, null = normal.
   Funktioniert für jeden Buchstaben und jede Ziffer – auch wo Unicode kein eigenes Hoch-/Tiefzeichen hat (z. B. „b“). */
const SCR_K = 0.68, SCR_DY = {b: 0.24, p: -0.36};   // Schriftgröße und senkrechter Versatz (in Schriftgröße, y nach unten)
function richSegs(line, line0, colors, scr, defColor){   // Stücke gleicher Farbe und gleicher Stellung einer Zeile
  const out = []; for (let k = 0; k < line.length; k++){ const c = (colors && colors[line0 + k]) || defColor, s = (scr && scr[line0 + k]) || null, L = out[out.length-1];
    if (L && L.c === c && L.s === s) L.t += line[k]; else out.push({t: line[k], c, s}); }
  return out;
}
function remapArr(arr, oldT, newT, fill){   // Zeichen-Eigenschaften an geänderten Text anpassen (Eingefügtes bekommt fill)
  const n0 = oldT.length, n1 = newT.length, A = Array.from({length: n0}, (_, k) => (arr && arr[k]) || null); let p0 = 0;
  while (p0 < n0 && p0 < n1 && oldT[p0] === newT[p0]) p0++;
  let s0 = 0; while (s0 < n0 - p0 && s0 < n1 - p0 && oldT[n0-1-s0] === newT[n1-1-s0]) s0++;
  return A.slice(0, p0).concat(new Array(n1 - p0 - s0).fill(fill || null), A.slice(n0 - s0));
}
function normScr(arr, len){ if (!arr) return null; const o = Array.from({length: len}, (_, k) => arr[k] === 'b' || arr[k] === 'p' ? arr[k] : null); return o.some(Boolean) ? o : null; }
function cellScr(a, r, c){ return (a.cscr && a.cscr[r] && a.cscr[r][c]) || null; }
function setCellScr(a, r, c, arr){
  arr = normScr(arr, (a.cells[r][c] || '').length);
  if (!arr && !a.cscr) return;
  if (!a.cscr) a.cscr = a.cells.map(row => row.map(() => null));
  a.cscr[r][c] = arr;
  if (!a.cscr.some(row => row.some(Boolean))) delete a.cscr;
}
// Text-Stücke als SVG-tspans (hoch/tief kleiner und versetzt)
function svgSegs(ts, segs, y, fs){
  for (const sg of segs){ const t2 = el('tspan', {fill: sg.c, y: y + (sg.s ? SCR_DY[sg.s]*fs : 0)}, ts);
    if (sg.s) t2.setAttribute('font-size', fs*SCR_K); t2.textContent = sg.t; }
}
// Breite von text[0..n) einer Zeile mit Hoch-/Tiefstellung (Schrift muss in mctx gesetzt sein, Größe fs)
function richWidth(ln, line0, scr, n, fs, fontOf){
  if (!scr) { mctx.font = fontOf(fs); return mctx.measureText(ln.slice(0, n)).width; }
  let w = 0; for (const sg of richSegs(ln.slice(0, n), line0, null, scr, '')){ mctx.font = fontOf(sg.s ? fs*SCR_K : fs); w += mctx.measureText(sg.t).width; }
  return w;
}
const fontStr = a => s => `${a.ital?'italic ':''}${a.bold?'bold ':''}${s}px ${famOf(a)}`;
function fillEditBack(){
  if (!editing) return; const a = pageById(editing.pid)?.annots[editing.i]; if (!a) return;
  if (!editing.cell && isLayText(a)) return layEditor();   // v3.14: Textfelder über das gemeinsame Layout
  const ta = editing.ta, cell = editing.cell; let bk = editing.back;
  // v1.27: auch f\u00fcr Hoch-/Tiefstellung (Text und Tabellenzellen). Hinter dem durchsichtigen Eingabefeld wird der Text
  // formatiert gezeigt; hoch/tief gestellte Zeichen behalten dabei ihre volle Breite, damit der Cursor genau passt.
  const colors = cell ? null : a.colors, scr = cell ? cellScr(a, cell[0], cell[1]) : a.scr;
  if ((!colors && !scr) || (!cell && a.math)){ if (bk){ bk.remove(); editing.back = null; } ta.classList.remove('multi'); return; }
  if (!bk){ bk = editing.back = document.createElement('div'); bk.className = 'editback'; ta.before(bk); }
  ta.classList.add('multi'); ta.style.caretColor = a.color;
  bk.style.cssText = ta.style.cssText; bk.style.background = cell ? (a.head && cell[0] === 0 ? '#e9ecef' : '#ffffff') : (a.cover ? a.cover.color : 'rgba(255,255,255,.6)'); bk.style.color = a.color;
  const cs = getComputedStyle(ta), padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  bk.style.width = (ta.clientWidth - padX) + 'px'; bk.style.height = (ta.clientHeight - padY) + 'px';
  if (cell) bk.style.whiteSpace = 'pre-wrap';
  const fs = parseFloat(ta.style.fontSize) || 12; mctx.font = `${ta.style.fontStyle || 'normal'} ${ta.style.fontWeight || 'normal'} ${fs}px ${ta.style.fontFamily}`;
  bk.innerHTML = ''; const text = ta.value, st = lineStarts(text);
  text.split('\n').forEach((ln, i) => { if (i) bk.append('\n');
    for (const sg of richSegs(ln, st[i], colors, scr, a.color)){
      if (!sg.s){ const sp = document.createElement('span'); sp.style.color = sg.c; sp.textContent = sg.t; bk.append(sp); continue; }
      for (const ch of sg.t){ const sp = document.createElement('span'); sp.className = 'scr'; sp.style.color = sg.c; sp.textContent = ch;
        sp.style.width = mctx.measureText(ch).width + 'px'; sp.style.fontSize = (fs*SCR_K) + 'px'; sp.style.top = (SCR_DY[sg.s]*fs) + 'px'; bk.append(sp); } } });
  bk.append('\u200b');
}
function drawAnnots(id){
  const e = pageEls.get(id), p = pageById(id); if (!e || !p) return;
  const svg = e.svg; svg.innerHTML = '';
  if (marginsOn){ const M = marginBox(e.vp, zoom);   // v3.11: Seitenränder + Lochmarken (nur Anzeige)
    if (M.x1 - M.x0 > 40*M.s && M.y1 - M.y0 > 40*M.s){ el('rect', {x:M.x0, y:M.y0, width:M.x1-M.x0, height:M.y1-M.y0, class:'pgm'}, svg);
      for (const d of [-40, 40]){ const c = M.land ? [M.W/2 + d*M.s, 12*M.s] : [12*M.s, M.H/2 + d*M.s]; el('circle', {cx:c[0], cy:c[1], r:3*M.s, class:'hole'}, svg); } } }
  p.annots.forEach((a, i) => { const g = annotSvg(svg, a, e.vp, zoom, i); if (editing && editing.pid===id && editing.i===i) g.querySelector('.txt')?.setAttribute('visibility','hidden'); });
  search.hits.forEach((h, k) => { if (h.pid !== id) return;
    const pts = h.quad.map(q => V(e.vp, q)), xs = pts.map(q=>q[0]), ys = pts.map(q=>q[1]);
    el('rect', {x:Math.min(...xs), y:Math.min(...ys), width:Math.max(...xs)-Math.min(...xs), height:Math.max(...ys)-Math.min(...ys), class:'hit' + (k === search.cur ? ' cur' : '')}, svg); });
  if (multiActive() && multi.pid === id) multiDraw(svg, p, e);   // v3.25: Mehrfachauswahl, ohne Anfasser
  else if (selAnn && selAnn.pid === id && p.annots[selAnn.i]){
    const g = svg.querySelector(`g[data-i="${selAnn.i}"]`); const bb = annBox(p.annots[selAnn.i], e.vp, g);
    el('rect', {x:bb.x-3, y:bb.y-3, width:bb.w+6, height:bb.h+6, class:'selbox'}, svg);
    const sa = p.annots[selAnn.i];
    if (sa.t === 'table'){
      const T = tableGeom(sa, e.vp, zoom);
      T.xs.slice(1,-1).forEach((x, k) => { const l = el('line', {x1:x, y1:T.y, x2:x, y2:T.y+T.h, class:'colb'}, svg); l.dataset.colb = k+1; });
      T.ys.slice(1,-1).forEach((y, k) => { const l = el('line', {x1:T.x, y1:y, x2:T.x+T.w, y2:y, class:'rowb'}, svg); l.dataset.rowb = k+1; });
    }
    if (['rect','hl','img','table','field'].includes(sa.t)){
      const h = el('rect', {x:bb.x+bb.w-5, y:bb.y+bb.h-5, width:10, height:10, class:'handle'}, svg); h.dataset.handle = '1';
    }
    if (isLayText(sa)){   // v3.14: Dreh-Anfasser über dem Textfeld
      const cx = bb.x + bb.w/2, cy = bb.y - 18; el('line', {x1:cx, y1:bb.y - 3, x2:cx, y2:cy + 5, class:'rotl'}, svg);
      const h = el('circle', {cx, cy, r:5, class:'handle rot'}, svg); h.dataset.rot = '1';
      el('title', {}, h).textContent = 'Drehen (Umschalt = 15°-Schritte)';
    }
  }
  refreshThumb(id);
}
function annBox(a, vp, g){
  if (a.t==='rect'||a.t==='hl'||a.t==='table'||a.t==='field') return vRect(vp, a.p[0], a.p[1]);
  if (a.t==='img'){ const tl = V(vp,a.p[0]); return {x:tl[0], y:tl[1], w:a.iw*zoom, h:a.ih*zoom}; }
  if (a.t==='text' && g){ const t = g.querySelector('.txt').getBBox();
    if (!a.rot || a.math) return {x:t.x, y:t.y, w:t.width, h:t.height};
    // v3.14: gedrehter Text – Rahmen um die gedrehten Ecken
    const b = V(vp, a.p[0]), cs = [[t.x, t.y], [t.x + t.width, t.y], [t.x, t.y + t.height], [t.x + t.width, t.y + t.height]].map(c => rotPt(c, b, a.rot));
    const xs = cs.map(c => c[0]), ys = cs.map(c => c[1]); return {x:Math.min(...xs), y:Math.min(...ys), w:Math.max(...xs) - Math.min(...xs), h:Math.max(...ys) - Math.min(...ys)}; }
  if (g){ const b = g.getBBox(); return {x:b.x, y:b.y, w:b.width, h:b.height}; }
  return {x:0,y:0,w:0,h:0};
}

/* ---------- Stift-Menü: Stift / Textmarker / Radierer, Glättung, Formerkennung (v1.20) ---------- */
const penCfg = Object.assign({mode:'pen', shapes:true, smooth:1, hold:2},(() => { try { return JSON.parse(localStorage.getItem('pw-pen')) || {}; } catch(e){ return {}; } })());
function savePen(){ try { localStorage.setItem('pw-pen', JSON.stringify(penCfg)); } catch(e){} }
function penMsg(){
  return penCfg.mode === 'eraser' ? 'Radierer: Mit gedrückter Maustaste darüberfahren. Eigene Elemente werden gelöscht, Inhalte der Original-PDF werden in der Abdeckfarbe überdeckt. Strg+Z = rückgängig.'
    : (penCfg.mode === 'marker' ? 'Textmarker: ' : 'Stift: ') + 'Mit Stift oder Maus zeichnen – Finger/Handballen zeichnen nicht (ein Finger scrollt, zwei Finger zoomen).'
      + (penCfg.shapes ? ` Form gewünscht? Am Strichende ${String(penCfg.hold).replace('.', ',')} s still halten, dann loslassen.` : '');
}
function penUi(){
  $$('#inkProps [data-pen]').forEach(b => b.classList.toggle('on', b.dataset.pen === penCfg.mode));
  $('#penShapes').checked = !!penCfg.shapes; $('#penSmooth').value = String(penCfg.smooth);
  $('#penHold').value = String(penCfg.hold); $('#penHold').disabled = !penCfg.shapes || penCfg.mode === 'eraser';
  $('#penShapes').disabled = $('#penSmooth').disabled = penCfg.mode === 'eraser';
  document.body.classList.toggle('pen-eraser', penCfg.mode === 'eraser');
  // v3.13: Radierer-Optionen (Größe, Abdeckfarbe, Pipette) nur im Radierer-Modus
  $$('#inkProps .erase-opt').forEach(x => x.style.display = penCfg.mode === 'eraser' ? '' : 'none');
  $('#eraseW').value = String(penCfg.eraseW || 12); $('#eraseColor').value = penCfg.eraseColor || '#ffffff';
  $('#erasePick').classList.toggle('on', erasePicking);
}
$('#eraseW').onchange = e => { penCfg.eraseW = +e.target.value; savePen(); };
$('#eraseColor').oninput = e => { penCfg.eraseColor = e.target.value; savePen(); };
$('#erasePick').onclick = () => { erasePicking = !erasePicking; penUi(); if (erasePicking) msg('Pipette: auf die Seite klicken, um die Hintergrundfarbe für die Abdeckung zu übernehmen.'); };
$$('#inkProps [data-pen]').forEach(b => b.onclick = () => { penCfg.mode = b.dataset.pen; savePen(); penUi(); msg(penMsg()); });
$('#penShapes').onchange = e => { penCfg.shapes = e.target.checked; savePen(); penUi(); msg(penMsg()); };
$('#penHold').onchange = e => { penCfg.hold = +e.target.value; savePen(); msg(penMsg()); };
$('#penSmooth').onchange = e => { penCfg.smooth = +e.target.value; savePen(); };

// Geometrie-Helfer (Punkte als [x, y])
const pDist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
function segDist(p, a, b){ const dx = b[0]-a[0], dy = b[1]-a[1], l = dx*dx + dy*dy; let t = l ? ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy); }
function pathLen(ps){ let L = 0; for (let i = 1; i < ps.length; i++) L += pDist(ps[i-1], ps[i]); return L; }
function resamplePts(ps, n){
  const L = pathLen(ps); if (!L) return ps.slice();
  const step = L/(n-1), out = [ps[0]]; let acc = 0;
  for (let i = 1; i < ps.length; i++){
    let a = ps[i-1]; const b = ps[i]; let d = pDist(a, b);
    while (d > 0 && acc + d >= step && out.length < n){ const t = (step-acc)/d, q = [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])]; out.push(q); a = q; d = pDist(a, b); acc = 0; }
    acc += d;
  }
  while (out.length < n) out.push(ps[ps.length-1]);
  return out;
}
function rdp(ps, eps){
  if (ps.length < 3) return ps.slice();
  let mi = 0, md = 0; for (let i = 1; i < ps.length-1; i++){ const d = segDist(ps[i], ps[0], ps[ps.length-1]); if (d > md){ md = d; mi = i; } }
  if (md <= eps) return [ps[0], ps[ps.length-1]];
  return rdp(ps.slice(0, mi+1), eps).slice(0, -1).concat(rdp(ps.slice(mi), eps));
}
function cornerAngle(a, b, c){ const u = [a[0]-b[0], a[1]-b[1]], v = [c[0]-b[0], c[1]-b[1]], l = Math.hypot(...u) * Math.hypot(...v); return l ? Math.acos(Math.max(-1, Math.min(1, (u[0]*v[0] + u[1]*v[1]) / l))) * 180/Math.PI : 180; }
function polyDist(q, poly){ let m = Infinity; for (let i = 0; i < poly.length; i++) m = Math.min(m, segDist(q, poly[i], poly[(i+1) % poly.length])); return m; }
const DEG = Math.PI/180;
function snapDir(th, step, tol){ const s = Math.round(th/step)*step; return Math.abs(th - s) < tol ? s : th; }

// Formerkennung: liefert {kind, p, closed} oder null (dann bleibt der Freihand-Strich)
function recognizeShape(raw){
  if (raw.length < 5) return null;
  const L = pathLen(raw); if (L < 12) return null;            // zu klein (PDF-Punkte, ca. 4 mm)
  const s = raw[0], e = raw[raw.length-1], d = pDist(s, e);
  // 1) gerade Linie
  if (d > 0.8*L){
    let md = 0; for (const q of raw) md = Math.max(md, segDist(q, s, e));
    if (md < Math.max(1.5, 0.07*d)){
      const th = snapDir(Math.atan2(e[1]-s[1], e[0]-s[0]), 45*DEG, 6*DEG);
      const c = [(s[0]+e[0])/2, (s[1]+e[1])/2], h = d/2;
      return {kind:'Linie', closed:false, p:[[c[0]-h*Math.cos(th), c[1]-h*Math.sin(th)], [c[0]+h*Math.cos(th), c[1]+h*Math.sin(th)]]};
    }
  }
  // 2) v1.22: offener Winkel / Linienzug (2–5 gerade Schenkel), bleibt offen
  if (d > 0.12*L){ const o = recognizeOpenPolyline(raw, L); if (o || d > 0.22*L) return o; }
  // 3) geschlossene Formen: Anfang und Ende müssen nah beieinander liegen
  if (d > 0.22*L) return null;
  const R = resamplePts(raw, 120);
  let cx = 0, cy = 0; R.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= R.length; cy /= R.length;
  let sxx = 0, syy = 0, sxy = 0; R.forEach(q => { const x = q[0]-cx, y = q[1]-cy; sxx += x*x; syy += y*y; sxy += x*y; });
  // Ellipse: Hauptachsen aus der Streuung, Größe aus der Ausdehnung
  let th = 0.5*Math.atan2(2*sxy, sxx-syy);
  const rot = (q, t) => { const x = q[0]-cx, y = q[1]-cy; return [x*Math.cos(t) + y*Math.sin(t), -x*Math.sin(t) + y*Math.cos(t)]; };
  let us = R.map(q => rot(q, th)), u0 = Math.min(...us.map(q=>q[0])), u1 = Math.max(...us.map(q=>q[0])), v0 = Math.min(...us.map(q=>q[1])), v1 = Math.max(...us.map(q=>q[1]));
  let ea = (u1-u0)/2, eb = (v1-v0)/2; const du = (u0+u1)/2, dv = (v0+v1)/2;
  const ecx = cx + du*Math.cos(th) - dv*Math.sin(th), ecy = cy + du*Math.sin(th) + dv*Math.cos(th);
  let eErr = Infinity;
  if (ea > 1 && eb > 1){ eErr = 0; R.forEach(q => { const x = q[0]-ecx, y = q[1]-ecy, u = x*Math.cos(th) + y*Math.sin(th), v = -x*Math.sin(th) + y*Math.cos(th); eErr += Math.abs(Math.hypot(u/ea, v/eb) - 1); }); eErr = eErr / R.length * (ea+eb)/2; }
  // Vieleck: Ecken suchen (Start am weitesten vom Mittelpunkt entfernten Punkt = sicher eine Ecke)
  let k = 0, mx = 0; R.forEach((q, i) => { const dd = Math.hypot(q[0]-cx, q[1]-cy); if (dd > mx){ mx = dd; k = i; } });
  const loop = R.slice(k).concat(R.slice(0, k)); loop.push(loop[0]);
  let poly = rdp(loop, 0.035*L).slice(0, -1);
  for (let ch = true; ch && poly.length > 3;){ ch = false;
    for (let i = 0; i < poly.length; i++){ const a = poly[(i-1+poly.length) % poly.length], b = poly[i], c = poly[(i+1) % poly.length];
      if (cornerAngle(a, b, c) > 150 || pDist(a, b) < 0.07*L){ poly.splice(i, 1); ch = true; break; } } }
  let pErr = Infinity;
  if (poly.length === 3 || poly.length === 4){ pErr = 0; R.forEach(q => pErr += polyDist(q, poly)); pErr /= R.length; }
  const best = Math.min(eErr, pErr);
  if (!(best < 0.03*L)) return null;
  if (pErr <= eErr){
    if (poly.length === 3) return {kind:'Dreieck', closed:true, p:poly};
    const angs = poly.map((b, i) => cornerAngle(poly[(i+3)%4], b, poly[(i+1)%4]));
    if (angs.every(x => Math.abs(x-90) < 22)){
      // Rechteck: Ausrichtung aus den Kanten (modulo 90°), fast waagerecht = genau waagerecht
      let ax = 0, ay = 0; for (let i = 0; i < 4; i++){ const a = poly[i], b = poly[(i+1)%4], t = Math.atan2(b[1]-a[1], b[0]-a[0])*4, w = pDist(a, b); ax += Math.cos(t)*w; ay += Math.sin(t)*w; }
      const t = snapDir(Math.atan2(ay, ax)/4, 90*DEG, 8*DEG), c = Math.cos(t), sn = Math.sin(t);
      const rp = poly.map(q => [q[0]*c + q[1]*sn, -q[0]*sn + q[1]*c]);
      const xs = rp.map(q=>q[0]).sort((a,b)=>a-b), ys = rp.map(q=>q[1]).sort((a,b)=>a-b);
      const x0 = (xs[0]+xs[1])/2, x1 = (xs[2]+xs[3])/2, y0 = (ys[0]+ys[1])/2, y1 = (ys[2]+ys[3])/2;
      const sq = Math.abs((x1-x0) - (y1-y0)) < 0.08*Math.max(x1-x0, y1-y0);
      return {kind: sq ? 'Quadrat' : 'Rechteck', closed:true, p:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(q => [q[0]*c - q[1]*sn, q[0]*sn + q[1]*c])};
    }
    return {kind:'Viereck', closed:true, p:poly};
  }
  // Ellipse / Kreis
  let kind = 'Ellipse';
  if (Math.max(ea, eb) / Math.min(ea, eb) < 1.15){ ea = eb = (ea+eb)/2; th = 0; kind = 'Kreis'; }
  else th = snapDir(th, 90*DEG, 10*DEG);
  const pts = []; for (let i = 0; i < 72; i++){ const t = i/72*2*Math.PI, u = ea*Math.cos(t), v = eb*Math.sin(t); pts.push([ecx + u*Math.cos(th) - v*Math.sin(th), ecy + u*Math.sin(th) + v*Math.cos(th)]); }
  return {kind, closed:true, p:pts};
}
// v1.22: offener Linienzug. Schenkel per Ausgleichsgerade begradigen, Richtungen wie beim Linien-Werkzeug auf 45° einrasten,
// sonst den Winkel zum vorigen Schenkel auf 15°-Schritte (z. B. 90°, 60°, 30°). Ecken = Schnittpunkte benachbarter Schenkel.
function fitDir(g){ let cx = 0, cy = 0; g.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= g.length; cy /= g.length;
  let sxx = 0, syy = 0, sxy = 0; g.forEach(q => { const x = q[0]-cx, y = q[1]-cy; sxx += x*x; syy += y*y; sxy += x*y; }); return 0.5*Math.atan2(2*sxy, sxx-syy); }
function recognizeOpenPolyline(raw, L){
  const R = resamplePts(raw, 120);
  let poly = rdp(R, 0.03*L);
  for (let ch = true; ch && poly.length > 2;){ ch = false;
    for (let i = 1; i < poly.length-1; i++) if (cornerAngle(poly[i-1], poly[i], poly[i+1]) > 155){ poly.splice(i, 1); ch = true; break; }
    if (ch) continue;
    for (let i = 0; i < poly.length-1; i++) if (pDist(poly[i], poly[i+1]) < 0.08*L){ poly.splice(i === 0 ? 1 : i, 1); ch = true; break; }
  }
  const n = poly.length-1; if (n < 2 || n > 5) return null;
  // Punkte den Schenkeln zuordnen (eckennahe Punkte auslassen) und je Schenkel eine Gerade anpassen
  const groups = poly.slice(1).map(() => []);
  R.forEach(q => { let bj = 0, bd = Infinity; for (let j = 0; j < n; j++){ const dd = segDist(q, poly[j], poly[j+1]); if (dd < bd){ bd = dd; bj = j; } }
    for (let j = 1; j < n; j++) if (pDist(q, poly[j]) < 0.04*L) return; groups[bj].push(q); });
  const lines = []; let prev = null;
  for (let j = 0; j < n; j++){
    const a = poly[j], b = poly[j+1], g = groups[j].length >= 3 ? groups[j] : [a, b];
    let cx = 0, cy = 0; g.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= g.length; cy /= g.length;
    let sxx = 0, syy = 0, sxy = 0; g.forEach(q => { const x = q[0]-cx, y = q[1]-cy; sxx += x*x; syy += y*y; sxy += x*y; });
    let th = 0.5*Math.atan2(2*sxy, sxx-syy);
    if (Math.cos(th)*(b[0]-a[0]) + Math.sin(th)*(b[1]-a[1]) < 0) th += Math.PI;   // Richtung wie gezeichnet
    const s = snapDir(th, 45*DEG, 6*DEG);
    if (s !== th) th = s;
    else if (prev !== null){ let rel = th - prev; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); th = prev + snapDir(rel, 15*DEG, 5*DEG); }
    lines.push({c:[cx, cy], u:[Math.cos(th), Math.sin(th)]}); prev = th;
  }
  const proj = (q, l) => { const t = (q[0]-l.c[0])*l.u[0] + (q[1]-l.c[1])*l.u[1]; return [l.c[0]+t*l.u[0], l.c[1]+t*l.u[1]]; };
  const out = [proj(raw[0], lines[0])];
  for (let j = 0; j < n-1; j++){ const A = lines[j], B = lines[j+1], cr = A.u[0]*B.u[1] - A.u[1]*B.u[0];
    if (Math.abs(cr) < Math.sin(12*DEG)) return null;
    const t = ((B.c[0]-A.c[0])*B.u[1] - (B.c[1]-A.c[1])*B.u[0]) / cr; out.push([A.c[0]+t*A.u[0], A.c[1]+t*A.u[1]]); }
  out.push(proj(raw[raw.length-1], lines[n-1]));
  // Prüfen: Schenkel zeigen in Zeichenrichtung, sind nicht zu kurz, und der Strich liegt nah am Linienzug
  for (let j = 0; j < n; j++){ const v = [out[j+1][0]-out[j][0], out[j+1][1]-out[j][1]];
    const len = v[0]*lines[j].u[0] + v[1]*lines[j].u[1]; if (len < 0.05*L) return null;
    // jeder Schenkel muss für sich gerade sein (sonst ist es ein Bogen, der bleibt Freihand)
    for (const q of groups[j]) if (segDist(q, out[j], out[j+1]) > Math.max(1.5, 0.07*len)) return null;
    // … und darf sich nicht gleichmäßig krümmen: Richtung der ersten und zweiten Hälfte vergleichen
    const g = groups[j]; if (g.length >= 8){ const h = g.length >> 1, d1 = fitDir(g.slice(0, h)), d2 = fitDir(g.slice(h));
      if (Math.abs(Math.sin(d1 - d2)) > Math.sin(12*DEG)) return null; } }
  let err = 0, mx = 0; R.forEach(q => { let m = Infinity; for (let j = 0; j < n; j++) m = Math.min(m, segDist(q, out[j], out[j+1])); err += m; mx = Math.max(mx, m); });
  if (err/R.length > 0.025*L || mx > Math.max(2.5, 0.08*L)) return null;
  return {kind: n === 2 ? `Winkel (${Math.round(cornerAngle(out[0], out[1], out[2]))}°)` : `Linienzug (${n} Schenkel)`, closed:false, p:out};
}
function smoothPts(ps, lvl){
  if (!lvl || ps.length < 4) return ps;
  const r = lvl === 2 ? 3 : 1; let cur = ps;
  for (let it = 0; it < 2; it++) cur = cur.map((q, i) => { if (i === 0 || i === cur.length-1) return q; let x = 0, y = 0, n = 0;
    for (let j = Math.max(0, i-r); j <= Math.min(cur.length-1, i+r); j++){ x += cur[j][0]; y += cur[j][1]; n++; } return [x/n, y/n]; });
  return rdp(cur, lvl === 2 ? 0.2 : 0.1);
}
// v1.21: Form wird nur erkannt, wenn am Strichende still gehalten wurde (held = {raw, shape} aus der Halte-Erkennung).
// Beim Loslassen: erkannte Form übernehmen (Freihand-Strich bleibt als Rückgängig-Schritt) oder nur glätten.
function finishInk(a, alt, held){
  if (held && held.shape){ a.p = held.raw; delete a.closed; }
  const raw = a.p.slice(), r = held && held.shape && !alt ? held.shape : null;
  if (r){ undoStack.push(JSON.stringify(pages)); a.p = r.p; if (r.closed) a.closed = true;
    msg(`${r.kind} übernommen. Strg+Z holt den Freihand-Strich zurück.`); }
  else { if (penCfg.smooth) a.p = smoothPts(raw, penCfg.smooth); if (held && held.shape) msg('Freihand behalten (Alt beim Loslassen).'); }
  a.p = a.p.map(q => [Math.round(q[0]*100)/100, Math.round(q[1]*100)/100]);
}
// Halte-Erkennung während des Zeichnens: Stift/Maus bleibt hold-Sekunden fast still → Form als Vorschau zeigen
function inkHoldWatch(a, id, v0){
  const h = {anchor: v0, timer: 0, shape: null, raw: null, done: false};
  const fire = () => { if (h.done || h.shape) return;
    const r = recognizeShape(a.p);
    if (!r){ msg('Keine Form erkannt – einfach loslassen (bleibt Freihand) oder weiterzeichnen.'); return; }
    h.raw = a.p.slice(); h.shape = r; a.p = r.p; if (r.closed) a.closed = true; drawAnnots(id);
    msg(`${r.kind} erkannt – loslassen übernimmt die Form, Alt beim Loslassen = doch Freihand.`); };
  const arm = () => { clearTimeout(h.timer); h.timer = setTimeout(fire, penCfg.hold*1000); };
  h.move = v => { if (h.shape) return false;              // nach der Erkennung bleibt die Form stehen
    if (pDist(v, h.anchor) > 5){ h.anchor = v; arm(); } return true; };
  h.stop = () => { h.done = true; clearTimeout(h.timer); };
  arm(); return h;
}
// v3.13: Radierer für alles. Eigene Elemente (Striche, Texte, Formeln, Tabellen, Bilder …), die der Radierer berührt,
// werden gelöscht. Wo kein eigenes Element liegt, wird der Inhalt der Original-PDF mit einer deckenden Abdeckung
// in Hintergrundfarbe überdeckt (Freihand-Strich mit mask:true, Breite penCfg.eraseW). Beim Speichern wird die Abdeckung
// als Vektorfläche eingebrannt und Originaltext darunter aus dem Inhaltsstrom entfernt (nichts wird gerastert).
let erasePicking = false;   // Pipette: nächster Klick holt die Hintergrundfarbe von der Seite
function startErase(ev, id){
  const p = pageById(id), e = pageEls.get(id); let snapped = false, n = 0, last = null, mask = null, masked = false;
  const R = Math.max(2, (penCfg.eraseW || 12) * zoom / 2);   // Radius in Ansichtspixeln
  if (erasePicking){   // Pipette
    const v = vpt(ev, id), c = colorsFromCanvas(e.canvas, e.canvas.width / e.vp.width, {x:v[0]-3, y:v[1]-3, w:6, h:6});
    penCfg.eraseColor = c.bg; erasePicking = false; savePen(); penUi(); msg(`Abdeckfarbe ${c.bg} übernommen.`); return;
  }
  const once = () => { if (!snapped){ snap(); snapped = true; } };
  const hitAt = v => { let hit = false;
    for (let i = p.annots.length-1; i >= 0; i--){ const a = p.annots[i]; if (a.mask) continue;
      let h = false;
      if (a.t === 'ink'){ const pts = a.p.map(q => V(e.vp, q)); if (a.closed) pts.push(pts[0]);
        const tol = R + a.w*zoom/2; h = pts.length === 1 && pDist(v, pts[0]) <= tol;
        for (let k = 1; k < pts.length && !h; k++) if (segDist(v, pts[k-1], pts[k]) <= tol) h = true; }
      else { const g = e.svg.querySelector(`g.an[data-i="${i}"]`); let b; try { b = annBox(a, e.vp, g); } catch(_){ b = {x:0, y:0, w:0, h:0}; }
        h = b.w + b.h > 0 && v[0] >= b.x - R && v[0] <= b.x + b.w + R && v[1] >= b.y - R && v[1] <= b.y + b.h + R; }
      if (h){ once(); p.annots.splice(i, 1); n++; hit = true; } }
    return hit; };
  const cover = v => { once(); const q = P(e.vp, v);
    if (!mask){ mask = {t:'ink', p:[q], color: penCfg.eraseColor || '#ffffff', w: penCfg.eraseW || 12, mask:true}; p.annots.push(mask); }
    else mask.p.push(q);
    masked = true; };
  const sweep = v => { let hit = false; const steps = last ? Math.max(1, Math.ceil(pDist(last, v)/4)) : 1;
    for (let s = 1; s <= steps; s++){ const t = s/steps, q = last ? [last[0]+(v[0]-last[0])*t, last[1]+(v[1]-last[1])*t] : v;
      if (hitAt(q)){ hit = true; mask = null; }   // nach einem gelöschten Element beginnt eine neue Abdeckung
      else if (s === steps || !mask) cover(q); }
    last = v; selAnn = null; drawAnnots(id); };
  sweep(vpt(ev, id)); e.svg.setPointerCapture(ev.pointerId);
  const pid = ev.pointerId;
  e.svg.onpointermove = me => { if (me.pointerId === pid) sweep(vpt(me, id)); };
  e.svg.onpointerup = e.svg.onpointercancel = ue => { if (ue.pointerId !== pid) return; e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null; updateButtons();
    msg((n ? `${n} Element${n > 1 ? 'e' : ''} gelöscht. ` : '') + (masked ? 'Original abgedeckt. ' : '') + 'Strg+Z = rückgängig.'); };
}

/* ---------- v1.21 Handballen-Schutz: Finger im Freihand-Modus selbst auswerten ----------
   Im Freihand-Modus ist das Browser-Scrollen per Finger aus (touch-action:none), damit der Handballen nichts verschiebt.
   Stattdessen: 1 Finger = scrollen, 2 Finger = scrollen + zoomen. Ist der Stift in der Nähe (Hover) oder auf dem Display,
   werden Berührungen ignoriert; setzt der Stift während einer Finger-Geste auf, springt die Ansicht zurück. */
const touchNav = (() => {
  const view = $('#view'), pts = new Map(); let penSeen = 0, penDown = false, g = null;
  const now = () => performance.now();
  const penNear = () => penDown || now() - penSeen < 700;
  const center = () => { const a = [...pts.values()]; return [a.reduce((s, q) => s + q[0], 0)/a.length, a.reduce((s, q) => s + q[1], 0)/a.length]; };
  const spread = () => { const a = [...pts.values()]; return a.length > 1 ? Math.hypot(a[0][0]-a[1][0], a[0][1]-a[1][1]) : 0; };
  const begin = () => { g = {c: center(), d: spread(), sl: view.scrollLeft, st: view.scrollTop, sl0: g ? g.sl0 : view.scrollLeft, st0: g ? g.st0 : view.scrollTop, scale: g ? g.scale : 1, z: g ? g.z : null}; };
  const endZoom = () => { if (g && g.z && Math.abs(g.scale - 1) > 0.05){ const c = g.z; $('#pages').style.transform = ''; setZoom(zoom*g.scale, c); } else $('#pages').style.transform = ''; };
  const abort = () => { if (!g) return; $('#pages').style.transform = ''; view.scrollLeft = g.sl0; view.scrollTop = g.st0; g = null; pts.clear(); };
  // Stift beobachten (auch Hover, also bevor die Spitze das Display berührt)
  document.addEventListener('pointermove', e => { if (e.pointerType === 'pen') penSeen = now(); }, true);
  document.addEventListener('pointerover', e => { if (e.pointerType === 'pen') penSeen = now(); }, true);
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'pen'){ penSeen = now(); penDown = true; if (g) abort(); } }, true);
  const penUp = e => { if (e.pointerType === 'pen'){ penSeen = now(); penDown = false; } };
  document.addEventListener('pointerup', penUp, true); document.addEventListener('pointercancel', penUp, true);
  // Finger
  view.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || tool !== 'ink') return;
    if (penNear()){ abort(); return; }                  // Handballen beim Schreiben: ignorieren
    if (pts.size >= 2) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]); try { view.setPointerCapture(e.pointerId); } catch(_){}
    begin();
  });
  view.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' || !pts.has(e.pointerId) || !g) return;
    if (penNear()){ abort(); return; }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const c = center();
    view.scrollLeft = g.sl - (c[0] - g.c[0]); view.scrollTop = g.st - (c[1] - g.c[1]);
    if (pts.size === 2 && g.d > 20){            // Zoom: nur als Vorschau (CSS), echtes Neuzeichnen beim Loslassen
      const s = Math.max(ZMIN/zoom, Math.min(ZMAX/zoom, spread()/g.d * g.scale));
      g.z = c; g.cur = s; const r = view.getBoundingClientRect(), pg = $('#pages');
      pg.style.transformOrigin = `${c[0]-r.left+view.scrollLeft-pg.offsetLeft}px ${c[1]-r.top+view.scrollTop-pg.offsetTop}px`; pg.style.transform = `scale(${s})`;
    }
  });
  const up = e => {
    if (e.pointerType !== 'touch' || !pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (g && g.cur) g.scale = g.cur;
    if (pts.size === 0){ endZoom(); g = null; } else begin();   // ein Finger bleibt: ab hier normal weiterscrollen
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  return {penNear};
})();

