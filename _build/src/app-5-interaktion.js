// ===== App: Werkzeuge, Maus/Stift auf der Seite, Tabellen bearbeiten, Sonderzeichen =====
/* ---------- Interaktion auf der Seite ---------- */
function vpt(ev, id){ const r = pageEls.get(id).svg.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
let prevTool = 'select';
function setTool(t){
  if (editing) commitEdit();
  if (t !== tool && t !== 'place') prevTool = tool === 'place' ? prevTool : tool;
  tool = t; document.body.className = 'tool-' + t;
  $('#formPanel').classList.toggle('open', t === 'formula');
  if (t === 'formula' && window.__dbUnlockSoon) window.__dbUnlockSoon();
  if (t !== 'formula'){ pendingFormula = null; pendingResult = null; $$('#fpList button').forEach(x => x.classList.remove('on')); } if (t !== 'measure') calibrating = false;
  const MEAS = ['measure', 'angle', 'area', 'count'];   // v3.28: + Fläche, Zählen
  $('#measureProps').style.display = (MEAS.includes(t) || t === 'line') ? 'inline-flex' : 'none';
  $('#inkProps').style.display = t === 'ink' ? 'inline-flex' : 'none'; penUi();
  $('#fieldProps').style.display = t === 'field' ? 'inline-flex' : 'none';   // v3.28
  const scaleOn = t === 'measure' || t === 'area';
  ['#mScale','#mUnit','#mCal'].forEach(q => { $(q).style.display = scaleOn ? '' : 'none'; $(q).previousElementSibling?.classList?.contains('lbl') && ($(q).previousElementSibling.style.display = scaleOn ? '' : 'none'); });
  $('#countInfo').style.display = t === 'count' ? '' : 'none'; if (t === 'count') updateCountInfo();
  if (t !== 'angle') cancelAngleDraft();
  if (t !== 'area') finishArea();
  $('#mModeDist').classList.toggle('on', t === 'measure'); $('#mModeAng').classList.toggle('on', t === 'angle');
  $('#mModeArea').classList.toggle('on', t === 'area'); $('#mModeCount').classList.toggle('on', t === 'count');
  $('#mModeDist').style.display = $('#mModeAng').style.display = $('#mModeArea').style.display = $('#mModeCount').style.display = t === 'line' ? 'none' : '';
  $$('#toolrow [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  if (t !== 'select' && t !== 'place'){ multiDrop([]); selAnn = null; pages.forEach(p => pageEls.has(p.id) && drawAnnots(p.id)); }
  msg({select:'Auswahl: Elemente anklicken, ziehen, mit Entf löschen. Doppelklick auf Text = bearbeiten. Mehrere: Rahmen aufziehen, Strg/Umschalt+Klick oder Strg+A.',
       edit:'Text bearbeiten: Fahre über eine Textzeile und klicke sie an. Strg+Enter oder Klick daneben = fertig.',
       text:'Text hinzufügen: Auf die Seite klicken und schreiben.',
       formula:'Formel: Auf die Seite klicken und tippen. a/b oder (Zähler)/(Nenner) wird zum Bruch, √(x) bzw. \\sqrt( zur Wurzel mit Strich. Esc = fertig.', hl:'Markieren: Rahmen über den Text ziehen.',
       ink:penMsg(), rect:'Rechteck: Rahmen aufziehen.', line:'Linie: Von Start zu Ende ziehen. Magnet rastet ein, Umschalt = immer einrasten.',
       table:'Tabelle: Rahmen aufziehen (oder klicken), dann Zeilen/Spalten wählen. Zellen anklicken zum Beschriften, Tab = nächste Zelle.',
       angle:'Winkel: Vom Scheitelpunkt aus den ersten Schenkel ziehen, loslassen, dann das Ende des zweiten Schenkels klicken. Esc = abbrechen.',
       measure:'Messen: Von Punkt zu Punkt ziehen. Magnet rastet in der gewählten Richtung ein, Umschalt = immer einrasten. Maßstab gilt für neue Maße und die Maße der aktuellen Seite.',
       area:'Fläche: Ecken nacheinander anklicken. Doppelklick, Klick auf den ersten Punkt oder Enter = fertig, Esc = abbrechen. Maßstab wie bei „Strecke“.',
       count:'Zählen: Jedes Symbol anklicken – es bekommt eine Nummer. Andere Farbe (Schrift & Farbe) = eigene Zählung. Summe steht rechts daneben.',
       field:fieldMsg(), place:'Bild platzieren: Auf die Seite klicken (oder Rahmen aufziehen).'}[t] || '');
  updateButtons();
}
function hitAnn(ev){
  const g = ev.target.closest && ev.target.closest('g.an'); if (!g) return -1;
  // v3.21: Klick in eine Fläche (Rechteck-Inneres, Markierung) → ein Strich/Text darunter hat Vorrang (sonst nicht mehr wählbar)
  if (ev.target.classList && ev.target.classList.contains('area') && ev.clientX !== undefined && document.elementsFromPoint){
    for (const t of document.elementsFromPoint(ev.clientX, ev.clientY)){
      const h = t.closest && t.closest('g.an');
      if (h && h !== g && h.parentNode === g.parentNode && !t.classList.contains('area')) return +h.dataset.i; } }
  return +g.dataset.i;
}

let drag = null, lastDown = null;
let pendingResult = null;   // v3.13: Ergebnis („= 1,50“), das hinter die nächste gesetzte Formel kommt
function onPointerDown(ev, id){
  // v1.21 Handballen-Schutz: im Freihand-Modus zeichnen nur Stift und Maus, Finger scrollen/zoomen (siehe touchNav)
  if (tool === 'ink' && ev.pointerType === 'touch') return;
  if (tool === 'ink' && ev.pointerType === 'pen' && ev.button === 5){ startErase(ev, id); return; }  // Radierer-Ende des Stifts
  if (ev.button !== 0) return;
  const p = pageById(id), e = pageEls.get(id); let v = vpt(ev, id);
  curId = id; updateInfo();
  if (tool === 'edit' || tool === 'text' || tool === 'table' || tool === 'formula') ev.preventDefault();
  if (editing){ const same = tool==='edit' || tool==='text'; commitEdit(); if (same) { ev.preventDefault(); } }
  if (tool === 'select'){
    if (ev.target.dataset.rot){ startRotate(ev, id); return; }   // v3.14: Text drehen
    if (ev.target.dataset.handle){ startDrag(ev, id, 'resize'); return; }
    if (ev.target.dataset.colb || ev.target.dataset.rowb){ startBorderDrag(ev, id, ev.target.dataset.colb ? 'col' : 'row', +(ev.target.dataset.colb || ev.target.dataset.rowb)); return; }
    let i = hitAnn(ev); const add = ev.ctrlKey || ev.metaKey || ev.shiftKey;
    // v3.25: leere Stelle = Auswahlrahmen aufziehen (Finger scrollen weiter), Strg/Umschalt+Klick = hinzufügen/entfernen
    if (i < 0){ if (ev.pointerType !== 'touch'){ ev.preventDefault(); startBand(ev, id, add); return; } multiDrop([]); multi = null; selAnn = null; drawAnnots(id); updateButtons(); return; }
    if (add){ lastDown = null; multiToggle(id, i); return; }
    if (multiActive() && multi.pid === id && multi.ids.has(i)){ lastDown = {pid:id, i, t:Date.now()}; startMultiDrag(ev, id, i); return; }
    { const a = p.annots[i]; if (multiDrop([a])) i = p.annots.indexOf(a); }   // v3.26: nicht geänderte, per Rahmen übernommene PDF-Zeilen zurück
    multi = null;
    // Doppelklick auf Text = bearbeiten (eigene Erkennung, weil das SVG beim ersten Klick neu gezeichnet wird)
    const now = Date.now();
    if (lastDown && lastDown.pid === id && lastDown.i === i && now - lastDown.t < 450){
      if (p.annots[i].t === 'text'){ lastDown = null; ev.preventDefault(); startEdit(id, i, false, v); return; }
      if (p.annots[i].t === 'field'){ lastDown = null; ev.preventDefault(); editField(id, i); return; }   // v3.28
      if (p.annots[i].t === 'table'){ const c = cellAt(p.annots[i], e.vp, v); if (c){ lastDown = null; ev.preventDefault(); startCellEdit(id, i, c); return; } } }
    lastDown = {pid:id, i, t:now};
    if (p.annots[i].t === 'table') tblRef = {pid:id, i, cell: cellAt(p.annots[i], e.vp, v)};   // v1.27: Bezugszelle für Zeile/Spalte einfügen
    selAnn = {pid:id, i}; drawAnnots(id); updateButtons(); syncPropsFrom(p.annots[i]);
    startDrag(ev, id, 'move'); return;
  }
  if (tool === 'edit' || tool === 'table'){
    const i = hitAnn(ev);
    if (i >= 0 && p.annots[i].t === 'text'){ startEdit(id, i, false, v); return; }
    if (i >= 0 && p.annots[i].t === 'table'){ const c = cellAt(p.annots[i], e.vp, v); if (c){ startCellEdit(id, i, c); return; } }
  }
  if (tool === 'edit'){
    (async () => { if (!linesCache[id] || !linesCache[id].length) linesCache[id] = await textLines(id);
      const ln = lineAt(id, v); if (ln) beginEditLine(id, ln, v); })(); return;
  }
  if (tool === 'text' || tool === 'formula'){
    const i = hitAnn(ev);
    if (i >= 0 && p.annots[i].t === 'text'){ startEdit(id, i, false, v); return; }
    if (tool === 'text' && state.size !== newTextSize){ state.size = newTextSize; $('#pSize').value = newTextSize; }   // v3.12: Standardgröße
    snap(); if (tool === 'text' && marginsOn){ v = clampV(id, v, 30*zoom, LH*state.size*zoom);   // v3.11: innerhalb der Seitenränder beginnen
      v = [v[0], Math.max(v[1], marginBox(e.vp, zoom).y0 + ASC*state.size*zoom*0.5)]; }   // Oberkante der ersten Zeile nicht über dem Rand
    const a = {t:'text', p:[P(e.vp, [v[0], v[1] + ASC*state.size*zoom*0.5])], text:'', size:state.size, fam:state.fam, bold:state.bold, ital:state.ital, color:state.color};
    if (state.under) a.under = true;
    if (tool === 'text' && marginsOn){ const w = (marginBox(e.vp, zoom).x1 - v[0]) / zoom; if (w > state.size * 2) a.wrapW = w; }   // v3.14: weicher Umbruch bis zum rechten Rand
    if (tool === 'formula'){ a.math = true; if (pendingFormula){ a.text = pendingFormula; pendingFormula = null; $$('#fpList button').forEach(x => x.classList.remove('on')); } }
    p.annots.push(a);
    if (tool === 'formula' && pendingResult){   // v3.13: „=“ aus der Freihand-Formel – Ergebnis als eigener Text direkt hinter die Formel
      const res = pendingResult; pendingResult = null;
      const F = layFormula(a.text, a.size, screenMeas(a)), b = V(e.vp, a.p[0]);
      p.annots.push({t:'text', p:[P(e.vp, [b[0] + (F.w + 0.35*a.size)*zoom, b[1]])], text:res, size:a.size, fam:a.fam, bold:a.bold, ital:a.ital, color:a.color});
      selAnn = {pid:id, i:p.annots.length-1}; drawAnnots(id); updateButtons(); return;
    }
    startEdit(id, p.annots.length-1, true); return;
  }
  if (tool === 'place' && pendingImg){
    snap(); const w = pendingImg.w, h = pendingImg.h;
    const a = {t:'img', p:[P(e.vp, [v[0]-w*zoom/2, v[1]-h*zoom/2])], img:pendingImg.key, iw:w, ih:h};
    p.annots.push(a); selAnn = {pid:id, i:p.annots.length-1}; pendingImg = null; setTool('select'); drawAnnots(id); return;
  }
  if (tool === 'angle' && angleDraft){ finishAngle(); return; }
  if (tool === 'ink' && penCfg.mode === 'eraser'){ startErase(ev, id); return; }
  if (tool === 'area'){ ev.preventDefault(); areaClick(id, v); return; }   // v3.28: Fläche
  if (tool === 'count'){ ev.preventDefault(); countClick(id, v); return; }   // v3.28: Zählen
  if (tool === 'field'){   // v3.28: vorhandene Felder direkt verschieben/ändern, Doppelklick = Name/Art/Vorgabe
    if (ev.target.dataset.handle){ startDrag(ev, id, 'resize'); return; }
    const i = hitAnn(ev);
    if (i >= 0 && p.annots[i].t === 'field'){ const now = Date.now();
      if (lastDown && lastDown.pid === id && lastDown.i === i && now - lastDown.t < 450){ lastDown = null; ev.preventDefault(); editField(id, i); return; }
      lastDown = {pid:id, i, t:now}; multi = null; selAnn = {pid:id, i}; drawAnnots(id); updateButtons(); startDrag(ev, id, 'move'); return; }
    if (selAnn){ selAnn = null; drawAnnots(id); updateButtons(); }
  }
  if (['hl','rect','line','ink','table','measure','angle','field'].includes(tool)){
    snap();
    const pt = P(e.vp, v);
    const a = tool === 'ink' ? (penCfg.mode === 'marker' ? {t:'ink', p:[pt], color: state.color === '#000000' ? '#ffd400' : state.color, w:Math.max(6, state.width*4), op:0.4}
                                                         : {t:'ink', p:[pt], color:state.color, w:state.width})
            : tool === 'field' ? newField(pt)
            : tool === 'table' ? {t:'rect', p:[pt, pt], color:'#2563eb', w:1, tmp:true}
            : tool === 'measure' ? {t:'measure', p:[pt, pt], color: state.color === '#000000' ? '#d6336c' : state.color, w:1, sc: measureCfg.scale, un: measureCfg.unit}
            : tool === 'angle' ? {t:'angle', p:[pt, pt, pt], color: state.color === '#000000' ? '#0c8599' : state.color, w:1}
            : {t:tool, p:[pt, pt], color: tool==='hl' && state.color==='#000000' ? '#ffd400' : state.color, w:state.width};
    p.annots.push(a); const i = p.annots.length-1;
    drag = {id, mode:'create', i, v0:v};
    try { e.svg.setPointerCapture(ev.pointerId); } catch(_){}   // v3.11: Stift/Touch ohne aktiven Zeiger nicht abbrechen
    const pid = ev.pointerId, hold = a.t === 'ink' && penCfg.shapes ? inkHoldWatch(a, id, v) : null;
    e.svg.onpointermove = me => { if (me.pointerId !== pid) return; const vv = vpt(me, id);
      if (a.t==='ink'){ if (hold && !hold.move(vv)) return; const q = P(e.vp, vv), l = a.p[a.p.length-1]; if (Math.hypot(q[0]-l[0], q[1]-l[1])*zoom < 0.75) return; a.p.push(q); } else a.p[1] = P(e.vp, (a.t==='line'||a.t==='measure'||a.t==='angle') ? snapAngle(v, vv, me.shiftKey) : vv); drawAnnots(id); };
    e.svg.onpointerup = e.svg.onpointercancel = ue => { if (ue.pointerId !== pid) return; e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null; drag = null;
      if (hold) hold.stop();
      const bb = annBox(a, e.vp, e.svg.querySelector(`g[data-i="${i}"]`));
      const tiny = bb.w < 3 && bb.h < 3;
      if (a.t === 'ink' && !tiny) finishInk(a, ue && ue.altKey, hold);
      if (tool === 'table'){ p.annots.splice(i,1); drawAnnots(id); createTable(id, tiny ? null : [a.p[0], a.p[1]], v); return; }
      if (a.t === 'angle'){ if (tiny){ p.annots.splice(i,1); undoStack.pop(); } else { a.p[2] = a.p[1]; angleDraft = {pid:id, i}; msg('Jetzt das Ende des zweiten Schenkels klicken (Esc = abbrechen).'); } drawAnnots(id); return; }
      if (a.t === 'field'){ if (tiny) fieldClickSize(a, e.vp); selAnn = {pid:id, i}; drawAnnots(id); updateButtons(); msg(`Feld „${a.name}“ angelegt. Doppelklick = Name, Art, Vorgabe; Entf = löschen.`); return; }   // v3.28
      if (tiny){ p.annots.splice(i,1); undoStack.pop(); }
      else if (a.t === 'measure' && calibrating) setTimeout(() => finishCalibration(a), 30);
      drawAnnots(id); };
  }
}
async function createTable(id, rect, v){
  const opt = await askTable(); const p = pageById(id), e = pageEls.get(id);
  if (!opt){ undoStack.pop(); return; }
  if (!rect){ // nur geklickt: Standardgröße
    const w = Math.min(420, vpOf(p,1).width - 60) * zoom, h = opt.rows * 20 * zoom;
    rect = [P(e.vp, v), P(e.vp, [v[0]+w, v[1]+h])];
  }
  const r = vRect(e.vp, rect[0], rect[1]);
  if (marginsOn){ const M = marginBox(e.vp, zoom);   // v3.11: Tabelle in die Seitenränder einpassen (erst verschieben, dann kürzen)
    r.w = Math.min(r.w, M.x1 - M.x0); r.h = Math.min(r.h, M.y1 - M.y0);
    r.x = Math.max(M.x0, Math.min(M.x1 - r.w, r.x)); r.y = Math.max(M.y0, Math.min(M.y1 - r.h, r.y)); }
  const a = {t:'table', p:[P(e.vp,[r.x, r.y]), P(e.vp,[r.x+r.w, r.y+r.h])], rows:opt.rows, cols:opt.cols, head:opt.head,
    cells: Array.from({length:opt.rows}, () => Array(opt.cols).fill('')), colW: Array(opt.cols).fill(1/opt.cols), rowH: Array(opt.rows).fill(1/opt.rows),
    size: Math.min(state.size, Math.max(6, Math.round(r.h/zoom/opt.rows*0.55))), fam: state.fam, color: state.color, w: 0.75,
    rowMin: Array(opt.rows).fill(r.h/zoom/opt.rows)};   // v3.15: aufgezogene Höhe = Mindesthöhe der Zeilen
  p.annots.push(a); const i = p.annots.length-1; selAnn = {pid:id, i}; drawAnnots(id); updateButtons();
  startCellEdit(id, i, [0,0]);
}
function startBorderDrag(ev, id, kind, k){
  const p = pageById(id), e = pageEls.get(id), a = p.annots[selAnn.i]; const key = kind === 'col' ? 'colW' : 'rowH';
  const T = tableGeom(a, e.vp, zoom), total = kind === 'col' ? T.w : T.h, v0 = vpt(ev, id); const orig = a[key].slice(); let moved = false;
  e.svg.setPointerCapture(ev.pointerId);
  e.svg.onpointermove = me => { const v = vpt(me, id), d = (kind === 'col' ? v[0]-v0[0] : v[1]-v0[1]) / total;
    if (!moved){ snap(); moved = true; }
    const min = 0.02, s = orig[k-1] + orig[k]; let f = Math.max(min, Math.min(s - min, orig[k-1] + d));
    a[key][k-1] = f; a[key][k] = s - f;
    if (kind === 'col') fitTableRows(p, a);   // v3.15: Zeilenhöhe sofort an die neue Spaltenbreite anpassen
    drawAnnots(id); };
  e.svg.onpointerup = e.svg.onpointercancel = () => { e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null;
    if (moved && kind === 'row'){ setRowMin(p, a, [k-1, k]); if (fitTableRows(p, a)) drawAnnots(id); }
    if (moved) tableAfterChange(p, a); };   // v3.18   // v3.15: gezogene Höhe = Mindesthöhe
}
/* ---------- v1.27: Tabellen nachträglich bearbeiten ----------
   Zeilen/Spalten einfügen und löschen, Kopfzeile, gleich verteilen, Gesamtgröße. Inhalte bleiben erhalten.
   Neue Zeile: Tabelle wird um eine Zeilenhöhe höher. Neue Spalte: Gesamtbreite bleibt, die Spalten werden anteilig schmaler. */
let tblRef = null;   // zuletzt angeklickte Tabellenzelle {pid, i, cell}
function tableTarget(){
  if (editing && editing.cell) return {pid:editing.pid, i:editing.i, cell:editing.cell};
  if (selAnn){ const a = pageById(selAnn.pid)?.annots[selAnn.i];
    if (a && a.t === 'table') return {pid:selAnn.pid, i:selAnn.i, cell: tblRef && tblRef.pid === selAnn.pid && tblRef.i === selAnn.i ? tblRef.cell : null}; }
  return null;
}
function tableOp(op, tg){
  tg = tg || tableTarget(); if (!tg){ msg('Tabelle: Erst eine Tabelle anklicken (Auswahl) oder in eine Zelle klicken.'); return; }
  if (editing) commitEdit();
  const p = pageById(tg.pid), a = p?.annots[tg.i]; if (!a || a.t !== 'table') return;
  const v1 = vpOf(p, 1), R0 = vRect(v1, a.p[0], a.p[1]);
  const setRect = (x, y, w, h) => { a.p = [P(v1, [x, y]), P(v1, [x + w, y + h])]; };
  if (!a.colW) a.colW = Array(a.cols).fill(1/a.cols); if (!a.rowH) a.rowH = Array(a.rows).fill(1/a.rows);
  const cell = tg.cell && tg.cell[0] < a.rows && tg.cell[1] < a.cols ? tg.cell : null;
  const r = cell ? cell[0] : a.rows - 1, c = cell ? cell[1] : a.cols - 1;
  const grid = a.cscr;   // Hoch-/Tiefstellung je Zelle mitführen
  if (op === 'size'){ askTableSize(tg, a, R0, v1); return; }
  if ((op === 'rowDel' && a.rows <= 1) || (op === 'colDel' && a.cols <= 1)){ msg('Tabelle: Die letzte Zeile/Spalte kann nicht gelöscht werden – dafür die ganze Tabelle löschen (Entf).'); return; }
  if (op === 'rowDel' && a.cells[r].some(Boolean) && !confirm(`Zeile ${r+1} enthält Text. Trotzdem löschen?`)) return;
  if (op === 'colDel' && tableColHasText(a, c) && !confirm(`Spalte ${c+1} enthält Text. Trotzdem löschen?`)) return;
  snap(); let txt = '', nc = cell;
  const more = op === 'colLeft' || op === 'colRight' || op === 'colDel' ? tableColsInParts(a, op, c) : 0;   // v3.19: Fortsetzungen mitändern
  if (op === 'rowAbove' || op === 'rowBelow'){
    const k = op === 'rowAbove' ? r : r + 1, hAbs = a.rowH[r]*R0.h, H = R0.h + hAbs;
    a.rowH = a.rowH.map(f => f*R0.h/H); a.rowH.splice(k, 0, hAbs/H);
    a.cells.splice(k, 0, Array(a.cols).fill('')); if (grid) grid.splice(k, 0, Array(a.cols).fill(null));
    if (a.rowMin) a.rowMin.splice(k, 0, a.rowMin[r] ?? hAbs);   // v3.15
    a.rows++; setRect(R0.x, R0.y, R0.w, H); nc = [k, c];
    txt = `Zeile ${op === 'rowAbove' ? 'oberhalb' : 'unterhalb'} eingefügt (${a.rows} Zeilen).`;
  } else if (op === 'rowDel'){
    const hAbs = a.rowH[r]*R0.h, H = R0.h - hAbs;
    a.rowH.splice(r, 1); a.rowH = a.rowH.map(f => f*R0.h/H);
    a.cells.splice(r, 1); if (grid) grid.splice(r, 1); if (a.rowMin) a.rowMin.splice(r, 1);
    a.rows--; setRect(R0.x, R0.y, R0.w, H); nc = [Math.min(r, a.rows-1), c];
    txt = `Zeile ${r+1} gelöscht (${a.rows} Zeilen).`;
  } else if (op === 'colLeft' || op === 'colRight'){
    const k = op === 'colLeft' ? c : c + 1, fNew = a.colW[c], S = 1 + fNew;
    a.colW.splice(k, 0, fNew); a.colW = a.colW.map(f => f/S);
    a.cells.forEach(row => row.splice(k, 0, '')); if (grid) grid.forEach(row => row.splice(k, 0, null));
    a.cols++; nc = [r, k];
    txt = `Spalte ${op === 'colLeft' ? 'links' : 'rechts'} eingefügt (${a.cols} Spalten). Breite der Tabelle bleibt – ggf. an der Ecke unten rechts größer ziehen.`;
  } else if (op === 'colDel'){
    const S = 1 - a.colW[c]; a.colW.splice(c, 1); a.colW = a.colW.map(f => f/S);
    a.cells.forEach(row => row.splice(c, 1)); if (grid) grid.forEach(row => row.splice(c, 1));
    a.cols--; nc = [r, Math.min(c, a.cols-1)];
    txt = `Spalte ${c+1} gelöscht (${a.cols} Spalten).`;
  } else if (op === 'head'){ a.head = !a.head; txt = a.head ? 'Kopfzeile an (erste Zeile fett, grau).' : 'Kopfzeile aus.'; }
  else if (op === 'repHead'){ a.repHead = a.repHead === false; if (a.repHead) delete a.repHead; txt = a.repHead === false ? 'Kopfzeile wird auf Folgeseiten nicht wiederholt.' : 'Kopfzeile wird auf Folgeseiten wiederholt.'; }   // v3.15
  else if (op === 'even'){ a.colW = Array(a.cols).fill(1/a.cols); a.rowH = Array(a.rows).fill(1/a.rows); txt = 'Spalten und Zeilen gleichmäßig verteilt.'; }
  if (more) txt += ' Auch in den Fortsetzungen auf den anderen Seiten.';
  if (a.cscr && !a.cscr.some(row => row.some(Boolean))) delete a.cscr;
  if (op === 'even') setRowMin(p, a);   // v3.15
  if (op !== 'head') fitTableRows(p, a);   // v3.15: Zeilenhöhe an Inhalt und Spaltenbreite anpassen
  if (op !== 'head') tableAfterChange(p, a);   // v3.18: Fortsetzungen angleichen, Zeilen zurückholen
  if (p.annots[tg.i] !== a){ selAnn = null; tblRef = null; drawAnnots(tg.pid); updateButtons(); msg('Tabelle: ' + txt); return; }
  selAnn = {pid:tg.pid, i:tg.i}; tblRef = nc ? {pid:tg.pid, i:tg.i, cell:nc} : null;
  drawAnnots(tg.pid); updateButtons(); msg('Tabelle: ' + txt + ' Strg+Z = rückgängig.');
}
function askTableSize(tg, a, R0, v1){
  const d = $('#dTblSize'), mm = pt => Math.round(pt*25.4/72*10)/10;
  $('#tsW').value = mm(R0.w); $('#tsH').value = mm(R0.h);
  $('#tsOk').onclick = () => {
    const w = parseFloat(String($('#tsW').value).replace(',', '.')), h = parseFloat(String($('#tsH').value).replace(',', '.'));
    if (!(w >= 5) || !(h >= 3)){ alert('Bitte Breite (ab 5 mm) und Höhe (ab 3 mm) eingeben.'); return; }
    d.close(); snap(); const W = w*72/25.4, H = h*72/25.4;
    a.p = [P(v1, [R0.x, R0.y]), P(v1, [R0.x + W, R0.y + H])];
    const p = pageById(tg.pid); setRowMin(p, a); fitTableRows(p, a); tableAfterChange(p, a);   // v3.15: neue Größe = Mindesthöhe, Inhalt passt weiter hinein
    selAnn = {pid:tg.pid, i:tg.i}; drawAnnots(tg.pid); updateButtons(); msg(`Tabelle: Größe ${String(mm(W)).replace('.', ',')} × ${String(mm(H)).replace('.', ',')} mm. Strg+Z = rückgängig.`);
  };
  $('#tsCancel').onclick = () => d.close();
  $('#tsW').onkeydown = $('#tsH').onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); $('#tsOk').click(); } };
  d.showModal(); $('#tsW').focus(); $('#tsW').select();
}
$$('#tableProps [data-tbl]').forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => tableOp(b.dataset.tbl); });
// Kontextmenü (Rechtsklick auf eine Tabelle)
function closeCtx(){ $('#ctxMenu').classList.remove('open'); }
function openTableMenu(ev, pid, i, cell){
  const m = $('#ctxMenu'), a = pageById(pid).annots[i]; tblRef = {pid, i, cell}; selAnn = {pid, i}; drawAnnots(pid); updateButtons();
  const tg = {pid, i, cell}, where = cell ? ` (Zeile ${cell[0]+1}, Spalte ${cell[1]+1})` : '';
  const items = [['rowAbove','＋ Zeile oberhalb einfügen'], ['rowBelow','＋ Zeile unterhalb einfügen'], ['rowDel','− Diese Zeile löschen'], '-',
    ['colLeft','＋ Spalte links einfügen'], ['colRight','＋ Spalte rechts einfügen'], ['colDel','− Diese Spalte löschen'], '-',
    ['head', a.head ? 'Kopfzeile ausschalten' : 'Kopfzeile einschalten'], ['even','⇔ Spalten/Zeilen gleich verteilen'], ['size','⤢ Größe der Tabelle…'], '-', ['del','✕ Ganze Tabelle löschen']];
  m.innerHTML = `<h6>Tabelle${where}</h6>`;
  for (const it of items){ if (it === '-'){ m.append(document.createElement('hr')); continue; }
    const b = document.createElement('button'); b.textContent = it[1];
    b.onclick = () => { closeCtx(); if (it[0] === 'del'){ selAnn = {pid, i}; deleteAnn(); } else tableOp(it[0], tg); }; m.append(b); }
  m.classList.add('open');
  const r = m.getBoundingClientRect(); m.style.left = Math.min(ev.clientX, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(ev.clientY, innerHeight - r.height - 8) + 'px';
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctxMenu')) closeCtx(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCtx(); }, true);
$('#view').addEventListener('scroll', closeCtx);
/* ---------- Sonderzeichen, Hoch-/Tiefstellen, Formel-Kürzel ---------- */
const SUP = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻','=':'⁼','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ','a':'ᵃ','b':'ᵇ','c':'ᶜ','d':'ᵈ','e':'ᵉ','f':'ᶠ','g':'ᵍ','h':'ʰ','j':'ʲ','k':'ᵏ','l':'ˡ','m':'ᵐ','o':'ᵒ','p':'ᵖ','r':'ʳ','s':'ˢ','t':'ᵗ','u':'ᵘ','v':'ᵛ','w':'ʷ','x':'ˣ','y':'ʸ','z':'ᶻ','A':'ᴬ','B':'ᴮ','D':'ᴰ','E':'ᴱ','G':'ᴳ','H':'ᴴ','I':'ᴵ','J':'ᴶ','K':'ᴷ','L':'ᴸ','M':'ᴹ','N':'ᴺ','O':'ᴼ','P':'ᴾ','R':'ᴿ','T':'ᵀ','U':'ᵁ','V':'ⱽ','W':'ᵂ'};
const SUB = {'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','−':'₋','=':'₌','(':'₍',')':'₎','a':'ₐ','e':'ₑ','o':'ₒ','x':'ₓ','h':'ₕ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','p':'ₚ','s':'ₛ','t':'ₜ','i':'ᵢ','j':'ⱼ','r':'ᵣ','u':'ᵤ','v':'ᵥ'};
const UNSUP = Object.fromEntries(Object.entries(SUP).map(([k,v]) => [v,k])), UNSUB = Object.fromEntries(Object.entries(SUB).map(([k,v]) => [v,k]));
const GREEK = {alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',eta:'η',theta:'θ',kappa:'κ',lambda:'λ',mu:'µ',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',phi:'φ',omega:'ω',Gamma:'Γ',Delta:'Δ',Theta:'Θ',Lambda:'Λ',Pi:'Π',Sigma:'Σ',Phi:'Φ',Omega:'Ω',
  sqrt:'√',cbrt:'∛',inf:'∞',sum:'∑',int:'∫',deg:'°',approx:'≈',pm:'±',times:'×',cdot:'·',div:'÷',le:'≤',ge:'≥',ne:'≠',to:'→',diam:'⌀',angle:'∠',perp:'⊥',parallel:'∥',permille:'‰'};
const CHARSETS = {
  'Elektro': 'Ω µ ° ± × · ÷ ≈ ≠ ≤ ≥ √ ∞ Δ φ π ∠ ⌀ ~ ∿ ‰ → ↔ ⇒ ⊥ ∥ ≙ ↯'.split(' '),
  'Hoch/Tief': '⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ⁺ ⁻ ⁼ ⁽ ⁾ ⁿ ₀ ₁ ₂ ₃ ₄ ₅ ₆ ₇ ₈ ₉ ₊ ₋ ₌ ₍ ₎ ₙ ₓ'.split(' '),
  'Griechisch': 'α β γ δ ε η θ κ λ µ ν π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Π Σ Φ Ψ Ω'.split(' '),
  'Mathe': '√ ∛ ∜ ∑ ∏ ∫ ∂ ∞ ≈ ≡ ≠ ∝ ± ∓ · × ÷ ½ ⅓ ¼ ¾ ∈ ∉ ⊂ ∩ ∪ ∅ ∀ ∃ ∡ ‖ ⌊ ⌋'.split(' '),
  'Pfeile': '→ ← ↑ ↓ ↔ ↕ ⇒ ⇐ ⇔ ↗ ↘ ↙ ↖ ↺ ↻ ⟶'.split(' ')
};
