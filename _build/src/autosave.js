// ===== v3.12: Autosave-Schutz (IndexedDB) =====
// Der Bearbeitungsstand (Seiten mit Textfeldern, Tabellen, Freihand-Strichen, Masken; dazu benutzte Bilder/OCR
// und eingefügte Fremd-PDFs) wird alle 30 s und kurz nach jeder Änderung lokal gesichert.
// Schlüssel: Dateiname + Dateigröße der geöffneten PDF. Beim erneuten Öffnen derselben PDF wird ein neuerer,
// ungesicherter Stand zur Wiederherstellung angeboten. „Speichern“ markiert den Stand als sauber.

// StorageAdapter: einzige Stelle mit Speicher-Zugriff. Für einen späteren Server-Umbau nur diese Funktionen ersetzen.
const StorageAdapter = (() => {
  const DB = 'pdfwerkstatt-autosave', ST = 'docs';
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); };
  }));
  const run = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => {
    const tx = d.transaction(ST, mode), q = fn(tx.objectStore(ST));
    tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); };
  return {
    get: key => run('readonly', st => st.get(key)),
    put: (key, rec) => run('readwrite', st => st.put(rec, key)),
    del: key => run('readwrite', st => st.delete(key)),
    keys: () => run('readonly', st => st.getAllKeys()),
  };
})();

const Autosave = (() => {
  let key = null, mainSrc = null, lastJson = null, timer = 0, busyNow = false;
  const ok = !!window.indexedDB;

  // Stand zusammenstellen: Quellen ohne Hauptdatei werden mit ihren Bytes gesichert (Leerseiten, eingefügte PDFs)
  function snapshot(){
    const json = JSON.stringify(pages);
    const srcIds = [...new Set(pages.map(p => p.src))];
    const srcs = srcIds.map(id => id === mainSrc ? {id, main:true} : {id, name: sources[id].name, bytes: sources[id].bytes});
    const st = {};
    for (const p of pages){
      if (p.ocr && store[p.ocr]) st[p.ocr] = store[p.ocr];
      for (const a of p.annots) if (a.img && store[a.img]) st[a.img] = store[a.img];
    }
    return {json, srcs, store: st};
  }
  async function saveNow(force){
    if (!ok || !key || !pages.length || busyNow) return;
    const s = snapshot();
    if (!force && s.json === lastJson) return;
    busyNow = true;
    try {
      await StorageAdapter.put(key, {key, name: docName, time: Date.now(), clean: !dirty, pages: s.json, srcs: s.srcs, store: s.store, ver: APP_VERSION});
      lastJson = s.json;
    } catch(e){ console.warn('Autosave fehlgeschlagen', e); }
    finally { busyNow = false; }
  }
  function soon(){ if (!key) return; clearTimeout(timer); timer = setTimeout(() => saveNow(), 2000); }
  setInterval(() => { if (dirty) saveNow(); }, 30000);
  addEventListener('beforeunload', () => { if (dirty) saveNow(); });

  // nach dem Öffnen: Schlüssel setzen und ggf. Wiederherstellung anbieten
  async function opened(file, srcId){
    key = file ? file.name + '|' + file.size : null; mainSrc = srcId || null; lastJson = JSON.stringify(pages);
    if (!ok || !key) return;
    let rec = null; try { rec = await StorageAdapter.get(key); } catch(e){ console.warn(e); return; }
    if (!rec || rec.clean || rec.pages === lastJson) return;
    if (file.lastModified && rec.time < file.lastModified) return;   // Datei ist neuer als der gesicherte Stand
    const t = new Date(rec.time).toLocaleString('de-DE', {dateStyle:'short', timeStyle:'short'});
    // confirm wird von I18N zeilenweise übersetzt
    if (!confirm(`Für diese PDF gibt es einen ungesicherten Bearbeitungsstand vom ${t}.\nWiederherstellen? (Abbrechen = Datei ohne diese Änderungen öffnen)`)) return;
    await restore(rec);
  }
  async function restore(rec){
    const map = {};
    for (const s of rec.srcs){
      if (s.main) map[s.id] = mainSrc;
      else { try { map[s.id] = await loadSource(s.bytes, s.name); } catch(e){ console.warn(e); } }
    }
    const np = JSON.parse(rec.pages).filter(p => map[p.src] && sources[map[p.src]]);
    np.forEach(p => { p.src = map[p.src]; });
    if (!np.length){ msg('Gesicherter Stand ließ sich nicht wiederherstellen.'); return; }
    Object.assign(store, rec.store || {});
    snap(); pages = np; selAnn = null; await afterHistory();
    msg('Ungesicherter Bearbeitungsstand wiederhergestellt (Strg+Z = ohne diese Änderungen).');
  }
  // nach „Speichern“: aktuellen Stand als sauber markieren
  async function clean(){ if (!key) return; clearTimeout(timer); await saveNow(true); }
  function reset(){ key = null; mainSrc = null; lastJson = null; clearTimeout(timer); }
  return {soon, saveNow, opened, clean, reset};
})();
