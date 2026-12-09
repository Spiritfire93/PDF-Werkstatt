// ===== v3.28: Elemente kopieren, ausschneiden, einfügen, duplizieren =====
/* Strg+C / Strg+X: gewählte Elemente (auch Mehrfachauswahl) in die interne Ablage; ihr Text kommt zusätzlich in die
   Windows-Zwischenablage. Strg+V: Liegt dort noch derselbe Text (oder gar keiner), werden die Elemente eingefügt –
   auf derselben Seite leicht versetzt, auf einer anderen Seite an derselben Stelle. Sonst wird eingefügt, was aus
   einem anderen Programm kommt: Bild (wie „Bild einfügen“: danach auf die Seite klicken) oder Text (neues Textfeld).
   Strg+D: Duplikat direkt daneben. Kopien sind immer unabhängig: eine bearbeitete PDF-Zeile wird zu einem normalen
   Textfeld (ohne Abdeckung), ein Tabellenteil zu einer eigenen Tabelle. */
let clip = null;          // {items:[Elemente als Kopie], pid, text, last:{pid, n}}
let lastPointer = null;   // {pid, pt} letzte Mausposition auf einer Seite (PDF-Punkt)

// ===== Kopie vorbereiten =====
function clipClean(a){
  const c = JSON.parse(JSON.stringify(a));
  if (c.t === 'text'){ ['cover', 'lineKey', 'lineKeys', 'orig', 'srcFont'].forEach(k => delete c[k]); }
  if (c.t === 'table'){ ['tid', 'contOf', 'headRep'].forEach(k => delete c[k]); }
  delete c.tmp; return c;
}
function clipText(objs){
  return objs.map(a => a.t === 'text' ? (a.text || '') : a.t === 'table' ? a.cells.map(r => r.join('\t')).join('\n') : a.t === 'field' ? (a.val || '') : '')
    .filter(s => s.trim()).join('\n');
}
function clipSource(){
  if (!selAnn || tool !== 'select' || editing) return [];
  return multiCurObjs(selAnn.pid).filter(a => multiPickable(a) && !(a.t === 'text' && !(a.text || '').trim() && !a.math));
}
// Kopieren; liefert den Text für die Zwischenablage (null = nichts gewählt)
function copySel(cut){
  const objs = clipSource();
  if (!objs.length){ msg('Kopieren: Erst Elemente wählen (Modus „Auswahl“).'); return null; }
  const text = clipText(objs) || `PDF-Werkstatt: ${objs.length} Element${objs.length === 1 ? '' : 'e'}`;
  clip = {items: objs.map(clipClean), pid: selAnn.pid, text, last: null};
  if (cut){ deleteAnn(); msg(`${objs.length} Element(e) ausgeschnitten. Strg+V = einfügen (auch auf einer anderen Seite).`); }
  else msg(`${objs.length} Element(e) kopiert. Strg+V = einfügen (auch auf einer anderen Seite), Strg+D = duplizieren.`);
  return text;
}

// ===== Einfügen =====
function pasteClip(targetId, items = clip && clip.items, offsetAlways = false){
  const p = pageById(targetId); if (!p || !items || !items.length) return;
  if (editing) commitEdit();
  const v1 = vpOf(p, 1);
  // Versatz: gleiche Seite → jedes Mal 10 pt weiter; andere Seite → erst an derselben Stelle
  let n = 0;
  if (!offsetAlways){ const same = clip.last && clip.last.pid === targetId; n = same ? clip.last.n + 1 : (targetId === clip.pid ? 1 : 0); clip.last = {pid: targetId, n}; }
  else n = 1;
  const add = items.map(x => JSON.parse(JSON.stringify(x)));
  // in Ansichtsrichtung verschieben, dann in die Seite einpassen
  let dx = 10*n, dy = 10*n;
  const vs = add.flatMap(a => a.p.map(q => V(v1, q))), xs = vs.map(q => q[0]), ys = vs.map(q => q[1]);
  const fit = (d, lo, hi, max) => { if (hi + d > max - 4) d -= hi + d - (max - 4); if (lo + d < 4) d += 4 - (lo + d); return d; };
  dx = fit(dx, Math.min(...xs), Math.max(...xs), v1.width); dy = fit(dy, Math.min(...ys), Math.max(...ys), v1.height);
  const o = P(v1, [0, 0]), d = P(v1, [dx, dy]), ddx = d[0]-o[0], ddy = d[1]-o[1];
  add.forEach(a => { a.p = a.p.map(q => [q[0]+ddx, q[1]+ddy]); if (a.t === 'field'){ a.name = fieldUniqueName(a.name); a.fid = nid('f'); } });
  if (tool !== 'select') setTool('select');
  snap(); p.annots.push(...add);
  scrollIntoViewIfNeeded(targetId);
  multiSetObjs(targetId, add, add[add.length-1]);
  if (add.some(a => a.t === 'count')){ pages.forEach(q => { if (pageEls.has(q.id) && q.annots.some(a => a.t === 'count')) drawAnnots(q.id); }); updateCountInfo(); }
  msg(`${add.length} Element(e) eingefügt. Ziehen oder Pfeiltasten = verschieben, Strg+Z = rückgängig.`);
}
function scrollIntoViewIfNeeded(id){ if (id !== curId && pageEls.has(id)) scrollToPage(id); }
function duplicateAnns(){
  const objs = clipSource(); if (!objs.length){ msg('Duplizieren: Erst Elemente wählen (Modus „Auswahl“).'); return; }
  const pid = selAnn.pid, keep = clip;
  clip = {items: objs.map(clipClean), pid, text: keep ? keep.text : '', last: null};
  pasteClip(pid, clip.items, true);
  clip = keep || clip;   // Strg+D ändert die Ablage für Strg+V nicht
}
// Text aus einem anderen Programm → neues Textfeld an der Mausposition (sonst oben links im sichtbaren Teil)
function pasteText(txt){
  const id = curId, p = pageById(id), e = pageEls.get(id); if (!p || !e) return;
  if (editing) commitEdit();
  let v;
  if (lastPointer && lastPointer.pid === id) v = V(e.vp, lastPointer.pt);
  else { const r = e.div.getBoundingClientRect(), vr = $('#view').getBoundingClientRect(); v = [Math.max(40*zoom, vr.left - r.left + 40), Math.max(60*zoom, vr.top - r.top + 60)]; }
  if (marginsOn) v = clampV(id, v, 30*zoom, LH*newTextSize*zoom);
  const a = {t:'text', p:[P(e.vp, v)], text: txt.replace(/\r\n?/g, '\n').replace(/\t/g, '    '), size:newTextSize, fam:state.fam, color:state.color};
  if (marginsOn){ const w = (marginBox(e.vp, zoom).x1 - v[0]) / zoom; if (w > newTextSize * 2) a.wrapW = w; }
  if (tool !== 'select') setTool('select');
  snap(); p.annots.push(a); selAnn = {pid:id, i:p.annots.length-1}; multi = null; drawAnnots(id); updateButtons(); syncPropsFrom(a);
  msg('Text aus der Zwischenablage als neues Textfeld eingefügt. Doppelklick = bearbeiten.');
}

// ===== Ereignisse =====
const clipTarget = e => e.target instanceof Element && e.target.matches('input, textarea, select, [contenteditable], [contenteditable] *');
document.addEventListener('copy', e => { if (clipTarget(e) || !clipSource().length) return; const t = copySel(false); if (t === null) return; e.preventDefault(); e.clipboardData.setData('text/plain', t); });
document.addEventListener('cut', e => { if (clipTarget(e) || !clipSource().length) return; const t = copySel(true); if (t === null) return; e.preventDefault(); e.clipboardData.setData('text/plain', t); });
document.addEventListener('paste', e => {
  if (clipTarget(e) || !pages.length || editing || document.querySelector('dialog[open]')) return;
  const dt = e.clipboardData, txt = dt ? dt.getData('text/plain') : '';
  const img = dt ? [...dt.files].find(f => /^image\/(png|jpeg)$/.test(f.type)) : null;
  e.preventDefault();
  if (clip && ((!txt && !img) || txt === clip.text)) return pasteClip(curId);
  if (img){ loadImageFile(img); return; }   // wie „Bild einfügen“: danach auf die Seite klicken
  if (txt.trim()) return pasteText(txt);
  if (clip) pasteClip(curId);
});
$('#view').addEventListener('pointermove', ev => {
  const d = ev.target instanceof Element && ev.target.closest('.page'); if (!d) return;
  const e = pageEls.get(d.dataset.id); if (e) lastPointer = {pid: d.dataset.id, pt: P(e.vp, vpt(ev, d.dataset.id))};
}, {passive:true});
// Knöpfe im Menü „Bearbeiten & Seiten“ (ohne Tastatur: nur interne Ablage, Text zusätzlich in die Zwischenablage, falls erlaubt)
$('#bCopy').onclick = () => { const t = copySel(false); if (t && navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {}); };
$('#bPaste').onclick = () => { if (clip) pasteClip(curId); else msg('Einfügen: Erst etwas kopieren. Aus anderen Programmen mit Strg+V einfügen.'); };
$('#bDupAnn').onclick = duplicateAnns;
