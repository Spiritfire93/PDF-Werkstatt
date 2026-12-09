// ===== App: Grundlagen, Zustand, Schriften, Laden, Rückgängig =====
"use strict";
const {PDFDocument, rgb, degrees, StandardFonts, BlendMode, LineCapStyle} = PDFLib;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const DPR = Math.min(window.devicePixelRatio || 1, 2);

/* ---------- Bibliotheksdaten (ab v3.17 aus lib\*.js in window.PW_LIB, ältere Versionen eingebettet) ---------- */
function dataText(id){ const L = window.PW_LIB; if (L && L[id] != null) return L[id]; const el = document.getElementById(id); return el ? el.textContent : null; }
function b64bytes(id){ const s = dataText(id).replace(/\s+/g,''); const bin = atob(s); const u = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }
function blobUrl(content, type){ return URL.createObjectURL(new Blob([content], {type})); }
pdfjsLib.GlobalWorkerOptions.workerPort = new Worker(blobUrl(dataText('d-pdfworker'), 'text/javascript'));

/* ---------- Zustand ---------- */
const sources = {};      // id -> {name, bytes, pdf, pp:{}, lib, lines:{}}
let pages = [];          // {id, src, idx, rot, annots:[], ocr?:key, ocrR?}
const store = {};        // Bilder (dataURL) und OCR-Ergebnisse
let selPages = new Set(), curId = null, lastClickId = null;
let tool = 'select', zoom = 1, docName = 'Dokument';
const APP_VERSION = '3.29';
function baseName(n){ let b = String(n).trim(); let prev; do { prev = b; b = b.replace(/\.pdf$/i, '').replace(/_bearbeitet$/i, ''); } while (b !== prev); return b || 'Dokument'; }
let undoStack = [], redoStack = [], dirty = false;
let selAnn = null;       // {pid, i}
let pendingImg = null;   // {key, w, h}
let uid = 1; const nid = p => p + (uid++) + '_' + Date.now().toString(36);
const state = {fam:'sans', size:10, bold:false, ital:false, color:'#000000', width:2};

function msg(t){ $('#msg').textContent = t; }
function hex2rgb(h){ const n = parseInt(h.slice(1),16); return rgb(((n>>16)&255)/255, ((n>>8)&255)/255, (n&255)/255); }
function pageById(id){ return pages.find(p => p.id === id); }

/* ---------- Schriften ---------- */
const FONTMAP = {
  sans: ['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique'],
  serif:['Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic'],
  mono: ['Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique']};
const CSSFAM = {sans:'Helvetica, Arial, "Liberation Sans", sans-serif', serif:'"Times New Roman", Times, "Liberation Serif", serif', mono:'"Courier New", Courier, "Liberation Mono", monospace'};
function stdFontName(a){ return FONTMAP[a.fam||'sans'][(a.bold?1:0) + (a.ital?2:0)]; }
// v3.0: Texte mit Zeichen außerhalb der Standardschriften (z. B. Übersetzungen ins Polnische, Russische …) nutzen
// durchgehend die eingebettete Unicode-Schrift – auf dem Bildschirm und in der PDF dieselbe, damit Umbrüche passen.
let uniFace = null;
function famOf(a){
  if (!a || !a.uni) return CSSFAM[(a && a.fam) || 'sans'];
  if (!uniFace){ try { uniFace = new FontFace('PWUni', b64bytes('d-unifont')); document.fonts.add(uniFace); uniFace.load().then(() => pages.forEach(p => pageEls.has(p.id) && drawAnnots(p.id))).catch(() => {}); } catch(e){ uniFace = {}; } }
  return '"PWUni", ' + CSSFAM.sans;
}
const ASC = 0.8, LH = 1.2;
const mctx = document.createElement('canvas').getContext('2d');   // Grundlinie unterhalb Oberkante, Zeilenabstand (in Schriftgröße)

/* ---------- Laden ---------- */
async function askPassword(text){
  return new Promise(res => {
    const d = $('#dPw'); $('#pwMsg').textContent = text; $('#pwIn').value = '';
    $('#pwOk').onclick = () => { d.close(); res($('#pwIn').value); };
    $('#pwCancel').onclick = () => { d.close(); res(null); };
    $('#pwIn').onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); $('#pwOk').click(); } };
    d.oncancel = () => res(null);   // Esc schließt den Dialog -> Laden abbrechen statt ewig zu warten
    d.showModal(); $('#pwIn').focus();
  });
}
async function loadSource(bytes, name){
  const id = nid('s');
  const task = pdfjsLib.getDocument({data: bytes.slice(), isEvalSupported:false, enableXfa:false});
  let password = '';
  task.onPassword = async (cb, reason) => {
    const pw = await askPassword(reason === 2 ? 'Falsches Passwort, bitte erneut:' : `„${name}“ ist passwortgeschützt:`);
    if (pw === null) task.destroy(); else { password = pw; cb(pw); }
  };
  const pdf = await task.promise;
  sources[id] = {name, bytes, pdf, pp:{}, lines:{}, password};   // Passwort nur im Arbeitsspeicher (zum Entschlüsseln beim Speichern)
  return id;
}
async function pp(page){ const s = sources[page.src]; return s.pp[page.idx] || (s.pp[page.idx] = await s.pdf.getPage(page.idx+1)); }
function rotOf(page){ const p = sources[page.src].pp[page.idx]; return ((p.rotate + page.rot) % 360 + 360) % 360; }
function vpOf(page, scale){ return sources[page.src].pp[page.idx].getViewport({scale, rotation: rotOf(page)}); }

async function filesToPages(files){
  const out = [];
  for (const f of files){
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') continue;
    msg(`Lade ${f.name} …`);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      let sid = await loadSource(bytes, f.name), objs = null;
      // v3.22: früher gespeicherte Zeichenobjekte wieder bearbeitbar machen (Quelle = bereinigte PDF ohne eingebrannte Striche)
      try { const r = await PWObj.restore(sources[sid]);
        if (r){ const old = sources[sid]; const nsid = await loadSource(r.bytes, f.name);
          try { old.pdf.destroy(); } catch(e){} delete sources[sid]; sid = nsid; objs = r.pages; out.pwCount = (out.pwCount || 0) + r.count; } }
      catch(e){ console.warn('Zeichenobjekte nicht wiederhergestellt, Datei bleibt wie gespeichert', e); }
      const n = sources[sid].pdf.numPages;
      for (let i=0;i<n;i++){ const pg = {id:nid('p'), src:sid, idx:i, rot:0, annots: objs && objs[i] ? objs[i] : []}; await pp(pg); out.push(pg); }
    } catch(e){ console.error(e); alert(`„${f.name}“ konnte nicht geöffnet werden:\n${e.message||e}`); }
  }
  return out;
}
let srcHandle = null;   // Datei-Handle der geöffneten PDF -> Speichern-Dialog startet im selben Ordner
let quickHandle = null; // Ziel fürs Schnellspeichern (Strg+S schreibt ohne Dialog hierhin)
async function openFiles(files, handle){
  if (!files.length) return;
  if (dirty && pages.length && !confirm('Ungespeicherte Änderungen verwerfen und neue Datei öffnen?')) return;
  const np = await filesToPages(files);
  if (!np.length){ msg('Keine PDF geladen.'); return; }
  if (editing) commitEdit(); if (angleDraft) cancelAngleDraft(); cancelAreaDraft();
  pages = np; srcHandle = handle || null;
  if (handle && files.length === 1) Recent.add(handle);   // v3.28: Zuletzt geöffnet
  // eine schon bearbeitete Datei („…_bearbeitet.pdf“) wird beim Schnellspeichern direkt überschrieben
  quickHandle = handle && files.length === 1 && /_bearbeitet(\.pdf)*$/i.test(String(files[0].name).trim()) ? handle : null; updateSaveTitle();
  undoStack = []; redoStack = []; dirty = false; selPages.clear(); selAnn = null; search.hits = []; search.cur = -1;
  docName = baseName(files[0].name);
  document.title = docName + ' – PDF-Werkstatt';
  curId = pages[0].id; fitWidth(); await rebuild();
  $('#view').scrollTop = 0;
  if (search.q) runSearch(true);   // Suchbegriff gilt jetzt für die neue Datei
  const what = files.length>1 ? files.length+' Dateien zusammengefügt' : files[0].name;
  msg(np.pwCount ? `${what} – ${pages.length} Seiten, ${np.pwCount} Elemente wieder bearbeitbar.` : `${what} – ${pages.length} Seiten.`);   // v3.22, v3.28: alle Elemente
  if (typeof Autosave !== 'undefined') await Autosave.opened(files[0], pages[0].src);   // v3.12: ungesicherten Stand anbieten
}
async function insertFiles(files, afterId){
  const np = await filesToPages(files); if (!np.length) return;
  snap();
  if (!pages.length){ docName = baseName(files[0].name); }
  let at = afterId ? pages.findIndex(p=>p.id===afterId)+1 : pages.length;
  pages.splice(at, 0, ...np);
  if (!curId) { curId = pages[0].id; fitWidth(); }
  await rebuild(); msg(`${np.length} Seiten eingefügt.`);
}
// v1.25: Leerseiten in beliebigem Format (Größe in PDF-Punkten). Je Format wird eine Quelle gemerkt.
const blankSrcs = {};
const PAPER = {A5:[419.53, 595.28], A4:[595.28, 841.89], A3:[841.89, 1190.55], A2:[1190.55, 1683.78]};
async function blankPage(w = 595.28, h = 841.89){
  const key = w.toFixed(2) + 'x' + h.toFixed(2);
  if (!blankSrcs[key] || !sources[blankSrcs[key]]){ const d = await PDFDocument.create(); d.addPage([w, h]); blankSrcs[key] = await loadSource(await d.save(), 'Leerseite'); }
  const pg = {id:nid('p'), src:blankSrcs[key], idx:0, rot:0, annots:[]}; await pp(pg); return pg;
}
// v1.25: Neues leeres Dokument (ohne PDF starten und eigenes PDF erstellen)
function openNewDialog(){ $('#dNew').showModal(); $('#newOk').focus(); }
async function newDocument(fmt, landscape, n){
  if (dirty && pages.length && !confirm('Ungespeicherte Änderungen verwerfen und ein neues leeres Dokument anlegen?')) return;
  let [w, h] = PAPER[fmt] || PAPER.A4; if (landscape) [w, h] = [h, w];
  n = Math.max(1, Math.min(200, Math.round(n) || 1));
  if (editing) commitEdit(); if (angleDraft) cancelAngleDraft(); cancelAreaDraft();
  const np = []; for (let k = 0; k < n; k++) np.push(await blankPage(w, h));
  pages = np; srcHandle = null; quickHandle = null; updateSaveTitle();
  undoStack = []; redoStack = []; dirty = false; selPages.clear(); selAnn = null; search.hits = []; search.cur = -1;
  docName = 'Neues Dokument'; document.title = (typeof I18N !== 'undefined' ? I18N.t(docName) : docName) + ' – PDF-Werkstatt';   // v3.0: Titel in der Sprache der Oberfläche
  curId = pages[0].id; fitWidth(); await rebuild(); $('#view').scrollTop = 0;
  if (typeof Autosave !== 'undefined') Autosave.reset();
  msg(`Neues leeres Dokument: ${n} Seite${n === 1 ? '' : 'n'} ${fmt} ${landscape ? 'quer' : 'hoch'}. Jetzt Text, Formeln, Tabellen usw. einfügen und mit „Speichern“ als PDF sichern.`);
}

/* ---------- Rückgängig ---------- */
function snap(){ multiKeep(); undoStack.push(JSON.stringify(pages)); if (undoStack.length>200) undoStack.shift(); redoStack = []; dirty = true;
  queueMicrotask(() => { updateButtons(); if (typeof Autosave !== 'undefined') Autosave.soon(); }); }   // v2.0: „Rückgängig“-Knopf sofort freigeben (blieb z. B. nach dem ersten Rechteck grau)
async function undo(){ if (editing) commitEdit(); if (angleDraft) finishAngle(); finishArea(); if (!undoStack.length) return; redoStack.push(JSON.stringify(pages)); pages = JSON.parse(undoStack.pop()); selAnn=null; await afterHistory(); }
async function redo(){ if (editing) commitEdit(); if (angleDraft) finishAngle(); finishArea(); if (!redoStack.length) return; undoStack.push(JSON.stringify(pages)); pages = JSON.parse(redoStack.pop()); selAnn=null; await afterHistory(); }
async function afterHistory(){ for (const k in linesCache) delete linesCache[k]; for (const p of pages) await pp(p); if (!pageById(curId)) curId = pages[0]?.id; selPages = new Set([...selPages].filter(id=>pageById(id))); dirty = true; await rebuild(); if (typeof Autosave !== 'undefined') Autosave.soon(); }

