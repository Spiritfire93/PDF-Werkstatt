// ===== v3.14: Textlayout – weicher Umbruch, Listen, Teilformatierung, Drehen =====
/* Ein gemeinsames Layout für Textfelder (nicht Formeln) – Ansicht (SVG), Editor und gespeicherte PDF nutzen dasselbe:
   - a.wrapW (pt): weicher Umbruch bei dieser Breite (neue Texte: bis zum rechten DIN-5008-Rand). Der Text selbst
     enthält nur echte Absätze (\n); umgebrochen wird bei jedem Zeichnen neu, eingefügter Text fließt also nach.
   - Listen: Absatz beginnt mit „• “ oder „1. “ (davor je Ebene zwei Leerzeichen). Umgebrochene Zeilen und Folgezeilen
     (Absatz mit Leerzeichen am Anfang direkt nach einem Punkt, Strg+Enter) stehen genau unter dem Text des Punktes.
   - Zeichenformat je Zeichen: a.colors (Farbe), a.scr (hoch/tief), a.cb (fett), a.ci (kursiv), a.cu (unterstrichen),
     a.cz (Größe in pt); null = Wert des ganzen Textfelds (a.bold, a.ital, a.under, a.size).
   - a.rot: Drehung in Grad (gegen den Uhrzeigersinn) um den Textanfang (Grundlinie der ersten Zeile). */
const LIST_RE = /^( *)(• |\d+\. )/;
const LEVEL_EM = 1.4;   // Einrückung je Listenebene (in Schriftgröße)
const STY_KEYS = ['colors', 'scr', 'cb', 'ci', 'cu', 'cz'];
const isLayText = a => !!a && a.t === 'text' && !a.math;

function charStyle(a, k){
  return {c: (a.colors && a.colors[k]) || a.color, s: (a.scr && a.scr[k]) || null,
    b: a.cb && a.cb[k] != null ? !!a.cb[k] : !!a.bold, i: a.ci && a.ci[k] != null ? !!a.ci[k] : !!a.ital,
    u: a.cu && a.cu[k] != null ? !!a.cu[k] : !!a.under, z: (a.cz && a.cz[k]) || a.size};
}
const sameSty = (x, y) => x.c === y.c && x.s === y.s && x.b === y.b && x.i === y.i && x.u === y.u && x.z === y.z;
const styFont = (a, st, scale) => `${st.i ? 'italic ' : ''}${st.b ? 'bold ' : ''}${st.z * scale * (st.s ? SCR_K : 1)}px ${famOf(a)}`;

const layCache = new WeakMap();
function layText(a, scale){
  const text = a.text || '';
  const key = [text, scale, a.size, a.wrapW, a.fam, a.bold, a.ital, a.under, a.color, a.uni, ...STY_KEYS.map(k => a[k] ? JSON.stringify(a[k]) : '')].join('\u0001');
  const c = layCache.get(a); if (c && c.key === key) return c.L;
  const fs = a.size * scale, maxW = a.wrapW ? a.wrapW * scale : Infinity;
  // Breite je Zeichen: Vorsilben-Messung je Stück gleicher Formatierung (mit Unterschneidung wie beim Zeichnen)
  const adv = new Float64Array(text.length), sty = new Array(text.length);
  for (let k = 0; k < text.length;){
    if (text[k] === '\n'){ k++; continue; }
    const st = charStyle(a, k); let e = k + 1;
    while (e < text.length && text[e] !== '\n' && sameSty(charStyle(a, e), st)) e++;
    mctx.font = styFont(a, st, scale); let prev = 0;
    for (let j = k; j < e; j++){ sty[j] = st; const w = mctx.measureText(text.slice(k, j + 1)).width; adv[j] = w - prev; prev = w; }
    k = e;
  }
  const wOf = (s, e) => { let w = 0; for (let j = s; j < e; j++) w += adv[j]; return w; };
  const lines = []; let o = 0, item = null;
  for (const para of text.split('\n')){
    const m = LIST_RE.exec(para), end = o + para.length;
    let lead = 0, x0 = 0, ind = 0;
    if (m){ lead = m[1].length; x0 = Math.floor(lead / 2) * LEVEL_EM * fs; ind = x0 + wOf(o + lead, o + lead + m[2].length); item = {ind, lead}; }
    else if (item && /^ +\S/.test(para)){ lead = para.match(/^ +/)[0].length; x0 = ind = item.ind; }   // Folgezeile im selben Punkt
    else item = null;
    let s = o + lead, first = true;
    do {
      const x = first ? x0 : ind; let w = 0, e = s, lastSp = -1;
      while (e < end){ const cw = adv[e]; if (w + cw > maxW - x && e > s && text[e] !== ' ') break; w += cw; if (text[e] === ' ') lastSp = e; e++; }
      if (e < end && lastSp >= s) e = lastSp + 1;   // am Leerzeichen trennen (Leerzeichen bleiben am Zeilenende)
      lines.push({s, e, x, lead: first ? o : null, list: !!m || (first ? false : !!item)});
      s = e; first = false;
    } while (s < end);
    o = end + 1;
  }
  // Stücke gleicher Formatierung je Zeile (x relativ zum Zeilenanfang)
  let width = 0;
  for (const L of lines){
    L.segs = []; let x = 0;
    for (let k = L.s; k < L.e;){ const st = sty[k]; let e = k + 1; while (e < L.e && sameSty(sty[e], st)) e++;
      const w = wOf(k, e); L.segs.push({t: text.slice(k, e), s: k, x, w, st}); x += w; k = e; }
    L.w = x; width = Math.max(width, L.x + x);
  }
  // v3.18: Zeilenhöhe je größter Schrift in der Zeile (ln.m); ln.y = Grundlinie relativ zur ersten Zeile, ln.top/ln.h = Zeilenkasten
  let prev = null;
  for (const L of lines){ L.m = L.segs.length ? Math.max(...L.segs.map(sg => sg.st.z * scale)) : fs;
    L.y = prev ? prev.y + (LH - ASC) * prev.m + ASC * L.m : 0; L.top = L.y - ASC * L.m; L.h = LH * L.m; prev = L; }
  const top = lines[0].top, height = prev.top + prev.h - top;
  const L = {lines, adv, fs, width, lh: LH * fs, top, height, maxW,
    // x-Position (relativ zum Textanfang) und Zeile eines Zeichens
    pos(k){
      for (let i = 0; i < lines.length; i++){ const ln = lines[i], nx = lines[i+1];
        if (ln.lead !== null && k >= ln.lead && k < ln.s) return {i, x: ln.s > ln.lead ? ln.x * (k - ln.lead) / (ln.s - ln.lead) : ln.x};
        if (k >= ln.s && (k < ln.e || (k === ln.e && !(nx && nx.s === k && nx.lead === null)))) return {i, x: ln.x + wOf(ln.s, k)}; }
      const ln = lines[lines.length - 1]; return {i: lines.length - 1, x: ln.x + ln.w};
    },
    // Zeichenposition zu einem Punkt (x, y relativ zum Textanfang auf der Grundlinie der ersten Zeile)
    hit(x, y){
      let i = 0; while (i < lines.length - 1 && y >= lines[i].top + lines[i].h) i++; const ln = lines[i];
      if (x <= ln.x) return ln.s;
      let cx = ln.x; const nx = lines[i+1], soft = nx && nx.lead === null, last = soft ? ln.e - 1 : ln.e;
      for (let k = ln.s; k < ln.e; k++){ const w = adv[k]; if (x < cx + w / 2) return k; cx += w; }
      return Math.max(ln.s, last);
    }};
  layCache.set(a, {key, L});
  return L;
}

// Punkt drehen: Ansichtspunkt um den Anker b, Winkel in Grad gegen den Uhrzeigersinn (y zeigt nach unten)
function rotPt(v, b, deg){
  if (!deg) return v; const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), dx = v[0] - b[0], dy = v[1] - b[1];
  return [b[0] + dx * c + dy * s, b[1] - dx * s + dy * c];
}

/* --- SVG --- */
function svgText(g, a, vp, scale){
  const b = V(vp, a.p[0]), Ly = layText(a, scale), fs = Ly.fs;
  const tx = el('text', {x: b[0], y: b[1], fill: a.color, 'font-size': fs, 'font-family': famOf(a), 'xml:space': 'preserve', class: 'txt'}, g);
  tx.style.whiteSpace = 'pre';
  Ly.lines.forEach((ln, i) => { const y = b[1] + ln.y;
    if (!ln.segs.length){ const t = el('tspan', {x: b[0] + ln.x, y}, tx); t.textContent = ' '; return; }
    for (const sg of ln.segs){ const st = sg.st, t = el('tspan', {x: b[0] + ln.x + sg.x, y: y + (st.s ? SCR_DY[st.s] * fs : 0), fill: st.c,
        'font-size': st.z * scale * (st.s ? SCR_K : 1), 'font-weight': st.b ? 'bold' : 'normal', 'font-style': st.i ? 'italic' : 'normal'}, tx);
      if (st.u) t.setAttribute('text-decoration', 'underline'); t.textContent = sg.t; } });
  if (a.rot) tx.setAttribute('transform', `rotate(${-a.rot} ${b[0]} ${b[1]})`);   // Abdeckung (cover) bleibt ungedreht
  return tx;
}

/* --- PDF --- */
async function pdfText(page, a, v1, R, font, uniFont, drawRuns){
  const b = V(v1, a.p[0]), Ly = layText(a, 1), rot = a.rot || 0;
  for (let i = 0; i < Ly.lines.length; i++){ const ln = Ly.lines[i];
    for (const sg of ln.segs){ const st = sg.st, size = st.z * (st.s ? SCR_K : 1);
      if (!sg.t.trim() && !st.u) continue;
      const f = a.uni ? await uniFont() : await font(stdFontName({fam: a.fam, bold: st.b, ital: st.i}));
      const x = b[0] + ln.x + sg.x, y = b[1] + ln.y + (st.s ? SCR_DY[st.s] * a.size : 0);
      if (sg.t.trim()) await drawRuns(page, sg.t.replace(/ +$/, ''), v1, x, y, size, f, hex2rgb(st.c), R, rot ? {b, rot} : null);
      if (st.u){ const w = sg.t.replace(/ +$/, '') === sg.t ? sg.w : sg.w - (sg.t.length - sg.t.replace(/ +$/, '').length) * (sg.w / sg.t.length);
        const p1 = P(v1, rotPt([x, y + 0.12 * size], b, rot)), p2 = P(v1, rotPt([x + w, y + 0.12 * size], b, rot));
        page.drawLine({start: {x: p1[0], y: p1[1]}, end: {x: p2[0], y: p2[1]}, thickness: Math.max(0.4, 0.06 * size), color: hex2rgb(st.c)}); } }
  }
}

/* --- Editor: Text wird in einer eigenen Ebene gezeichnet (Layout wie in der PDF), das Eingabefeld bleibt unsichtbar
   darüber. Schreibmarke und Markierung zeichnet die Ebene selbst; Mausklicks und Pfeil hoch/runter rechnen mit dem Layout. --- */
function layEditor(){
  if (!editing || editing.cell) return; const p = pageById(editing.pid), a = p?.annots[editing.i]; if (!isLayText(a)) return;
  const ta = editing.ta, e = pageEls.get(editing.pid), Ly = layText(a, zoom), fs = Ly.fs;
  let bk = editing.back;
  if (!bk){ bk = editing.back = document.createElement('div'); bk.className = 'editback lay'; ta.before(bk); }
  ta.classList.add('multi', 'lay');
  const w = Math.max(Ly.width, 30), h = Ly.height;
  ta.style.width = (Math.max(w, Ly.maxW < Infinity ? Ly.maxW : 0) + 6) + 'px'; ta.style.height = (h + 2) + 'px';
  // v3.18: Oberkante nach der höchsten Schrift der ersten Zeile (Drehpunkt bleibt der Textanfang)
  const b0 = V(e.vp, a.p[0]); ta.style.top = (b0[1] + Ly.top - 1) + 'px'; ta.style.transformOrigin = `1px ${-Ly.top + 1}px`;
  ta.style.whiteSpace = 'pre-wrap';   // ungefähr wie die Ebene umbrechen (Rechtschreib-Markierungen, Rechtsklick)
  bk.style.cssText = ta.style.cssText; bk.style.background = a.cover ? a.cover.color : 'rgba(255,255,255,.6)';
  bk.style.width = ta.style.width; bk.style.height = ta.style.height; bk.style.whiteSpace = 'pre';
  bk.innerHTML = '';
  const top0 = -Ly.top;   // Grundlinie der ersten Zeile im Editor (Oberkante = Zeilenoberkante); v3.18: höchste Schrift der 1. Zeile
  Ly.lines.forEach((ln, i) => { for (const sg of ln.segs){ const st = sg.st, sp = document.createElement('span'), fz = st.z * zoom * (st.s ? SCR_K : 1);
    // Oberkante so, dass die Grundlinie der Schrift genau auf der Layout-Grundlinie liegt
    mctx.font = styFont(a, st, zoom); const m = mctx.measureText('Hg'), base = (LH * fz - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    sp.textContent = sg.t; sp.style.cssText = `position:absolute;left:${ln.x + sg.x}px;top:${ln.y + (st.s ? SCR_DY[st.s] * fs : 0) + top0 - base}px;`
      + `font-size:${fz}px;line-height:${LH};color:${st.c};font-weight:${st.b ? 'bold' : 'normal'};font-style:${st.i ? 'italic' : 'normal'};white-space:pre`
      + (st.u ? ';text-decoration:underline' : '');
    bk.append(sp); } });
  editing.lay = Ly; layCaret();
}
function layCaret(){
  if (!editing || !editing.back || !editing.lay) return; const ta = editing.ta, bk = editing.back, Ly = editing.lay;
  bk.querySelectorAll('.lcaret, .lsel').forEach(x => x.remove());
  const s0 = ta.selectionStart, s1 = ta.selectionEnd;
  if (document.activeElement !== ta) return;
  if (s0 === s1){ const q = Ly.pos(s0), c = document.createElement('div'); c.className = 'lcaret';
    c.style.cssText = `left:${q.x}px;top:${Ly.lines[q.i].top - Ly.top}px;height:${Ly.lines[q.i].h}px;background:${caretColor()}`; bk.append(c); return; }
  Ly.lines.forEach((ln, i) => { const a0 = Math.max(s0, ln.lead ?? ln.s), a1 = Math.min(s1, ln.e); if (a1 <= a0 && !(s0 <= ln.s && s1 > ln.e)) return;
    const x0 = Ly.pos(Math.max(a0, ln.s)).x, x1 = a1 >= ln.e ? ln.x + ln.w : Ly.pos(a1).x, r = document.createElement('div'); r.className = 'lsel';
    r.style.cssText = `left:${Math.min(x0, x1)}px;top:${ln.top - Ly.top}px;width:${Math.max(3, Math.abs(x1 - x0))}px;height:${ln.h}px`; bk.prepend(r); });
}
function caretColor(){ const a = editing && pageById(editing.pid)?.annots[editing.i]; return a ? a.color : '#000'; }
// Ansichtspunkt (Seite) -> Punkt relativ zum Textanfang (Grundlinie), Drehung herausgerechnet
function layLocal(a, vp, v){ const b = V(vp, a.p[0]), q = rotPt(v, b, -(a.rot || 0)); return [q[0] - b[0], q[1] - b[1]]; }
function layHit(a, vp, v){ const q = layLocal(a, vp, v); return layText(a, zoom).hit(q[0], q[1]); }
// Eingabefeld: Mausklicks, Ziehen, Doppelklick, Pfeil hoch/runter, Pos1/Ende über das Layout
function layEditorEvents(ta, a, id){
  let lastClick = 0, lastK = -1;
  const kAt = ev => { const r = pageEls.get(id).svg.getBoundingClientRect(); return layHit(a, pageEls.get(id).vp, [ev.clientX - r.left, ev.clientY - r.top]); };
  ta.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;   // Rechtsklick: Kontextmenü des Browsers (Rechtschreibung)
    ev.preventDefault(); ta.focus();
    const k = kAt(ev), now = Date.now();
    if (now - lastClick < 400 && Math.abs(k - lastK) <= 1){   // Doppelklick: Wort markieren
      const t = ta.value; let s = k, e2 = k; while (s > 0 && /[\p{L}\p{N}_]/u.test(t[s-1])) s--; while (e2 < t.length && /[\p{L}\p{N}_]/u.test(t[e2])) e2++;
      ta.setSelectionRange(s, e2); lastClick = 0; layCaret(); return; }
    lastClick = now; lastK = k;
    const anchor = ev.shiftKey ? (ta.selectionDirection === 'backward' ? ta.selectionEnd : ta.selectionStart) : k;
    const set = k2 => { ta.setSelectionRange(Math.min(anchor, k2), Math.max(anchor, k2), k2 < anchor ? 'backward' : 'forward'); layCaret(); };
    set(k);
    try { ta.setPointerCapture(ev.pointerId); } catch(_){}
    ta.onpointermove = me => set(kAt(me));
    ta.onpointerup = ta.onpointercancel = () => { ta.onpointermove = ta.onpointerup = ta.onpointercancel = null; };
  });
  ta.addEventListener('keydown', ev => {
    if (!editing || editing.ta !== ta || !editing.lay) return;
    const up = ev.key === 'ArrowUp', dn = ev.key === 'ArrowDown', home = ev.key === 'Home' && !ev.ctrlKey, end = ev.key === 'End' && !ev.ctrlKey;
    if (!up && !dn && !home && !end) return;
    const Ly = editing.lay, back = ta.selectionDirection === 'backward', foc = back ? ta.selectionStart : ta.selectionEnd, anc = back ? ta.selectionEnd : ta.selectionStart;
    const q = Ly.pos(foc); let k;
    if (up || dn){ const i = q.i + (up ? -1 : 1); if (i < 0 || i >= Ly.lines.length) return; ev.preventDefault();
      k = Ly.hit(editing.goalX ?? q.x, Ly.lines[i].y); editing.goalX = editing.goalX ?? q.x; }
    else { ev.preventDefault(); const ln = Ly.lines[q.i], nx = Ly.lines[q.i+1]; k = home ? ln.s : (nx && nx.lead === null ? ln.e - (ta.value[ln.e-1] === ' ' ? 1 : 0) : ln.e); editing.goalX = null; }
    const a0 = ev.shiftKey ? anc : k; ta.setSelectionRange(Math.min(a0, k), Math.max(a0, k), k < a0 ? 'backward' : 'forward'); layCaret();
    ev.stopPropagation();
  }, true);
  ta.addEventListener('keyup', ev => { if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown' && editing) editing.goalX = null; layCaret(); });
  ta.addEventListener('focus', layCaret); ta.addEventListener('blur', layCaret);
}
document.addEventListener('selectionchange', () => { if (editing && editing.lay && document.activeElement === editing.ta) layCaret(); });

/* --- Zeichenformat für einen Teil des Textes --- */
// Formatfelder an geänderten Text anpassen (Eingefügtes übernimmt das Format des Zeichens davor)
function remapStyles(a, oldT, newT){
  for (const k of ['cb', 'ci', 'cu', 'cz']){ const arr = a[k]; if (!arr) continue;
    const n0 = oldT.length, n1 = newT.length; let p0 = 0; while (p0 < n0 && p0 < n1 && oldT[p0] === newT[p0]) p0++;
    let s0 = 0; while (s0 < n0 - p0 && s0 < n1 - p0 && oldT[n0-1-s0] === newT[n1-1-s0]) s0++;
    const fill = p0 > 0 ? arr[p0-1] : arr[0];
    a[k] = arr.slice(0, p0).concat(new Array(n1 - p0 - s0).fill(fill ?? null), arr.slice(n0 - s0)); }
}
function normStyles(a){
  const n = (a.text || '').length;
  const base = {cb: 'bold', ci: 'ital', cu: 'under', cz: 'size'};
  for (const k of ['cb', 'ci', 'cu', 'cz']){ const arr = a[k]; if (!arr) continue; arr.length = n;
    // v3.29: alle Zeichen gleich formatiert (z. B. Strg+A + neue Größe) → als Format des ganzen Textfelds übernehmen,
    // sonst zeigte die Leiste beim erneuten Auswählen die alte Grundgröße und „+“ sprang von dort weiter
    if (n && arr[0] !== null && arr[0] !== undefined && arr.every(v => v === arr[0])){ a[base[k]] = arr[0]; delete a[k]; continue; }
    if (!arr.some(v => v !== null && v !== undefined)) delete a[k]; }
}
// k: 'bold' | 'ital' | 'under' | 'size' | 'color'; nur auf die Markierung s0..s1 anwenden
function styleRange(a, k, v, s0, s1){
  if (k === 'color'){ if (!a.colors) a.colors = new Array((a.text || '').length).fill(null); for (let q = s0; q < s1; q++) a.colors[q] = v; normColors(a); return; }
  const key = {bold: 'cb', ital: 'ci', under: 'cu', size: 'cz'}[k]; if (!key) return;
  const n = (a.text || '').length; if (!a[key]) a[key] = new Array(n).fill(null);
  for (let q = s0; q < s1 && q < n; q++) a[key][q] = v;
  normStyles(a);
}
// ganzes Textfeld: Zeichenformat dieser Eigenschaft aufheben
function styleClear(a, k){ const key = {bold: 'cb', ital: 'ci', under: 'cu', size: 'cz'}[k]; if (key) delete a[key]; }

/* --- Drehen (Anfasser über dem gewählten Textfeld) --- */
function startRotate(ev, id){
  const p = pageById(id), e = pageEls.get(id), a = p.annots[selAnn.i], b = V(e.vp, a.p[0]);
  const ang = v => Math.atan2(-(v[1] - b[1]), v[0] - b[0]) * 180 / Math.PI;
  const r0 = a.rot || 0, a0 = ang(vpt(ev, id)); let moved = false;
  e.svg.setPointerCapture(ev.pointerId);
  e.svg.onpointermove = me => { let d = r0 + ang(vpt(me, id)) - a0; if (!moved){ snap(); moved = true; }
    d = me.shiftKey ? Math.round(d / 15) * 15 : Math.round(d * 2) / 2; d = ((d + 180) % 360 + 360) % 360 - 180;
    if (Math.abs(d) < 1.5 && !me.shiftKey) d = 0;   // nahe 0° rastet ein
    a.rot = d || undefined; if (!a.rot) delete a.rot; drawAnnots(id); msg(`Drehung: ${String(d).replace('.', ',')}° (Umschalt = 15°-Schritte)`); };
  e.svg.onpointerup = e.svg.onpointercancel = () => { e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null; };
}
