// ===== Mehrfachauswahl (v3.25): Auswahlrahmen aufziehen, Strg/Umschalt+Klick, mehrere Elemente gemeinsam bearbeiten =====
// multi = {pid, ids:Set} – gewählte Elemente auf einer Seite. selAnn bleibt das zuletzt angeklickte (Werkzeugleiste zeigt dessen Werte).
let multi = null, multiLast = null;
function multiActive(){
  if (!multi || editing || !selAnn || selAnn.pid !== multi.pid || !multi.ids.has(selAnn.i) || multi.ids.size < 2) return false;
  const p = pageById(multi.pid); if (!p) return false;
  for (const i of multi.ids) if (!p.annots[i]) return false;   // nach Rückgängig o. Ä. veraltet → nicht mehr aktiv
  return true;
}
function multiList(){ const p = pageById(multi.pid); return [...multi.ids].sort((x, y) => x - y).map(i => ({i, a:p.annots[i]})); }
// Was Rahmen und Strg+A erfassen: keine Radierer-Abdeckungen, keine leeren Abdeckungen (Löschen holte sonst das Original zurück)
function multiPickable(a){ return !!a && !a.tmp && !a.mask && !(a.t === 'text' && a.cover && !(a.text || '').trim()); }
function multiSet(pid, ids, primary){
  const p = pageById(pid); if (!p) return;
  ids = [...new Set(ids)].filter(i => p.annots[i]);
  if (!ids.length){ multi = null; selAnn = null; drawAnnots(pid); updateButtons(); return; }
  const prim = ids.includes(primary) ? primary : ids[ids.length - 1];
  multi = ids.length > 1 ? {pid, ids:new Set(ids)} : null;
  selAnn = {pid, i:prim}; drawAnnots(pid); updateButtons(); syncPropsFrom(p.annots[prim]);
  if (multi) msg(`${ids.length} Elemente gewählt: Schrift, Größe, Farbe und Strich gelten für alle. Ziehen oder Pfeiltasten = verschieben, Entf = löschen, Strg/Umschalt+Klick = hinzufügen/entfernen.`);
}
// Auswahl über die Objekte setzen (Indizes ändern sich, wenn nicht gebrauchte PDF-Zeilen zurückgesetzt werden)
function multiSetObjs(pid, objs, prim){
  multiDrop(objs); const p = pageById(pid); if (!p) return;
  multiSet(pid, objs.map(a => p.annots.indexOf(a)).filter(i => i >= 0), p.annots.indexOf(prim));
}
function multiCurObjs(id){
  const p = pageById(id);
  return multiActive() && multi.pid === id ? multiList().map(o => o.a) : (selAnn && selAnn.pid === id && p.annots[selAnn.i] ? [p.annots[selAnn.i]] : []);
}
// Strg/Umschalt+Klick: Element hinzufügen oder wieder herausnehmen
function multiToggle(id, i){
  const a = pageById(id).annots[i], cur = multiCurObjs(id), k = cur.indexOf(a);
  if (k >= 0) cur.splice(k, 1); else cur.push(a);
  multiSetObjs(id, cur, k >= 0 ? cur[cur.length - 1] : a);
}

/* ---------- v3.26: Originalzeilen der PDF, die der Rahmen zu Textfeldern gemacht hat ---------- */
// Solange keine davon geändert wurde, werden sie beim Abwählen wieder zur unveränderten Originalzeile.
let convPending = [], convLen = -1, convDirty = false;   // [{pid, a}]
function multiKeep(a){ convPending = a ? convPending.filter(c => c.a !== a) : []; }   // geändert → bleibt (snap, Bearbeiten)
function multiDrop(keep){
  if (!convPending.length) return 0;
  const left = [], pids = new Set(); let n = 0;
  for (const c of convPending){
    if (keep.includes(c.a)){ left.push(c); continue; }
    const p = pageById(c.pid), k = p ? p.annots.indexOf(c.a) : -1;
    if (k >= 0){ p.annots.splice(k, 1); n++; pids.add(c.pid); }
  }
  convPending = left;
  if (n){
    if (!left.length && undoStack.length === convLen){ undoStack.pop(); dirty = convDirty; }   // kein leerer Rückgängig-Schritt
    multi = null; selAnn = null; pids.forEach(pid => drawAnnots(pid)); updateButtons();
  }
  return n;
}
// Liegt ≥ 60 % von bb im Rahmen r? (Linien: Breite/Höhe mind. 1)
function multiInside(bb, r){
  const bw = Math.max(1, bb.w), bh = Math.max(1, bb.h);
  const ix = Math.max(0, Math.min(bb.x + bw, r.x + r.w) - Math.max(bb.x, r.x)), iy = Math.max(0, Math.min(bb.y + bh, r.y + r.h) - Math.max(bb.y, r.y));
  return ix * iy >= 0.6 * bw * bh;
}
// Noch nicht bearbeitete Originalzeilen im Rahmen (point = nur die Zeile unter dem Klickpunkt)
async function bandLines(id, r, point){
  const p = pageById(id); if (!p || !sources[p.src]) return [];
  if (!linesCache[id] || !linesCache[id].length) linesCache[id] = await textLines(id);
  if (point){ const h = lineAt(id, [r.x, r.y]); return h ? [h] : []; }
  const vp = pageEls.get(id).vp, used = usedLines(p), out = [];
  linesCache[id].forEach((ln, k) => { if (!used.has(k) && multiInside(lineViewRect(ln, vp), r)) out.push({ln, k}); });
  return out;
}
async function convertLines(id, hits){
  const p = pageById(id); await renderPage(id);
  const prev = convPending, d0 = dirty;
  snap();
  const made = hits.map(h => lineToAnn(id, h.ln, h.k).a); p.annots.push(...made);
  convPending = prev.concat(made.map(a => ({pid:id, a}))); convLen = undoStack.length; convDirty = prev.length ? convDirty : d0;
  return made;
}
function multiSelectAll(id){
  const p = pageById(id); if (!p) return;
  if (editing) commitEdit();
  const ids = []; p.annots.forEach((a, i) => { if (multiPickable(a)) ids.push(i); });
  if (!ids.length){ msg('Auf dieser Seite gibt es keine eigenen Elemente.'); return; }
  multiSet(id, ids, ids[ids.length - 1]);
  if (ids.length === 1) msg('1 Element gewählt.');
}
// Rahmen jedes gewählten Elements (Anfasser zum Drehen/Größe nur bei Einzelauswahl)
function multiDraw(svg, p, e){
  for (const i of multi.ids){
    const g = svg.querySelector(`g[data-i="${i}"]`); let bb; try { bb = annBox(p.annots[i], e.vp, g); } catch(_){ continue; }
    el('rect', {x:bb.x-3, y:bb.y-3, width:bb.w+6, height:bb.h+6, class:'selbox' + (i === selAnn.i ? '' : ' multi')}, svg);
  }
}

/* ---------- Auswahlrahmen aufziehen ---------- */
function startBand(ev, id, add){
  const e = pageEls.get(id), p = pageById(id), v0 = vpt(ev, id), pid = ev.pointerId;
  const base = add ? multiCurObjs(id) : [];
  if (!add){ multiDrop([]); multi = null; selAnn = null; drawAnnots(id); updateButtons(); }
  let r = null;
  try { e.svg.setPointerCapture(pid); } catch(_){}
  e.svg.onpointermove = me => { if (me.pointerId !== pid) return;
    const v = vpt(me, id); r = {x:Math.min(v0[0], v[0]), y:Math.min(v0[1], v[1]), w:Math.abs(v[0]-v0[0]), h:Math.abs(v[1]-v0[1])};
    if (r.w < 4 && r.h < 4) return;
    let b = e.svg.querySelector('rect.band'); if (!b) b = el('rect', {class:'band'}, e.svg);
    b.setAttribute('x', r.x); b.setAttribute('y', r.y); b.setAttribute('width', r.w); b.setAttribute('height', r.h); };
  e.svg.onpointerup = e.svg.onpointercancel = async ue => { if (ue.pointerId !== pid) return;
    e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null;
    e.svg.querySelector('rect.band')?.remove();
    const tiny = !r || (r.w < 4 && r.h < 4);
    if (ue.type !== 'pointerup' || (tiny && !add)) return;   // nur geklickt: Auswahl aufgehoben (wie bisher)
    // erfasst wird, was zu mindestens 60 % im Rahmen liegt (Linien: Länge im Rahmen)
    const hit = [];
    if (!tiny) p.annots.forEach((a, i) => { if (!multiPickable(a)) return;
      const g = e.svg.querySelector(`g[data-i="${i}"]`); if (!g) return;
      let bb; try { bb = annBox(a, e.vp, g); } catch(_){ return; }
      if (multiInside(bb, r)) hit.push(a); });
    // v3.26: Originalzeilen der PDF direkt mit erfassen (Strg/Umschalt+Klick auf eine Zeile = nur diese)
    let lines = []; try { lines = await bandLines(id, tiny ? {x:v0[0], y:v0[1], w:0, h:0} : r, tiny); } catch(err){ console.warn('Textzeilen nicht lesbar', err); }
    if (lines.length) hit.push(...await convertLines(id, lines));
    if (!hit.length){ if (!tiny) msg('Im Rahmen liegt kein Element. Elemente müssen größtenteils im Rahmen liegen.'); return; }
    multiSetObjs(id, base.concat(hit), hit[hit.length - 1]);
    if (base.length + hit.length === 1) msg('1 Element gewählt.');
  };
}

/* ---------- Gemeinsam verschieben ---------- */
function startMultiDrag(ev, id, i){
  const p = pageById(id), e = pageEls.get(id), v0 = vpt(ev, id), pid = ev.pointerId;
  const list = multiList(), orig = list.map(o => o.a.p.map(q => q.slice()));
  let moved = false;
  try { e.svg.setPointerCapture(pid); } catch(_){}
  e.svg.onpointermove = me => { if (me.pointerId !== pid) return;
    const v = vpt(me, id), dx = v[0]-v0[0], dy = v[1]-v0[1];
    if (!moved && Math.hypot(dx, dy) < 2) return;
    if (!moved){ snap(); moved = true; }
    const o = P(e.vp, [0,0]), d = P(e.vp, [dx,dy]), ddx = d[0]-o[0], ddy = d[1]-o[1];
    list.forEach((x, k) => { x.a.p = orig[k].map(q => [q[0]+ddx, q[1]+ddy]); });
    drawAnnots(id); };
  e.svg.onpointerup = e.svg.onpointercancel = ue => { if (ue.pointerId !== pid) return;
    e.svg.onpointermove = e.svg.onpointerup = e.svg.onpointercancel = null;
    if (moved){ list.forEach(x => { if (x.a.t === 'table') tableAfterChange(p, x.a); }); drawAnnots(id); }
    else if (ue.type === 'pointerup'){ const a = p.annots[i]; multiSetObjs(id, [a], a); if (lastDown && selAnn) lastDown.i = selAnn.i; }   // nur geklickt = nur dieses Element (Doppelklick bearbeitet es dann)
  };
}
// Pfeiltasten (Rückgängig-Schritt setzt der Aufrufer)
function multiNudge(dv){
  const vp = pageEls.get(multi.pid).vp, o = P(vp, [0,0]), d = P(vp, dv);
  multiList().forEach(({a}) => { a.p = a.p.map(q => [q[0]+d[0]-o[0], q[1]+d[1]-o[1]]); });
  drawAnnots(multi.pid);
}

/* ---------- Gemeinsam löschen ---------- */
function multiDelete(){
  const pid = multi.pid, p = pageById(pid), list = multiList().reverse();
  snap(); let gone = 0, cleared = 0;
  for (const {i, a} of list){
    // wie v3.23: bearbeitete PDF-Zeile → nur den Text leeren, die Abdeckung bleibt (sonst käme die Originalzeile zurück)
    if (a.t === 'text' && a.cover && !a.math && (a.text || '').trim()){ a.text = ''; ['colors', 'scr', 'cb', 'ci', 'cu', 'cz'].forEach(k => delete a[k]); cleared++; }
    else { p.annots.splice(i, 1); gone++; }
  }
  multi = null; selAnn = null; drawAnnots(pid); updateButtons();
  msg(cleared ? `${gone + cleared} Elemente gelöscht (bei ${cleared} bearbeiteten PDF-Zeilen bleibt die Abdeckung). Strg+Z = rückgängig.`
              : `${gone} Elemente gelöscht. Strg+Z = rückgängig.`);
}

/* ---------- Gemeinsam formatieren (aus applyProp) ---------- */
function multiApply(k, v){
  const now = Date.now(), key = [...multi.ids].join(',');
  if (!(multiLast && multiLast.k === k && multiLast.key === key && now - multiLast.t < 2000)) snap();   // Farbregler: ein Schritt
  multiLast = {k, key, t:now};
  for (const {a} of multiList()){
    if (k === 'color' && a.color !== undefined){ a.color = v; delete a.colors; }
    if (k === 'width' && a.w !== undefined) a.w = a.t === 'table' ? v : (a.op ? Math.max(6, v*4) : v);   // Textmarker bleibt breit
    if ((a.t === 'text' || a.t === 'table') && (k === 'fam' || k === 'size')) a[k] = v;
    if (a.t === 'text' && ['size', 'bold', 'ital', 'under'].includes(k)){ a[k] = v; styleClear(a, k); }
  }
  drawAnnots(multi.pid);
}
