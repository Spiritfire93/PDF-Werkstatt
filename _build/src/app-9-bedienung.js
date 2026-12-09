// ===== App: OCR, Lineale, Suchen, Bedienung und Start =====
/* ---------- OCR ---------- */
let ocrWorker = null, ocrLang = null, lastOcrText = '';
async function getOcr(lang, onProg){
  if (ocrWorker && ocrLang === lang) return ocrWorker;
  if (ocrWorker){ await ocrWorker.terminate(); ocrWorker = null; }
  // Ein einziges Worker-Skript: Sprachdaten + Tesseract-Kern + Tesseract-Worker (keine Nachlade-Zugriffe nötig)
  const wrapper = `const L={deu:"${dataText('d-deu').replace(/\s+/g,'')}",eng:"${dataText('d-eng').replace(/\s+/g,'')}"};
const F=self.fetch.bind(self);
self.fetch=(u,o)=>{const m=String(u).match(/^offline:\\/\\/lang\\/(\\w+)\\.traineddata/);if(!m)return F(u,o);
const b=atob(L[m[1]]),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return Promise.resolve(new Response(a));};
` + dataText('d-tcore') + '\n;\n' + dataText('d-tworker');
  ocrWorker = await Tesseract.createWorker(lang, 1, {
    workerPath: blobUrl(wrapper, 'text/javascript'), corePath: 'eingebettet.js', langPath: 'offline://lang',
    workerBlobURL: false, cacheMethod: 'none', gzip: true, logger: m => onProg && onProg(m)});
  ocrLang = lang; return ocrWorker;
}
$('#bOcr').onclick = () => { $('#oBar').style.width = '0'; $('#oStat').textContent = ''; $('#oGo').disabled = false; $('#dOcr').showModal(); };
$('#oClose').onclick = () => $('#dOcr').close();
$('#oText').onclick = () => { $('#ocrText').value = lastOcrText; $('#dOcrText').showModal(); };
$('#otCopy').onclick = () => { $('#ocrText').select(); navigator.clipboard?.writeText(lastOcrText).catch(()=>document.execCommand('copy')); msg('Text kopiert.'); };
$('#oGo').onclick = async () => {
  const which = $('#oWhich').value, lang = $('#oLang').value, skip = $('#oSkip').checked;
  const list = which === 'all' ? pages.slice() : which === 'sel' ? pages.filter(p=>selPages.has(p.id)) : pages.filter(p=>p.id===curId);
  if (!list.length){ $('#oStat').textContent = 'Keine Seiten ausgewählt.'; return; }
  $('#oGo').disabled = true; const bar = $('#oBar'), st = $('#oStat');
  let done = 0, skipped = 0; const texts = [];
  try {
    st.textContent = 'Lade Texterkennung …';
    const w = await getOcr(lang, m => { if (m.status === 'recognizing text') bar.style.width = ((done + m.progress)/list.length*100) + '%'; });
    let snapped = false;   // v3.0: Rückgängig-Schritt erst, wenn wirklich eine Seite erkannt wird (sonst leerer Schritt + „ungespeichert“)
    for (const p of list){
      const n = pages.indexOf(p) + 1; st.textContent = `Seite ${n} (${done+1} von ${list.length}) …`;
      const pdfPage = await pp(p);
      if (skip && !p.ocr){ const tc = await pdfPage.getTextContent(); const chars = tc.items.reduce((s,it)=>s+(it.str||'').trim().length, 0); if (chars > 20){ skipped++; done++; continue; } }
      const R = rotOf(p), v1 = pdfPage.getViewport({scale:1, rotation:R});
      const scale = Math.min(300/72, 5000 / Math.max(v1.width, v1.height));
      const vp = pdfPage.getViewport({scale, rotation:R});
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,cv.width,cv.height);
      await pdfPage.render({canvasContext: ctx, viewport: vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE}).promise;
      await w.setParameters({user_defined_dpi: String(Math.round(72*scale)), tessedit_pageseg_mode: '3'});
      const {data} = await w.recognize(cv, {pdfTitle: 'OCR', pdfTextOnly: true}, {pdf: true, text: true, blocks: true});
      const key = nid('ocr'); store[key] = {pdf: new Uint8Array(data.pdf), text: data.text};
      try { store[key].words = ocrWordsFromBlocks(data.blocks, v1, scale); } catch(e){ console.warn('OCR-Wortlage nicht lesbar', e); }   // v3.16: deckungsgleiche Lage
      if (!snapped){ snap(); snapped = true; }
      p.ocr = key; p.ocrR = R; texts.push(`--- Seite ${n} ---\n${data.text.trim()}`);
      cv.width = cv.height = 0; done++; bar.style.width = (done/list.length*100) + '%';
    }
    lastOcrText = texts.join('\n\n'); $('#oText').disabled = !texts.length;
    st.textContent = `Fertig: ${texts.length} Seite(n) erkannt` + (skipped ? `, ${skipped} übersprungen (hatten schon Text)` : '') + '. Jetzt „Speichern“, damit die PDF durchsuchbar wird.';
    bar.style.width = '100%'; buildThumbs(); msg('OCR fertig – der erkannte Text ist jetzt auch hier durchsuchbar und mit „Text bearbeiten“ änderbar.');
    list.forEach(p => delete linesCache[p.id]); if (search.q) refreshSearchSoon();
  } catch(e){ console.error(e); st.textContent = 'Fehler bei der Texterkennung: ' + (e.message || e); }
  $('#oGo').disabled = false;
};

/* ---------- Lineale (cm, skalieren mit dem Zoom) ---------- */
let rulersOn = true, mouseV = null;
function drawRulers(){
  if (!rulersOn) return;
  const top = $('#rulTop'), left = $('#rulLeft');
  for (const [cv, horiz] of [[top, true], [left, false]]){
    const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) continue;
    if (cv.width !== Math.round(W*DPR) || cv.height !== Math.round(H*DPR)){ cv.width = Math.round(W*DPR); cv.height = Math.round(H*DPR); }
    const c = cv.getContext('2d'); c.setTransform(DPR,0,0,DPR,0,0); c.clearRect(0,0,W,H);
    const el0 = pageEls.get(curId); if (!el0) continue;
    const pr = el0.div.getBoundingClientRect(), cr = cv.getBoundingClientRect();
    const o = horiz ? pr.left - cr.left : pr.top - cr.top, len = horiz ? pr.width : pr.height, L = horiz ? W : H;
    const pxmm = zoom * 72 / 25.4;
    // Seite hell hinterlegen
    c.fillStyle = '#ffffff'; if (horiz) c.fillRect(o, 0, len, H); else c.fillRect(0, o, W, len);
    const steps = [1, 2, 5, 10, 20, 50, 100]; const minor = steps.find(s => s*pxmm >= 5) || 100;
    const major = minor === 1 ? 10 : minor === 2 ? 10 : minor === 5 ? 10 : minor*5;
    c.strokeStyle = '#8a9099'; c.fillStyle = '#3d4450'; c.lineWidth = 1; c.font = '10px Segoe UI, Arial, sans-serif';
    const from = Math.floor(-o / pxmm / minor) * minor, to = Math.ceil((L - o) / pxmm / minor) * minor;
    c.beginPath();
    for (let mm = from; mm <= to; mm += minor){
      const x = Math.round(o + mm*pxmm) + 0.5; const isMaj = mm % major === 0, isHalf = !isMaj && major % (minor*2) === 0 && mm % (major/2) === 0;
      const t = isMaj ? 10 : isHalf ? 6 : 3; const S = horiz ? H : W;
      if (horiz){ c.moveTo(x, S); c.lineTo(x, S - t); } else { c.moveTo(S, x); c.lineTo(S - t, x); }
      if (isMaj){ const lab = String(Math.round(mm/10*100)/100).replace('.', ',');
        if (horiz) c.fillText(lab, x + 2, 10); else { c.save(); c.translate(10, x + 2); c.rotate(-Math.PI/2); c.textAlign = 'right'; c.fillText(lab, 0, 0); c.restore(); } }
    }
    c.stroke();
    if (mouseV){ const m = horiz ? mouseV[0] - cr.left : mouseV[1] - cr.top; c.strokeStyle = '#e03131'; c.beginPath(); if (horiz){ c.moveTo(m+0.5, 0); c.lineTo(m+0.5, H); } else { c.moveTo(0, m+0.5); c.lineTo(W, m+0.5); } c.stroke(); }
  }
}
let rulRaf = 0; function rulersSoon(){ if (!rulRaf) rulRaf = requestAnimationFrame(() => { rulRaf = 0; drawRulers(); }); }
$('#view').addEventListener('scroll', () => { rulersSoon(); detailSoon(); });
$('#view').addEventListener('pointermove', e => { mouseV = [e.clientX, e.clientY]; rulersSoon(); });
$('#view').addEventListener('pointerleave', () => { mouseV = null; rulersSoon(); });
window.addEventListener('resize', rulersSoon);
$('#bMarg').onclick = () => { marginsOn = !marginsOn; $('#bMarg').classList.toggle('on', marginsOn); pages.forEach(p => drawAnnots(p.id)); msg(marginsOn ? 'Seitenränder an: neue Texte und Tabellen bleiben innerhalb der Ränder.' : 'Seitenränder aus.'); };
$('#bRul').onclick = () => { rulersOn = !rulersOn; $('#bRul').classList.toggle('on', rulersOn); $('#vwrap').classList.toggle('norul', !rulersOn); if (rulersOn) rulersSoon(); };

/* ---------- Suchen ---------- */
const search = {q:'', hits:[], cur:-1, run:0};
function subQuad(L, a, b){
  // Position innerhalb der Zeile: Schriftbreiten messen; bei Blocksatz den Zusatzabstand auf die Leerzeichen verteilen
  mctx.font = `100px ${CSSFAM.sans}`;
  const A = Math.hypot(L.x1-L.x0, L.y1-L.y0) / L.size * 100, N = mctx.measureText(L.str).width || 1;
  const sp = (L.str.match(/ /g) || []).length, extra = sp && A > N*1.03 ? (A - N) / sp : 0;
  const pos = k => { const pre = L.str.slice(0, k); const n = mctx.measureText(pre).width; return extra ? n + (pre.match(/ /g) || []).length*extra : n * A / N; };
  const f0 = Math.min(1, pos(a) / A), f1 = Math.min(1, pos(b) / A);
  const S = {...L, x0: L.x0 + (L.x1-L.x0)*f0, y0: L.y0 + (L.y1-L.y0)*f0, x1: L.x0 + (L.x1-L.x0)*f1, y1: L.y0 + (L.y1-L.y0)*f1};
  return lineQuad(S);
}
const norm = t => t.toLowerCase().replace(/\u00ad/g, '');
async function runSearch(quiet){
  const q = norm($('#q').value.trim()), run = ++search.run;
  const prev = new Set(search.hits.map(h => h.pid));
  search.q = q; search.hits = []; search.cur = -1;
  if (q.length >= 1 && pages.length){
    $('#qInfo').textContent = 'suche …';
    for (const p of pages){
      const lines = await textLines(p.id); if (run !== search.run) return;
      // bearbeitete Originalzeilen auslassen (dort steht jetzt der neue Text)
      const used = usedLines(p);
      const found = [];
      lines.forEach((L, li) => { if (used.has(li)) return; const t = norm(L.str); let k = t.indexOf(q);
        while (k >= 0){ found.push({pid:p.id, quad: subQuad(L, k, k+q.length)}); k = t.indexOf(q, k+1); } });
      // geänderter und selbst eingefügter Text
      const v1 = vpOf(p, 1);
      p.annots.forEach(a => { if (a.t !== 'text' || !a.text) return;
        const b = V(v1, a.p[0]);
        if (!a.math){   // v3.14: Treffer über das Textlayout (weicher Umbruch, Listen, Drehung)
          const Ly = layText(a, 1), t = norm(a.text); let k = t.indexOf(q);
          while (k >= 0){ const q0 = Ly.pos(k), q1 = Ly.pos(k + q.length), ln = Ly.lines[q0.i];
            const x0 = b[0] + q0.x, x1 = b[0] + (q1.i === q0.i ? q1.x : ln.x + ln.w), yb = b[1] + Ly.lines[q0.i].y, yt = yb - a.size*0.92, yd = yb + a.size*0.26;
            found.push({pid:p.id, quad: [[x0,yt],[x1,yt],[x1,yd],[x0,yd]].map(v => P(v1, rotPt(v, b, a.rot || 0)))});
            k = t.indexOf(q, k+1); }
          return; }
        mctx.font = `${a.ital?'italic ':''}${a.bold?'bold ':''}${a.size}px ${famOf(a)}`;
        const st0 = lineStarts(a.text), fo = fontStr(a);
        a.text.split('\n').forEach((ln, i) => { const t = norm(ln); let k = t.indexOf(q);
          while (k >= 0){
            const x0 = b[0] + richWidth(ln, st0[i], a.scr, k, a.size, fo), x1 = b[0] + richWidth(ln, st0[i], a.scr, k + q.length, a.size, fo);
            const yb = b[1] + i*LH*a.size, yt = yb - a.size*0.92, yd = yb + a.size*0.26;
            found.push({pid:p.id, quad: [[x0,yt],[x1,yt],[x1,yd],[x0,yd]].map(v => P(v1, v))});
            k = t.indexOf(q, k+1); } }); });
      // in Lesereihenfolge sortieren (oben nach unten, links nach rechts)
      found.forEach(h => { const v = V(v1, h.quad[0]); h.sy = v[1]; h.sx = v[0]; });
      found.sort((A, B) => Math.abs(A.sy - B.sy) > 3 ? A.sy - B.sy : A.sx - B.sx);
      search.hits.push(...found);
    }
  }
  const now = new Set(search.hits.map(h => h.pid));
  new Set([...prev, ...now]).forEach(id => drawAnnots(id));
  if (quiet){ $('#qInfo').textContent = search.hits.length ? `${search.hits.length} Treffer` : 'nicht gefunden'; return; }
  if (search.hits.length){ const ci = pages.findIndex(p => p.id === curId); const k = search.hits.findIndex(h => pages.findIndex(p=>p.id===h.pid) >= ci); gotoHit(k < 0 ? 0 : k); }
  else $('#qInfo').textContent = q ? 'nicht gefunden' : '';
}
function gotoHit(k){
  if (!search.hits.length) return;
  const old = search.hits[search.cur];
  search.cur = (k + search.hits.length) % search.hits.length; const h = search.hits[search.cur];
  if (old && old.pid !== h.pid) drawAnnots(old.pid);
  drawAnnots(h.pid);
  const e = pageEls.get(h.pid); const pts = h.quad.map(q => V(e.vp, q)); const y = Math.min(...pts.map(q=>q[1])), x = Math.min(...pts.map(q=>q[0]));
  const v = $('#view'); v.scrollTop = e.div.offsetTop + y - v.clientHeight/3; v.scrollLeft = Math.max(0, e.div.offsetLeft + x - v.clientWidth/2);
  curId = h.pid; updateInfo();
  $('#qInfo').textContent = `${search.cur+1} von ${search.hits.length}`;
}
let qT; $('#q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(runSearch, 250); });
$('#q').addEventListener('keydown', e => {
  if (e.key === 'Enter'){ e.preventDefault(); if (norm($('#q').value.trim()) !== search.q) runSearch(); else gotoHit(search.cur + (e.shiftKey ? -1 : 1)); }
  if (e.key === 'Escape'){ $('#q').value = ''; runSearch(); $('#q').blur(); }
});
$('#qNext').onclick = () => gotoHit(search.cur + 1); $('#qPrev').onclick = () => gotoHit(search.cur - 1);

/* ---------- Bedienung ---------- */
async function pickAndOpen(){
  if (!window.showOpenFilePicker) return $('#fOpen').click();
  try {
    const hs = await showOpenFilePicker({multiple:true, id:'pdfwerkstatt', types:[{description:'PDF-Dokumente', accept:{'application/pdf':['.pdf']}}]});
    const files = await Promise.all(hs.map(h => h.getFile()));
    await openFiles(files, hs[0]);
  } catch(e){ if (e.name !== 'AbortError'){ console.warn(e); $('#fOpen').click(); } }
}
$('#bOpen').onclick = pickAndOpen;
$('#bNew').onclick = openNewDialog; $('#bNewEmpty').onclick = openNewDialog;
$('#newOk').onclick = () => { $('#dNew').close(); newDocument($('#newFmt').value, document.querySelector('input[name=newOri]:checked').value === 'l', +$('#newN').value); };
$('#bAdd').onclick = () => $('#fAdd').click();
$('#fOpen').onchange = e => { const f = [...e.target.files]; e.target.value=''; openFiles(f); };
$('#fAdd').onchange = e => { const f = [...e.target.files]; e.target.value=''; insertFiles(f, curId); };
$('#bSave').onclick = () => save(); $('#bSaveAs').onclick = saveAs; updateSaveTitle();
$('#bUndo').onclick = undo; $('#bRedo').onclick = redo;
$('#bRotL').onclick = () => rotateSel(-90); $('#bRotR').onclick = () => rotateSel(90);
$('#bDel').onclick = deleteSel; $('#bDup').onclick = duplicateSel; $('#bBlank').onclick = insertBlank;
$('#bExtract').onclick = extract;
$('#bZoomIn').onclick = () => zoomStep(1); $('#bZoomOut').onclick = () => zoomStep(-1);
$('#zoomLbl').onclick = () => pages.length && setZoom(PT2PX);   // Klick auf die Prozentzahl = 100 %
$('#bFit').onclick = () => { if (!pages.length) return; const z0 = zoom; fitWidth(); const z = zoom; zoom = z0; setZoom(z); };
$('#bDelAnn').onclick = deleteAnn;
$$('#toolrow [data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
// Strg+Mausrad: um die Mausposition zoomen; schnelle Radbewegungen werden zusammengefasst
let wheelZ = null, wheelT = 0;
// Rechtsklick: laufende Aktion abbrechen und zum vorherigen Werkzeug zurück
$('#view').addEventListener('contextmenu', e => {
  e.preventDefault();
  // v1.27: Rechtsklick auf eine Tabelle = Tabellen-Menü (Zeilen/Spalten einfügen, löschen, Größe …)
  if (!drag && !angleDraft){
    const g = e.target.closest && e.target.closest('g.an'), pdiv = e.target.closest && e.target.closest('.page');
    let pid = pdiv && pdiv.dataset.id, i = g ? +g.dataset.i : -1;
    if (pid && i < 0 && editing && editing.cell && editing.pid === pid && e.target === editing.ta) i = editing.i;   // Rechtsklick in die gerade bearbeitete Zelle
    const a = pid && i >= 0 ? pageById(pid)?.annots[i] : null;
    if (a && a.t === 'table'){ const ed = pageEls.get(pid); openTableMenu(e, pid, i, cellAt(a, ed.vp, vpt(e, pid))); return; }
  }
  if (drag && drag.mode === 'create'){   // gerade aufgezogenes Element verwerfen
    const p = pageById(drag.id), el0 = pageEls.get(drag.id);
    if (el0){ el0.svg.onpointermove = el0.svg.onpointerup = null; }
    if (p && p.annots[drag.i]){ p.annots.splice(drag.i, 1); undoStack.pop(); }
    const id = drag.id; drag = null; drawAnnots(id);
  }
  if (angleDraft) cancelAngleDraft();
  if (areaDraft) cancelAreaDraft();   // v3.28
  pendingImg = null; pendingFormula = null; calibrating = false;
  const back = prevTool && prevTool !== tool ? prevTool : 'select';
  setTool(back);
  const btn = document.querySelector(`#toolrow [data-tool="${back}"]`);
  msg(`Abgebrochen – zurück zu „${btn ? btn.textContent.trim() : 'Auswahl'}“. ` + ($('#msg').textContent || ''));
});
$('#view').addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); if (!pages.length) return;
  wheelZ = Math.max(ZMIN, Math.min(ZMAX, (wheelZ || zoom) * (e.deltaY < 0 ? 1.1 : 1/1.1))); const at = [e.clientX, e.clientY];
  clearTimeout(wheelT); wheelT = setTimeout(() => { const z = wheelZ; wheelZ = null; setZoom(z, at); }, 60); }, {passive:false});
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ((e.ctrlKey||e.metaKey) && k === 'f' && pages.length){ e.preventDefault(); $('#q').focus(); $('#q').select(); return; }
  if ((e.ctrlKey||e.metaKey) && k === 's'){ e.preventDefault(); if (e.target.matches('input,select')) e.target.blur(); save(e.shiftKey); return; }
  if (e.target.matches('input,textarea,select')) return;
  if ((e.ctrlKey||e.metaKey) && k === 'z'){ e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.ctrlKey||e.metaKey) && k === 'y'){ e.preventDefault(); redo(); }
  else if ((e.ctrlKey||e.metaKey) && k === 's'){ e.preventDefault(); save(e.shiftKey); }
  else if ((e.ctrlKey||e.metaKey) && k === 'o'){ e.preventDefault(); pickAndOpen(); }
  else if ((e.ctrlKey||e.metaKey) && k === 'a' && tool === 'select' && pages.length && !thumbsActive){ e.preventDefault(); multiSelectAll(curId); }   // v3.25
  else if ((e.ctrlKey||e.metaKey) && k === 'd'){ e.preventDefault(); if (selAnn) duplicateAnns(); }   // v3.28 (Strg+C/X/V: kopieren.js)
  else if (e.key === 'Enter' && areaDraft){ e.preventDefault(); finishArea(); }   // v3.28: Fläche schließen
  else if (e.key === 'Escape' && areaDraft){ cancelAreaDraft(); msg('Fläche abgebrochen.'); }
  else if (e.key === 'Delete' || e.key === 'Backspace'){ if (selAnn){ e.preventDefault(); const c = pageById(selAnn.pid)?.annots[selAnn.i]?.t === 'count'; deleteAnn(); if (c){ pages.forEach(q => { if (pageEls.has(q.id) && q.annots.some(a => a.t === 'count')) drawAnnots(q.id); }); updateCountInfo(); } } else if (thumbsActive && selPages.size){ e.preventDefault(); deleteSel(); } }
  else if (e.key === 'Escape' && angleDraft){ cancelAngleDraft(); }
  else if (e.key === 'Escape'){ multiDrop([]); selAnn = null; pendingImg = null; setTool('select'); }
  else if (selAnn && e.key.startsWith('Arrow')){
    e.preventDefault(); const p = pageById(selAnn.pid), a = p.annots[selAnn.i], vp = pageEls.get(p.id).vp, st = e.shiftKey ? 10 : 1;
    const dv = {ArrowLeft:[-st,0], ArrowRight:[st,0], ArrowUp:[0,-st], ArrowDown:[0,st]}[e.key]; snap();
    if (multiActive()){ multiNudge(dv); return; }   // v3.25
    const o = P(vp,[0,0]), d = P(vp, dv); a.p = a.p.map(q => [q[0]+d[0]-o[0], q[1]+d[1]-o[1]]); drawAnnots(p.id);
  }
});
// Dateien hineinziehen
window.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')){ e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
window.addEventListener('drop', e => {
  if (!e.dataTransfer.files.length) return; e.preventDefault();
  const fs = [...e.dataTransfer.files];
  // Datei-Handle der ersten PDF merken (muss sofort im Drop-Ereignis abgefragt werden)
  const it = [...e.dataTransfer.items].find(i => i.kind === 'file' && (i.type === 'application/pdf'));
  const hp = it && it.getAsFileSystemHandle ? it.getAsFileSystemHandle().catch(() => null) : Promise.resolve(null); const pdfs = fs.filter(f => /\.pdf$/i.test(f.name) || f.type==='application/pdf'); const img = fs.find(f => /^image\/(png|jpeg)$/.test(f.type));
  if (pdfs.length){ if (pages.length && confirm('PDF in das aktuelle Dokument einfügen?\n\nOK = einfügen nach aktueller Seite\nAbbrechen = als neues Dokument öffnen')) insertFiles(pdfs, curId); else hp.then(h => openFiles(pdfs, h)); }
  else if (img && pages.length) loadImageFile(img);
});
window.addEventListener('beforeunload', e => { if (dirty){ e.preventDefault(); e.returnValue = ''; } });
// v3.0: Beim Schreiben (z. B. Bildschirmtastatur am Tablet ändert die Fenstergröße) nicht neu aufbauen –
// sonst wurde das Textfeld sofort geschlossen. Dann nur Lineale/Detailbild auffrischen.
let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!pages.length) return; if (editing){ rulersSoon(); detailSoon(); return; } rebuild({thumbs:false}); }, 200); });
$('#ver').textContent = 'v' + APP_VERSION;
$('#bHelp').onclick = () => $('#dHelp').showModal();   // v1.27
setTool('select'); updateButtons();
window.__app = {get pages(){return pages}, sources, store, buildPdf, openFiles, setTool, beginEditLine, textLines, linesCache, pageEls, get zoom(){return zoom}};