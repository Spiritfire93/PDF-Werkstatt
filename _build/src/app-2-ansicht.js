// ===== App: Ansicht, Zoom, Miniaturen, Seitenbefehle =====
/* ---------- Ansicht ---------- */
const pageEls = new Map();  // id -> {div, canvas, svg, vp, renderedAt, task}
let io = null, tio = null;
const ZMIN = 0.15, ZMAX = 12, PT2PX = 96/72;   // zoom = Bildschirmpixel je PDF-Punkt; 100 % = Originalgröße (96 dpi)
function fitWidth(){ if (!pages.length) return; const w = Math.max(...pages.slice(0,20).map(p=>vpOf(p,1).width)); zoom = Math.max(ZMIN, Math.min(ZMAX, ($('#view').clientWidth - 90) / w)); }
async function rebuild(opts = {}){
  if (editing) commitEdit();
  search.hits = search.hits.filter(h => pages.some(p => p.id === h.pid));
  $('#empty').style.display = pages.length ? 'none' : 'flex';
  const old = new Map(pageEls);
  const cont = $('#pages'); cont.innerHTML = ''; pageEls.clear();
  if (io) io.disconnect();
  io = new IntersectionObserver(ents => { for (const e of ents) if (e.isIntersecting) renderPage(e.target.dataset.id); }, {root: $('#view'), rootMargin: '600px 0px'});
  pages.forEach((p, n) => {
    const vp = vpOf(p, zoom), rot = rotOf(p);
    const div = document.createElement('div'); div.className = 'page'; div.dataset.id = p.id;
    div.style.width = vp.width+'px'; div.style.height = vp.height+'px';
    // bisheriges Bild weiterverwenden (gestreckt), bis die neue Auflösung fertig ist -> kein weißes Flackern beim Zoomen
    const prev = old.get(p.id), reuse = prev && prev.rot === rot && prev.canvas.width > 0;
    const cv = reuse ? prev.canvas : document.createElement('canvas'); cv.style.width = vp.width+'px'; cv.style.height = vp.height+'px';
    const svg = document.createElementNS(NS,'svg'); svg.setAttribute('class','ov'); svg.setAttribute('width', vp.width); svg.setAttribute('height', vp.height);
    const pn = document.createElement('div'); pn.className = 'pn'; pn.textContent = n+1;
    div.append(cv, svg, pn); cont.append(div);
    pageEls.set(p.id, {div, canvas:cv, svg, vp, rot, renderedAt:0});
    drawAnnots(p.id); io.observe(div);
    svg.addEventListener('pointerdown', ev => onPointerDown(ev, p.id));
    svg.addEventListener('pointermove', ev => onHover(ev, p.id));
    svg.addEventListener('pointerleave', () => clearHover(p.id));
    svg.addEventListener('dblclick', ev => onDbl(ev, p.id));
  });
  $('#zoomLbl').textContent = Math.round(zoom*100/PT2PX) + '%';
  if (opts.thumbs !== false) buildThumbs(); updateInfo(); updateButtons(); rulersSoon(); detailSoon();
}
// Browser-Grenze für Canvas-Größe: sehr große Seiten (A0-Pläne) bei starkem Zoom werden als ganze Seite
// mit begrenzter Auflösung gezeichnet und der sichtbare Ausschnitt zusätzlich scharf darübergelegt.
const MAX_CANVAS_AREA = 24e6, MAX_CANVAS_SIDE = 8192;
function renderPage(id){
  const el = pageEls.get(id), p = pageById(id); if (!el || !p) return Promise.resolve();
  if (el.renderedAt === zoom && el.rendering) return el.rendering;
  el.renderedAt = zoom;
  return el.rendering = (async () => {
    const pdfPage = await pp(p); const v1 = vpOf(p, 1);
    const want = zoom * DPR, cap = Math.min(want, Math.sqrt(MAX_CANVAS_AREA / (v1.width * v1.height)), MAX_CANVAS_SIDE / Math.max(v1.width, v1.height));
    el.capped = cap < want * 0.98;
    const vp = vpOf(p, cap);
    const cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    cv.style.width = el.vp.width+'px'; cv.style.height = el.vp.height+'px';
    try { await pdfPage.render({canvasContext: cv.getContext('2d'), viewport: vp}).promise; } catch(e){ return; }
    if (pageEls.get(id) !== el) return;
    el.canvas.replaceWith(cv); el.canvas = cv;
    if (el.capped) detailSoon();
  })();
}
let detT = 0, detRun = 0;
function detailSoon(){ clearTimeout(detT); detT = setTimeout(renderDetails, 150); }
async function renderDetails(){
  const run = ++detRun, view = $('#view'), vr = view.getBoundingClientRect();
  for (const [id, el] of pageEls){
    if (!el.capped){ el.detail?.remove(); el.detail = null; continue; }
    const rp = el.div.getBoundingClientRect();
    const x0 = Math.max(0, vr.left - rp.left), y0 = Math.max(0, vr.top - rp.top), x1 = Math.min(rp.width, vr.right - rp.left), y1 = Math.min(rp.height, vr.bottom - rp.top);
    if (x1 - x0 < 1 || y1 - y0 < 1){ el.detail?.remove(); el.detail = null; continue; }
    const p = pageById(id); if (!p) continue; const pdfPage = await pp(p);
    const s = zoom * DPR, vp = pdfPage.getViewport({scale: s, rotation: rotOf(p), offsetX: -x0*DPR, offsetY: -y0*DPR});
    const cv = document.createElement('canvas'); cv.width = Math.ceil((x1-x0)*DPR); cv.height = Math.ceil((y1-y0)*DPR);
    Object.assign(cv.style, {left: x0+'px', top: y0+'px', width: (cv.width/DPR)+'px', height: (cv.height/DPR)+'px'});
    try { await pdfPage.render({canvasContext: cv.getContext('2d'), viewport: vp}).promise; } catch(e){ continue; }
    if (run !== detRun || pageEls.get(id) !== el) return;
    el.detail?.remove(); el.detail = cv; el.svg.before(cv);
  }
}
const ZSTEPS = [15, 25, 33, 50, 67, 75, 100, 125, 150, 200, 300, 400, 600, 800, 900];
function zoomStep(dir){ const pct = zoom*100/PT2PX; const t = dir > 0 ? ZSTEPS.find(s => s > pct + 0.5) : [...ZSTEPS].reverse().find(s => s < pct - 0.5); setZoom((t || pct) * PT2PX / 100); }
// Zoomen um einen festen Punkt (Mausposition oder Mitte der Ansicht): der Punkt bleibt an seiner Stelle
async function setZoom(z, anchor){
  const v = $('#view'), vr = v.getBoundingClientRect();
  const ax = anchor ? anchor[0] : vr.left + v.clientWidth/2, ay = anchor ? anchor[1] : vr.top + v.clientHeight/2;
  let ref = null;
  for (const [id, el] of pageEls){ const r = el.div.getBoundingClientRect(); if (ay >= r.top - 9 && ay <= r.bottom + 9){ ref = {id, pt: P(el.vp, [ax - r.left, ay - r.top])}; break; } }
  const rel = v.scrollTop / Math.max(1, v.scrollHeight);
  zoom = Math.max(ZMIN, Math.min(ZMAX, z));
  await rebuild({thumbs:false});
  const el = ref && pageEls.get(ref.id);
  if (el){ const q = V(el.vp, ref.pt); v.scrollLeft = el.div.offsetLeft + q[0] - (ax - vr.left); v.scrollTop = el.div.offsetTop + q[1] - (ay - vr.top); }
  else v.scrollTop = rel * v.scrollHeight;
}
function updateInfo(){
  const i = pages.findIndex(p=>p.id===curId);
  $('#pinfo').textContent = pages.length ? `Seite ${i+1} von ${pages.length}` + (selPages.size>1 ? ` · ${selPages.size} ausgewählt` : '') : '';
  $$('.thumb').forEach(t => t.classList.toggle('cur', t.dataset.id === curId));
  if (typeof rulersSoon === 'function') rulersSoon();
}
function updateButtons(){
  const has = pages.length > 0;
  ['bSave','bSaveAs','bAdd','bRotL','bRotR','bDel','bDup','bExtract','bSplit','bOcr','bBlank','bImg','bSign','bTrans'].forEach(id => $('#'+id).disabled = !has);
  $('#bUndo').disabled = !undoStack.length; $('#bRedo').disabled = !redoStack.length;
  $('#bDelAnn').disabled = !selAnn;
  const tg = typeof tableTarget === 'function' ? tableTarget() : null;   // v1.27: Tabellen-Knöpfe nur bei gewählter Tabelle
  $('#tableProps').style.display = tg ? 'inline-flex' : 'none';
  if (tg){ const a = pageById(tg.pid)?.annots[tg.i]; $('#tableProps [data-tbl="head"]').classList.toggle('on', !!(a && a.head));
    $('#tableProps [data-tbl="repHead"]').classList.toggle('on', !!(a && a.head && a.repHead !== false)); }   // v3.15
  if (window.syncFontProps) syncFontProps();   // v3.20: Abteil „Schrift & Farbe“ auch bei ausgewähltem Zeichenobjekt
}
$('#view').addEventListener('scroll', () => {
  const v = $('#view'), mid = v.scrollTop + v.clientHeight/3;
  for (const p of pages){ const el = pageEls.get(p.id); if (el && el.div.offsetTop + el.div.offsetHeight > mid){ if (curId !== p.id){ curId = p.id; updateInfo(); } break; } }
});
function scrollToPage(id){ const el = pageEls.get(id); if (el) $('#view').scrollTop = el.div.offsetTop - 12; curId = id; updateInfo(); }

/* ---------- Miniaturen ---------- */
function buildThumbs(){
  const box = $('#thumbs'); box.innerHTML = '';
  if (tio) tio.disconnect();
  tio = new IntersectionObserver(ents => { for (const e of ents) if (e.isIntersecting){ renderThumb(e.target); tio.unobserve(e.target); } }, {root: box, rootMargin:'300px'});
  pages.forEach((p, n) => {
    const v1 = vpOf(p,1), s = 140 / Math.max(v1.width, v1.height*0.8), vp = vpOf(p, s);
    const t = document.createElement('div'); t.className = 'thumb' + (selPages.has(p.id)?' sel':'') + (p.id===curId?' cur':''); t.dataset.id = p.id; t.draggable = true;
    t.innerHTML = `<div class="tw" style="width:${vp.width}px;height:${vp.height}px"></div><div class="tl">${n+1}</div>` + (p.ocr ? '<span class="badge">OCR</span>' : '');
    box.append(t); tio.observe(t);
    t.addEventListener('click', ev => thumbClick(ev, p.id));
    t.addEventListener('dblclick', () => scrollToPage(p.id));
    t.addEventListener('dragstart', ev => { if (!selPages.has(p.id)){ selPages = new Set([p.id]); } ev.dataTransfer.setData('text/x-pages','1'); ev.dataTransfer.effectAllowed='move'; });
    t.addEventListener('dragover', ev => { if (!ev.dataTransfer.types.includes('text/x-pages')) return; ev.preventDefault(); const r = t.getBoundingClientRect(); const after = ev.clientY > r.top + r.height/2; t.classList.toggle('dropa', after); t.classList.toggle('dropb', !after); });
    t.addEventListener('dragleave', () => t.classList.remove('dropa','dropb'));
    t.addEventListener('drop', ev => { if (!ev.dataTransfer.types.includes('text/x-pages')) return; ev.preventDefault(); ev.stopPropagation(); const after = t.classList.contains('dropa'); t.classList.remove('dropa','dropb'); movePages(p.id, after); });
  });
}
async function renderThumb(t){
  const p = pageById(t.dataset.id); if (!p) return;
  const v1 = vpOf(p,1), s = 140 / Math.max(v1.width, v1.height*0.8);
  const vp = vpOf(p, s*DPR), vps = vpOf(p, s);
  const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.style.width = vps.width+'px'; cv.style.height = vps.height+'px';
  const tw = t.querySelector('.tw'); tw.append(cv);
  const svg = document.createElementNS(NS,'svg'); svg.setAttribute('width', vps.width); svg.setAttribute('height', vps.height); tw.append(svg);
  for (const a of p.annots) annotSvg(svg, a, vps, s);
  try { await (await pp(p)).render({canvasContext: cv.getContext('2d'), viewport: vp}).promise; } catch(e){}
}
function refreshThumb(id){
  const t = document.querySelector(`.thumb[data-id="${id}"]`); if (!t) return;
  const p = pageById(id), v1 = vpOf(p,1), s = 140 / Math.max(v1.width, v1.height*0.8), vps = vpOf(p, s);
  const svg = t.querySelector('svg'); if (!svg) return; svg.innerHTML = '';
  for (const a of p.annots) annotSvg(svg, a, vps, s);
}
let thumbsActive = false;   // zuletzt in die Miniaturen geklickt? (nur dann löscht Entf ganze Seiten)
$('#thumbs').addEventListener('pointerdown', () => thumbsActive = true);
// v2.0: Seitenleiste ein-/ausblenden (Zustand im Browser gemerkt)
function setThumbsVisible(on, quiet){
  $('main').classList.toggle('nothumbs', !on); $('#bThumbs').classList.toggle('on', on);
  try { localStorage.setItem('pw-thumbs', on ? '1' : '0'); } catch(e){}
  if (!on){ thumbsActive = false;   // Entf darf dann keine (unsichtbar) markierten Seiten löschen
    if (selPages.size){ selPages.clear(); $$('.thumb').forEach(t => t.classList.remove('sel')); updateInfo(); } }
  if (quiet) return;   // beim Start: Lineale usw. sind noch nicht bereit
  rulersSoon(); detailSoon();
  msg(on ? 'Seitenleiste eingeblendet.' : 'Seitenleiste ausgeblendet – mit „▤ Seitenleiste“ wieder einblenden.');
}
$('#bThumbs').onclick = () => setThumbsVisible($('main').classList.contains('nothumbs'));
setThumbsVisible((() => { try { return localStorage.getItem('pw-thumbs') !== '0'; } catch(e){ return true; } })(), true);
$('#view').addEventListener('pointerdown', () => thumbsActive = false);
function thumbClick(ev, id){
  if (ev.shiftKey && lastClickId && pageById(lastClickId)){   // v2.0: Bezugsseite könnte inzwischen gelöscht sein
    const a = pages.findIndex(p=>p.id===lastClickId), b = pages.findIndex(p=>p.id===id);
    selPages = new Set(pages.slice(Math.min(a,b), Math.max(a,b)+1).map(p=>p.id));
  } else if (ev.ctrlKey || ev.metaKey){ selPages.has(id) ? selPages.delete(id) : selPages.add(id); lastClickId = id; }
  else { selPages = new Set([id]); lastClickId = id; }
  $$('.thumb').forEach(t => t.classList.toggle('sel', selPages.has(t.dataset.id)));
  scrollToPage(id);
}
function targetPages(){ const s = pages.filter(p=>selPages.has(p.id)); return s.length ? s : pages.filter(p=>p.id===curId); }
async function movePages(targetId, after){
  const moving = pages.filter(p=>selPages.has(p.id)); if (!moving.length || selPages.has(targetId)) return;
  snap();
  const rest = pages.filter(p=>!selPages.has(p.id));
  let at = rest.findIndex(p=>p.id===targetId) + (after?1:0);
  rest.splice(at, 0, ...moving); pages = rest; await rebuild(); msg('Seiten verschoben.');
}

/* ---------- Seitenbefehle ---------- */
async function rotateSel(d){ const t = targetPages(); if (!t.length) return; snap(); t.forEach(p => p.rot = (p.rot + d + 360) % 360); await rebuild(); }
async function deleteSel(){
  const t = targetPages(); if (!t.length) return;
  if (t.length === pages.length){ alert('Es muss mindestens eine Seite übrig bleiben.'); return; }
  snap(); const ids = new Set(t.map(p=>p.id)); const i = pages.findIndex(p=>ids.has(p.id));
  pages = pages.filter(p=>!ids.has(p.id)); selPages.clear(); curId = pages[Math.min(i, pages.length-1)].id;
  await rebuild(); msg(`${ids.size} Seite(n) gelöscht.`);
}
async function duplicateSel(){
  const t = targetPages(); if (!t.length) return; snap();
  const last = pages.findIndex(p=>p.id===t[t.length-1].id);
  const copies = t.map(p => ({...JSON.parse(JSON.stringify(p)), id:nid('p')}));
  pages.splice(last+1, 0, ...copies); await rebuild(); msg('Seite(n) dupliziert.');
}
async function insertBlank(){ const cur = pageById(curId) || pages[pages.length-1]; const vp = cur ? vpOf(cur, 1) : null;
  const pg = vp ? await blankPage(vp.width, vp.height) : await blankPage(); snap(); const i = pages.findIndex(p=>p.id===curId); pages.splice(i+1, 0, pg); await rebuild(); scrollToPage(pg.id); }

