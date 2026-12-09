// ===== App: Anmerkungen zeichnen, Formel-Layout, Tabellen, Ränder, Aufzählung, Messen =====
/* ---------- Anmerkungen zeichnen (SVG) ---------- */
function V(vp, pt){ return vp.convertToViewportPoint(pt[0], pt[1]); }
function P(vp, v){ return vp.convertToPdfPoint(v[0], v[1]); }
function vRect(vp, a, b){ const p = V(vp,a), q = V(vp,b); return {x:Math.min(p[0],q[0]), y:Math.min(p[1],q[1]), w:Math.abs(p[0]-q[0]), h:Math.abs(p[1]-q[1])}; }
// v3.21: unsichtbare Klickbreite für Striche – mindestens 14 px, bei dicken Strichen 8 px mehr als sichtbar
function hitW(a, scale){ return Math.max(14, a.w*scale + 8); }
function el(tag, attrs, parent){ const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; }
function annotSvg(svg, a, vp, scale, idx){
  const g = el('g', {class:'an'}, svg); if (idx !== undefined) g.dataset.i = idx;
  if (a.t === 'rect' || a.t === 'hl'){
    const r = vRect(vp, a.p[0], a.p[1]);
    // v3.21: Innenfläche als eigene Klickfläche (Klasse „area“) – Objekte darunter bleiben anklickbar (siehe hitAnn)
    if (a.t === 'rect'){ el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, fill:'transparent', class:'area'}, g);
      el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, fill:'none', stroke:a.color, 'stroke-width':a.w*scale}, g);
      el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, fill:'none', stroke:'transparent', 'stroke-width':hitW(a, scale)}, g); }
    else if (a.t === 'hl') el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, fill:a.color, 'fill-opacity':0.35, style:'mix-blend-mode:multiply', class:'area'}, g);
  } else if (a.t === 'line'){
    const p = V(vp,a.p[0]), q = V(vp,a.p[1]);
    el('line', {x1:p[0], y1:p[1], x2:q[0], y2:q[1], stroke:a.color, 'stroke-width':a.w*scale, 'stroke-linecap':'round'}, g);
    el('line', {x1:p[0], y1:p[1], x2:q[0], y2:q[1], stroke:'transparent', 'stroke-width':hitW(a, scale), 'stroke-linecap':'round'}, g);
  } else if (a.t === 'ink'){
    const pts = a.p.map(pt => V(vp,pt).join(',')).join(' '), tag = a.closed ? 'polygon' : 'polyline';
    const at = {points:pts, fill:'none', stroke:a.color, 'stroke-width':a.w*scale, 'stroke-linecap':'round', 'stroke-linejoin':'round'};
    if (a.op){ at['stroke-opacity'] = a.op; at.style = 'mix-blend-mode:multiply'; }   // Textmarker
    el(tag, at, g);
    el(tag, {points:pts, fill:'none', stroke:'transparent', 'stroke-width':hitW(a, scale), 'stroke-linecap':'round', 'stroke-linejoin':'round'}, g);
  } else if (a.t === 'text' && a.math){
    const b = V(vp, a.p[0]), F = layFormula(a.text, a.size, screenMeas(a));
    el('rect', {x:b[0]-2, y:b[1] + F.top*scale - 2, width:Math.max(F.w*scale, 20) + 4, height:(F.bottom - F.top)*scale + 4, fill:'transparent', class:'txt'}, g);
    for (const o of F.ops){
      if (o.k === 't'){ const t = el('text', {x:b[0] + o.x*scale, y:b[1] + o.y*scale, fill:a.color, 'font-size':o.size*scale, 'font-family':famOf(a), 'font-weight':a.bold?'bold':'normal', 'font-style':a.ital?'italic':'normal', 'xml:space':'preserve'}, g); t.style.whiteSpace = 'pre'; t.textContent = o.s; }
      else el('line', {x1:b[0] + o.x1*scale, y1:b[1] + o.y1*scale, x2:b[0] + o.x2*scale, y2:b[1] + o.y2*scale, stroke:a.color, 'stroke-width':o.th*scale, 'stroke-linecap':'round'}, g);
    }
  } else if (a.t === 'text'){
    if (a.cover){ const r = vRect(vp, a.cover.p[0], a.cover.p[1]); el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, fill:a.cover.color, class:'cover'}, g); }
    // v3.14: gemeinsames Textlayout (weicher Umbruch, Listen, Teilformatierung, Drehung) – siehe textlayout.js
    const tx = svgText(g, a, vp, scale);
    // unsichtbare Klickfläche, damit auch Klicks zwischen den Buchstaben den Text treffen
    try { const bb = tx.getBBox(); if (bb.width || bb.height){ const r = el('rect', {x:bb.x-2, y:bb.y-2, width:bb.width+4, height:bb.height+4, fill:'transparent'}); if (tx.getAttribute('transform')) r.setAttribute('transform', tx.getAttribute('transform')); g.insertBefore(r, g.firstChild); } } catch(e){}
  } else if (a.t === 'table'){
    const T = tableGeom(a, vp, scale);
    if (a.head) el('rect', {x:T.x, y:T.y, width:T.w, height:T.rh[0], fill:'#e9ecef'}, g);
    el('rect', {x:T.x, y:T.y, width:T.w, height:T.h, fill:'transparent', stroke:a.color, 'stroke-width':a.w*scale}, g);
    T.xs.slice(1,-1).forEach(x => el('line', {x1:x, y1:T.y, x2:x, y2:T.y+T.h, stroke:a.color, 'stroke-width':a.w*scale}, g));
    T.ys.slice(1,-1).forEach(y => el('line', {x1:T.x, y1:y, x2:T.x+T.w, y2:y, stroke:a.color, 'stroke-width':a.w*scale}, g));
    const fs = a.size*scale;
    a.cells.forEach((row, r) => row.forEach((txt, c) => {
      if (!txt || (editing && editing.cell && editing.cell[0]===r && editing.cell[1]===c && idx!==undefined && editing.i===idx)) return;
      const tx = el('text', {fill:a.color, 'font-size':fs, 'font-family':famOf(a), 'font-weight': a.head && r===0 ? 'bold':'normal', 'xml:space':'preserve'}, g);
      tx.style.whiteSpace = 'pre';
      const lines = wrapCell(a, T, r, c, fs), top = cellTextTop(T, r), sc = cellScr(a, r, c);
      lines.forEach(({t: ln, s, ind}, i) => { const y = top + ASC*fs + i*LH*fs, ts = el('tspan', {x:T.xs[c] + T.pad + ind, y}, tx);
        if (sc && ln) svgSegs(ts, richSegs(ln, s, null, sc, a.color), y, fs); else ts.textContent = ln || ' '; });
    }));
  } else if (a.t === 'measure'){
    const M = measureGeom(a, vp, scale);
    const st = {stroke:a.color, 'stroke-width':Math.max(0.5, a.w)*scale, 'stroke-linecap':'round'};
    el('line', {x1:M.a[0], y1:M.a[1], x2:M.b[0], y2:M.b[1], ...st}, g);
    M.ticks.forEach(t => el('line', {x1:t[0][0], y1:t[0][1], x2:t[1][0], y2:t[1][1], ...st}, g));
    el('line', {x1:M.a[0], y1:M.a[1], x2:M.b[0], y2:M.b[1], stroke:'transparent', 'stroke-width':10}, g);
    el('rect', {x:M.lx - M.lw/2 - 2*scale, y:M.ly - M.fs*0.95, width:M.lw + 4*scale, height:M.fs*1.25, fill:'#ffffff', 'fill-opacity':0.85, rx:2*scale}, g);
    const tx = el('text', {x:M.lx, y:M.ly, fill:a.color, 'font-size':M.fs, 'font-family':CSSFAM.sans, 'text-anchor':'middle', 'font-weight':'bold'}, g); tx.textContent = M.label;
  } else if (a.t === 'angle'){
    const G = angleGeom(a, vp, scale), st = {stroke:a.color, 'stroke-width':Math.max(0.5, a.w)*scale, 'stroke-linecap':'round', fill:'none'};
    el('polyline', {points:[G.a, G.v, G.b].map(q => q.join(',')).join(' '), ...st, 'stroke-linejoin':'round'}, g);
    el('polyline', {points:G.arc.map(q => q.join(',')).join(' '), ...st}, g);
    el('polyline', {points:[G.a, G.v, G.b].map(q => q.join(',')).join(' '), stroke:'transparent', 'stroke-width':10, fill:'none'}, g);
    el('rect', {x:G.lx - G.lw/2 - 2*scale, y:G.ly - G.fs*0.95, width:G.lw + 4*scale, height:G.fs*1.25, fill:'#ffffff', 'fill-opacity':0.85, rx:2*scale}, g);
    const tx = el('text', {x:G.lx, y:G.ly, fill:a.color, 'font-size':G.fs, 'font-family':CSSFAM.sans, 'text-anchor':'middle', 'font-weight':'bold'}, g); tx.textContent = G.label;
  } else if (a.t === 'img'){
    const tl = V(vp, a.p[0]);
    el('image', {href:store[a.img], x:tl[0], y:tl[1], width:a.iw*scale, height:a.ih*scale, preserveAspectRatio:'none'}, g);
  } else if (a.t === 'area' || a.t === 'count') measureExtraSvg(g, a, vp, scale);   // v3.28: messen-flaeche.js
  else if (a.t === 'field') fieldSvg(g, a, vp, scale);   // v3.28: formularfelder.js
  return g;
}
/* ---------- Formeln: Bruch und Wurzel ---------- */
// v1.26: Zahl + Einheit („230 V“, „1,5 kΩ“, „56 m/(Ω·mm²)“, „2,5 mm^2“) ist eine Größe und kommt als Ganzes
// in Zähler bzw. Nenner – vorher wurde „230 V / 120 A“ als 230 [V/120] A gezeigt.
const MATH_UNIT = /^[\p{L}°%‰][\p{L}\p{N}°%‰²³⁰-⁹⁻·⋅]*$/u, MATH_NOUNIT = /^(sin|cos|tan|sqrt|wurzel|ln|log|lg|exp|abs|pi|π|von|bis|und|oder|mit|für)$/i;
const MATH_SUPS = /^[²³¹⁰⁴-⁹⁺⁻₀-₉]+$/;
function parseMath(src){
  const s = [...src]; let i = 0, noQ = 0;
  const strip = n => n && n.t === 'grp' ? n.r : n && n.t === 'multi' ? {t:'row', items:n.items} : (n || {t:'row', items:[]});
  // nach einer Zahl: folgt „ Einheit“? Dann Zahl und Einheit zu einer Größe zusammenfassen
  function qty(tok){
    if (noQ) return null;
    const m = tok.match(/^(.*?)((?:^[-−+±])?\d[\d.,]*)$/); if (!m) return null;
    let j = i; if (s[j] !== ' ') return null; while (s[j] === ' ') j++;
    const u0 = j; while (j < s.length && !'()/√ _^'.includes(s[j])) j++;
    const u = s.slice(u0, j).join(''); if (!u || !MATH_UNIT.test(u) || MATH_NOUNIT.test(u)) return null;
    i = j; const uItems = [{t:'txt', s:u}];
    while ((s[i] === '^' || s[i] === '_') && i+1 < s.length && s[i+1] !== ' ') uItems.push(primary());   // mm^2
    let unit = uItems.length > 1 ? {t:'row', items:uItems} : uItems[0];
    if (s[i] === '/' && i+1 < s.length && (s[i+1] === '(' || /[\p{L}°%]/u.test(s[i+1]))){   // zusammengesetzt: m/(Ω·mm²), Ω·mm²/m
      i++; unit = {t:'frac', num: unit.t === 'row' ? unit : {t:'row', items:[unit]}, den: strip(primary())}; }
    const q = {t:'row', items:[{t:'txt', s:m[2]}, {t:'txt', s:' '}, unit]};
    return m[1] ? {t:'multi', items:[{t:'txt', s:m[1]}, q]} : q;
  }
  // Hochzahl/Index hinter Klammer oder Größe gehört mit in Zähler/Nenner: (2 mm)² / 4
  const isAttach = n => n && (n.t === 'sup' || n.t === 'sub' || (n.t === 'txt' && MATH_SUPS.test(n.s)));
  function primary(){
    const c = s[i];
    if (c === '('){ i++; const r = row(true); if (s[i] === ')') i++; return {t:'grp', r}; }
    if (c === '√'){ i++; while (s[i] === ' ') i++; if (i >= s.length) return {t:'sqrt', arg:{t:'row', items:[]}}; noQ++; const arg = strip(primary()); noQ--; return {t:'sqrt', arg}; }
    if (c === ' '){ const st = i; while (s[i] === ' ') i++; return {t:'txt', s: s.slice(st, i).join('')}; }
    if ((c === '_' || c === '^') && i+1 < s.length && s[i+1] !== ' '){ i++; noQ++; const arg = strip(primary()); noQ--; return {t: c === '_' ? 'sub' : 'sup', arg}; }
    if (c === ')' || c === '/' || c === '_' || c === '^'){ i++; return {t:'txt', s: c}; }
    const st = i; while (i < s.length && !'()/√ _^'.includes(s[i])) i++;
    const tok = s.slice(st, i).join(''); return qty(tok) || {t:'txt', s: tok};
  }
  function row(inGroup){
    const items = [];
    const push = n => { if (n.t === 'multi') items.push(...n.items); else items.push(n); };
    while (i < s.length){
      const c = s[i]; if (c === ')' && inGroup) break;
      if (c === '/'){
        // Bruch: linker Ausdruck wird Zähler, rechter Nenner (Leerzeichen um / werden ignoriert)
        while (items.length && items[items.length-1].t === 'txt' && /^\s+$/.test(items[items.length-1].s)) items.pop();
        if (!items.length){ i++; items.push({t:'txt', s:'/'}); continue; }
        let num = items.pop();
        const isSp = n => n && n.t === 'txt' && /^\s+$/.test(n.s);
        // „10^3 V / 2 A“: Einheit hinter einer Zehnerpotenz
        if (num.t === 'txt' && MATH_UNIT.test(num.s) && !MATH_NOUNIT.test(num.s) && items.length >= 2 && isSp(items[items.length-1]) && items[items.length-2].t === 'sup'){
          const sp = items.pop(), ex = items.pop(), parts = [ex, sp, num];
          if (items.length && !isSp(items[items.length-1])) parts.unshift(items.pop());
          num = {t:'row', items:parts}; }
        else if (isAttach(num) && items.length && !isSp(items[items.length-1])) num = {t:'row', items:[items.pop(), num]};
        i++; while (s[i] === ' ') i++;
        let den = i < s.length && s[i] !== ')' ? primary() : {t:'row', items:[]};
        if (den.t === 'multi') den = {t:'row', items:den.items};
        // Hochzahl direkt hinter dem Nenner gehört dazu: 4 / (2 mm)²
        const extra = [];
        for (;;){
          if ((s[i] === '^' || s[i] === '_') && i+1 < s.length && s[i+1] !== ' ') extra.push(primary());
          else if (i < s.length && MATH_SUPS.test(s[i])){ const st = i; while (i < s.length && MATH_SUPS.test(s[i])) i++; extra.push({t:'txt', s:s.slice(st, i).join('')}); }
          else break;
        }
        if (extra.length) den = {t:'row', items:[den, ...extra]};
        items.push({t:'frac', num: strip(num), den: strip(den)}); continue;
      }
      push(primary());
    }
    return {t:'row', items};
  }
  return row(false);
}
// Layout in Punkt (y nach unten, Grundlinie bei 0). meas(text, size) liefert die Breite.
function layMath(n, size, meas, depth = 0){
  if (n.t === 'txt'){ return {w: meas(n.s, size), asc: 0.74*size, dsc: 0.22*size, ops: [{k:'t', x:0, y:0, s:n.s, size}]}; }
  if (n.t === 'row' || n.t === 'grp'){
    const parts = n.t === 'grp' ? [{t:'txt', s:'('}, ...n.r.items, {t:'txt', s:')'}] : n.items;
    let x = 0, asc = 0.74*size, dsc = 0.22*size; const ops = [];
    if (!parts.length) return {w: 0.4*size, asc, dsc, ops};
    for (const it of parts){ const L = layMath(it, size, meas, depth); L.ops.forEach(o => ops.push(o.k === 't' ? {...o, x:o.x + x} : {...o, x1:o.x1 + x, x2:o.x2 + x})); x += L.w; asc = Math.max(asc, L.asc); dsc = Math.max(dsc, L.dsc); }
    return {w:x, asc, dsc, ops};
  }
  if (n.t === 'frac'){
    const s2 = Math.max(size*0.62, size*(depth ? 0.82 : 0.9));
    const N = layMath(n.num, s2, meas, depth+1), D = layMath(n.den, s2, meas, depth+1);
    const pad = 0.12*size, w = Math.max(N.w, D.w) + 2*pad, axis = -0.27*size, gap = 0.14*size, th = Math.max(0.4, 0.055*size);
    const ny = axis - th/2 - gap - N.dsc, dy = axis + th/2 + gap + D.asc;
    const ops = [];
    N.ops.forEach(o => ops.push(o.k === 't' ? {...o, x:o.x + (w-N.w)/2, y:o.y + ny} : {...o, x1:o.x1 + (w-N.w)/2, x2:o.x2 + (w-N.w)/2, y1:o.y1 + ny, y2:o.y2 + ny}));
    D.ops.forEach(o => ops.push(o.k === 't' ? {...o, x:o.x + (w-D.w)/2, y:o.y + dy} : {...o, x1:o.x1 + (w-D.w)/2, x2:o.x2 + (w-D.w)/2, y1:o.y1 + dy, y2:o.y2 + dy}));
    ops.push({k:'l', x1:pad*0.4, y1:axis, x2:w - pad*0.4, y2:axis, th});
    return {w: w + 0.08*size, asc: -(ny - N.asc), dsc: dy + D.dsc, ops};
  }
  if (n.t === 'sub' || n.t === 'sup'){
    const s2 = size*0.7, A = layMath(n.arg, s2, meas, depth+1), dy = n.t === 'sub' ? 0.22*size : -0.42*size;
    const ops = A.ops.map(o => o.k === 't' ? {...o, x:o.x + 0.03*size, y:o.y + dy} : {...o, x1:o.x1 + 0.03*size, x2:o.x2 + 0.03*size, y1:o.y1 + dy, y2:o.y2 + dy});
    return {w: A.w + 0.06*size, asc: Math.max(0.74*size, A.asc - dy), dsc: Math.max(0.22*size, A.dsc + dy), ops};
  }
  if (n.t === 'sqrt'){
    const A = layMath(n.arg, size, meas, depth), gap = 0.12*size, th = Math.max(0.4, 0.055*size);
    const top = -(A.asc + gap), bot = A.dsc, hw = 0.5*size, h = bot - top;
    const ops = [];
    A.ops.forEach(o => ops.push(o.k === 't' ? {...o, x:o.x + hw + 0.06*size} : {...o, x1:o.x1 + hw + 0.06*size, x2:o.x2 + hw + 0.06*size}));
    const p1 = [0.03*size, top + h*0.62], p2 = [0.16*size, top + h*0.55], p3 = [0.3*size, bot], p4 = [hw, top], p5 = [hw + 0.06*size + A.w + 0.08*size, top];
    ops.push({k:'l', x1:p1[0], y1:p1[1], x2:p2[0], y2:p2[1], th:th*0.8}, {k:'l', x1:p2[0], y1:p2[1], x2:p3[0], y2:p3[1], th:th*1.6}, {k:'l', x1:p3[0], y1:p3[1], x2:p4[0], y2:p4[1], th}, {k:'l', x1:p4[0], y1:p4[1], x2:p5[0], y2:p5[1], th});
    return {w: p5[0] + 0.1*size, asc: -top + th, dsc: bot + 0.04*size, ops};
  }
  return {w:0, asc:0, dsc:0, ops:[]};
}
// ganzer Formeltext (mehrere Zeilen) -> Ops relativ zur ersten Grundlinie
function layFormula(text, size, meas){
  const ops = []; let y = 0, w = 0, top = 0, bottom = 0;
  (text || ' ').split('\n').forEach((ln, i) => {
    const L = layMath(parseMath(ln || ' '), size, meas);
    if (i) y += L.asc + 0.3*size;
    L.ops.forEach(o => ops.push(o.k === 't' ? {...o, y:o.y + y} : {...o, y1:o.y1 + y, y2:o.y2 + y}));
    if (!i) top = -L.asc; bottom = y + L.dsc; w = Math.max(w, L.w); y += L.dsc;
  });
  return {ops, w, top, bottom};
}
function screenMeas(a){ return (t, size) => { mctx.font = `${a.ital?'italic ':''}${a.bold?'bold ':''}${size}px ${famOf(a)}`; return mctx.measureText(t).width; }; }

/* ---------- Tabellen ---------- */
function tableGeom(a, vp, scale){
  const r = vRect(vp, a.p[0], a.p[1]);
  const cw = a.colW || Array(a.cols).fill(1/a.cols), rhF = a.rowH || Array(a.rows).fill(1/a.rows);
  const xs = [r.x]; cw.forEach(f => xs.push(xs[xs.length-1] + f*r.w));
  const ys = [r.y]; rhF.forEach(f => ys.push(ys[ys.length-1] + f*r.h));
  return {x:r.x, y:r.y, w:r.w, h:r.h, xs, ys, rh: rhF.map(f => f*r.h), pad: 3*scale};
}
// Oberkante der ersten Textzeile in einer Zelle (v3.10: oben links, nur Innenabstand)
function cellTextTop(T, r){ return T.ys[r] + T.pad; }
// v3.10: Zellentext am rechten Zellrand umbrechen (zwischen Wörtern, sehr lange Wörter notfalls mittendrin).
// Liefert die sichtbaren Zeilen {t, s}; s = Startindex im Zelltext (für Hoch-/Tiefstellung).
function wrapCell(a, T, r, c, fs){
  const txt = a.cells[r][c] || '', maxW = Math.max(fs, T.xs[c+1] - T.xs[c] - 2*T.pad);
  mctx.font = `${a.head && r===0 ? 'bold' : 'normal'} ${fs}px ${famOf(a)}`; const meas = s => mctx.measureText(s).width;
  const out = []; let o = 0;
  for (const ln of txt.split('\n')){
    if (!ln.length) out.push({t:'', s:o});
    // v3.11: Aufzählungspunkt – umgebrochene Folgezeilen hängend eingerückt (unter dem Text, nicht unter dem Punkt)
    const lm = /^( *)(• |\d+\. )/.exec(ln), ind = lm ? meas(lm[0]) : 0;   // v3.14: auch Nummern und Ebenen
    let s = 0;
    while (s < ln.length){
      const k = s ? ind : 0, e = s ? breakLine(ln, maxW - k, meas, s) : breakLine(ln, maxW, meas, 0);
      out.push({t: ln.slice(s, e).replace(/ +$/, ''), s: o + s, ind: k}); s = e;
    }
    o += ln.length + 1;
  }
  return out;
}
/* ---------- v3.11: Seitenränder und Aufzählung ----------
   Ränder nach DIN 5008: links 25 mm (Heftrand mit Lochmarken nach ISO 838), sonst 20 mm.
   Im Querformat liegt der Heftrand oben. Die Ränder werden nur angezeigt (nicht gedruckt) und begrenzen neue Texte und Tabellen. */
let marginsOn = true;
const MMPT = 72 / 25.4;
function marginBox(vp, scale){
  const W = vp.width, H = vp.height, s = scale * MMPT, land = W > H;
  return {x0:(land ? 20 : 25)*s, y0:(land ? 25 : 20)*s, x1:W - 20*s, y1:H - 20*s, land, W, H, s};
}
// Neue Elemente in den Rand-Rahmen schieben (v = Ansichtspunkt, w/h = Mindestplatz rechts/unten)
function clampV(id, v, w = 0, h = 0){
  if (!marginsOn) return v; const M = marginBox(pageEls.get(id).vp, zoom);
  return [Math.max(M.x0, Math.min(M.x1 - w, v[0])), Math.max(M.y0, Math.min(M.y1 - h, v[1]))];
}
// Ende (exklusiv) des ersten Stücks ab s, das in maxW passt; trennt bevorzugt am Leerzeichen.
// Punkt „• “ und Einrückung am Zeilenanfang zählen nicht als Trennstelle.
function breakLine(ln, maxW, meas, s = 0){
  if (meas(ln.slice(s)) <= maxW) return ln.length;
  const pre = s ? 0 : ((ln.match(/^(?:• | +)/) || [''])[0].length);
  let lo = s + 1, hi = ln.length;
  while (lo < hi){ const m = (lo + hi + 1) >> 1; if (meas(ln.slice(s, m)) <= maxW) lo = m; else hi = m - 1; }
  lo = Math.max(lo, s + pre + 1);
  const sp = ln.lastIndexOf(' ', lo); return sp > s + pre ? sp + 1 : lo;
}
// Listen (Punkte/Nummern): siehe listen.js
// Text beim Tippen am rechten Seitenrand umbrechen (echter Zeilenumbruch, in Aufzählungen eingerückt)
function wrapTextLive(ta, a, p){
  if (!marginsOn || a.math || a.cover || a.lineKey !== undefined) return;
  const v1 = vpOf(p, 1), M = marginBox(v1, 1), maxW = M.x1 - V(v1, a.p[0])[0]; if (maxW < a.size * 2) return;
  mctx.font = `${a.ital ? 'italic ' : ''}${a.bold ? 'bold ' : ''}${a.size}px ${famOf(a)}`; const meas = x => mctx.measureText(x).width;
  let s = ta.value, caret = ta.selectionStart, pos = 0, changed = false, guard = 0;
  while (pos <= s.length && guard++ < 5000){
    const n = s.indexOf('\n', pos), end = n < 0 ? s.length : n, ln = s.slice(pos, end), e = breakLine(ln, maxW, meas);
    if (e >= ln.length){ pos = end + 1; continue; }
    const at = pos + e, sp = s[at - 1] === ' ', cut = sp ? at - 1 : at, ins = '\n' + (listLine(s, pos) ? '  ' : '');
    s = s.slice(0, cut) + ins + s.slice(sp ? at : cut);
    if (caret > cut) caret += ins.length - (sp ? 1 : 0);
    changed = true; pos = cut + 1;
  }
  if (changed){ ta.value = s; ta.setSelectionRange(caret, caret); }
}
// v3.10: Zeilen wachsen nach unten mit, wenn der umgebrochene Text nicht mehr hineinpasst. true = Tabelle geändert.
// v3.15: … und schrumpfen wieder, wenn Text gelöscht wird – aber nie unter die Mindesthöhe a.rowMin (siehe tabellen.js)
function fitTableRows(p, a){
  const v1 = vpOf(p, 1), R0 = vRect(v1, a.p[0], a.p[1]), T = tableGeom(a, v1, 1), rmin = rowMinOf(a, T);
  const hs = a.cells.map((row, r) => { let need = 0;
    row.forEach((txt, c) => { if (!txt) return; const n = wrapCell(a, T, r, c, a.size).length; need = Math.max(need, 2*T.pad + (n-1)*LH*a.size + a.size); });
    return Math.max(rmin[r] || 0, need); });
  if (hs.every((h, r) => Math.abs(h - T.rh[r]) < 0.01)) return false;
  const H = hs.reduce((x, y) => x + y, 0);
  a.rowH = hs.map(h => h / H); a.p = [P(v1, [R0.x, R0.y]), P(v1, [R0.x + R0.w, R0.y + H])];
  return true;
}
function cellAt(a, vp, v){
  const T = tableGeom(a, vp, zoom); let r = -1, c = -1;
  for (let k=0; k<a.rows; k++) if (v[1] >= T.ys[k] && v[1] <= T.ys[k+1]) r = k;
  for (let k=0; k<a.cols; k++) if (v[0] >= T.xs[k] && v[0] <= T.xs[k+1]) c = k;
  return r >= 0 && c >= 0 ? [r, c] : null;
}
function askTable(){
  return new Promise(res => { const d = $('#dTable');
    $('#tOk').onclick = () => { d.close(); res({rows: Math.max(1, Math.min(60, +$('#tRows').value|0)), cols: Math.max(1, Math.min(20, +$('#tCols').value|0)), head: $('#tHead').checked}); };
    $('#tCancel').onclick = () => { d.close(); res(null); };
    d.oncancel = () => res(null);
    d.showModal(); $('#tRows').focus(); $('#tRows').select(); });
}
/* ---------- Messen ---------- */
// Jede Messung merkt sich ihren Maßstab (sc) und ihre Einheit (un). So bleiben Messungen auf anderen Seiten/Plänen
// korrekt, wenn der Maßstab für die aktuelle Seite geändert wird.
const measureCfg = {scale: 1, unit: 'cm'};
function fmtLen(pt, a){
  const sc = a?.sc ?? measureCfg.scale, un = a?.un ?? measureCfg.unit;
  const mm = pt * 25.4 / 72 * sc;
  const v = un === 'mm' ? mm : un === 'cm' ? mm/10 : mm/1000;
  const dec = un === 'mm' ? 1 : un === 'cm' ? 2 : 3;
  return v.toLocaleString('de-DE', {minimumFractionDigits:dec, maximumFractionDigits:dec}) + ' ' + un;
}
function showMeasureCfg(sc, un){
  const sel = $('#mScale'); let o = [...sel.options].find(o => Math.abs(+o.value - sc) < 1e-9);
  if (!o){ o = sel.querySelector('option[data-custom]'); if (!o){ o = document.createElement('option'); o.dataset.custom = '1'; sel.append(o); }
    o.value = String(sc); o.textContent = '1:' + sc.toLocaleString('de-DE', {maximumFractionDigits:2}) + ' (kalibriert)'; }
  sel.value = o.value; $('#mUnit').value = un; measureCfg.scale = sc; measureCfg.unit = un;
}
// neuen Maßstab übernehmen: für das gewählte Maß – sonst für alle Maße der aktuellen Seite – und für alle neuen Maße
function applyMeasureCfg(){
  const sel = selAnn && pageById(selAnn.pid)?.annots[selAnn.i];
  const isM = a => a.t === 'measure' || a.t === 'area';   // v3.28: Flächen haben ebenfalls einen Maßstab
  const list = sel && isM(sel) ? [sel] : (pageById(curId)?.annots || []).filter(isM);
  if (list.some(a => a.sc !== measureCfg.scale || a.un !== measureCfg.unit)){ snap(); list.forEach(a => { a.sc = measureCfg.scale; a.un = measureCfg.unit; }); }
  refreshMeasures();
  return list.length;
}
function measureGeom(a, vp, scale){
  const A = V(vp, a.p[0]), B = V(vp, a.p[1]);
  const dx = B[0]-A[0], dy = B[1]-A[1], L = Math.hypot(dx, dy) || 1, nx = -dy/L, ny = dx/L, t = 5*scale;
  const label = fmtLen(Math.hypot(a.p[1][0]-a.p[0][0], a.p[1][1]-a.p[0][1]), a);
  const fs = 9*scale; mctx.font = `bold ${fs}px ${CSSFAM.sans}`; const lw = mctx.measureText(label).width;
  // Beschriftung über der Linie (auf der Seite, die in der Ansicht oben liegt)
  const up = ny > 0 ? -1 : 1, off = 4*scale + fs*0.3;
  const lx = (A[0]+B[0])/2 + nx*up*off*(Math.abs(ny) < 0.2 ? 3 : 1), ly = (A[1]+B[1])/2 + ny*up*off;
  return {a:A, b:B, ticks:[[[A[0]-nx*t, A[1]-ny*t],[A[0]+nx*t, A[1]+ny*t]], [[B[0]-nx*t, B[1]-ny*t],[B[0]+nx*t, B[1]+ny*t]]], label, fs, lw, lx, ly};
}
function refreshMeasures(){ pages.forEach(p => { if (p.annots.some(a => a.t === 'measure' || a.t === 'area')) drawAnnots(p.id); }); }
const cfgMsg = n => msg(`Maßstab 1:${measureCfg.scale.toLocaleString('de-DE', {maximumFractionDigits:2})}, ${measureCfg.unit} – gilt für neue Messungen` + (n ? ` und ${n === 1 && selAnn ? 'das gewählte Maß' : 'die ' + n + ' Maß(e) auf dieser Seite'}.` : '.'));
$('#mScale').onchange = e => { measureCfg.scale = +e.target.value; cfgMsg(applyMeasureCfg()); };
$('#mUnit').onchange = e => { measureCfg.unit = e.target.value; cfgMsg(applyMeasureCfg()); };
let calibrating = false, pendingFormula = null;
$('#mModeDist').onclick = () => setTool('measure'); $('#mModeAng').onclick = () => setTool('angle');
$('#mCal').onclick = () => { setTool('measure'); calibrating = true; msg('Kalibrieren: Ziehe eine Linie über eine Strecke, deren echte Länge du kennst (z. B. eine Bemaßung im Plan).'); };
function finishCalibration(a){
  calibrating = false;
  const pt = Math.hypot(a.p[1][0]-a.p[0][0], a.p[1][1]-a.p[0][1]), paperMm = pt * 25.4 / 72;
  const ans = prompt('Wie lang ist diese Strecke in Wirklichkeit?\nBeispiele: 5 m, 250 cm, 1200 mm', '');
  if (!ans) return;
  const m = ans.trim().replace(/\s+/g, ' ').replace(',', '.').match(/^(\d+(?:\.\d+)?|\.\d+)\s*(mm|cm|m)?$/i);
  if (!m || !(+m[1] > 0)){ alert('Bitte eine Zahl mit Einheit eingeben, z. B. „5 m“.'); return; }
  const unit = (m[2] || measureCfg.unit).toLowerCase(), realMm = +m[1] * (unit === 'm' ? 1000 : unit === 'cm' ? 10 : 1);
  showMeasureCfg(realMm / paperMm, unit);
  // gilt für die Kalibrierlinie und alle Maße auf derselben Seite (ohne Rückgängig-Eintrag: die Linie selbst ist schon einer)
  const pg = pages.find(p => p.annots.includes(a)); (pg ? pg.annots : [a]).forEach(m => { if (m.t === 'measure' || m.t === 'area'){ m.sc = measureCfg.scale; m.un = measureCfg.unit; } });
  refreshMeasures(); msg(`Kalibriert: Maßstab 1:${measureCfg.scale.toLocaleString('de-DE', {maximumFractionDigits:2})} – gilt für diese Seite und alle neuen Messungen.`);
}

