// ===== v3.28: Zuletzt geöffnete Dateien =====
/* Die letzten 10 PDFs (geöffnet oder gespeichert) werden als Datei-Verweis (FileSystemFileHandle) lokal in IndexedDB
   gemerkt – nur Name, Ordner-Verweis und Zeitpunkt, keine Inhalte. Anzeige auf dem Startbild und im Menü Datei.
   Beim Öffnen fragt der Browser einmal je Datei bzw. Sitzung nach der Leseerlaubnis. Fehlt die Datei, wird sie aus der
   Liste genommen. Ohne Datei-Verweis (altes Öffnen über das Datei-Feld) wird nichts gemerkt. */
const Recent = (() => {
  const DB = 'pdfwerkstatt-recent', ST = 'files', MAX = 10;
  const ok = !!(window.indexedDB && window.showOpenFilePicker);
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); };
  }));
  const run = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => {
    const tx = d.transaction(ST, mode), q = fn(tx.objectStore(ST));
    tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); };
  const readList = async () => { try { return (await run('readonly', st => st.get('list'))) || []; } catch(e){ console.warn('Zuletzt-Liste nicht lesbar', e); return []; } };
  const writeList = list => run('readwrite', st => st.put(list, 'list')).catch(e => console.warn('Zuletzt-Liste nicht gespeichert', e));

  // Datei vorn einreihen (gleiche Datei nur einmal)
  async function add(handle){
    if (!ok || !handle || handle.kind !== 'file') return;
    const list = await readList(), out = [{handle, name: handle.name, time: Date.now()}];
    for (const r of list){ if (out.length >= MAX) break; let same = false; try { same = await r.handle.isSameEntry(handle); } catch(e){} if (!same) out.push(r); }
    await writeList(out); render();
  }
  async function remove(k){ const list = await readList(); list.splice(k, 1); await writeList(list); render(); }
  async function clear(){ await writeList([]); render(); }
  async function open(k){
    const list = await readList(), r = list[k]; if (!r) return;
    try {
      let perm = await r.handle.queryPermission({mode:'read'});
      if (perm !== 'granted') perm = await r.handle.requestPermission({mode:'read'});
      if (perm !== 'granted'){ msg('Ohne Leseerlaubnis kann die Datei nicht geöffnet werden.'); return; }
      const f = await r.handle.getFile();
      await openFiles([f], r.handle);
    } catch(e){
      console.warn(e);
      if (e.name === 'NotFoundError'){ if (confirm(`„${r.name}“ wurde nicht gefunden (verschoben oder gelöscht).\nAus der Liste entfernen?`)) remove(k); }
      else alert(`„${r.name}“ konnte nicht geöffnet werden:\n${e.message || e}`);
    }
  }
  const when = t => new Date(t).toLocaleString('de-DE', {dateStyle:'short', timeStyle:'short'});
  // Liste auf dem Startbild
  async function render(){
    const box = $('#recentList'); if (!box) return;
    const list = ok ? await readList() : [];
    box.innerHTML = ''; box.hidden = !list.length;
    if (!list.length) return;
    const h = document.createElement('b'); h.textContent = 'Zuletzt geöffnet'; box.append(h);
    list.forEach((r, k) => {
      const row = document.createElement('div'); row.className = 'rrow';
      const b = document.createElement('button'); b.className = 'rfile'; b.title = 'Öffnen (zuletzt: ' + when(r.time) + ')';
      b.textContent = '📄 ' + r.name; b.onclick = () => open(k);
      const x = document.createElement('button'); x.className = 'rdel'; x.textContent = '✕'; x.title = 'Aus der Liste entfernen (die Datei bleibt)';
      x.onclick = () => remove(k);
      row.append(b, x); box.append(row);
    });
  }
  // Auswahlmenü am Knopf im Menü Datei (nutzt das Kontextmenü der Tabellen)
  async function menu(btn){
    const list = ok ? await readList() : [], m = $('#ctxMenu');
    m.innerHTML = '<h6>Zuletzt geöffnet</h6>';
    if (!ok){ const s = document.createElement('div'); s.className = 'rnone'; s.textContent = 'Dieser Browser kann sich keine Dateien merken.'; m.append(s); }
    else if (!list.length){ const s = document.createElement('div'); s.className = 'rnone'; s.textContent = 'Noch keine Dateien – geöffnete und gespeicherte PDFs erscheinen hier.'; m.append(s); }
    list.forEach((r, k) => { const b = document.createElement('button'); b.textContent = '📄 ' + r.name; b.title = 'zuletzt: ' + when(r.time); b.onclick = () => { closeCtx(); open(k); }; m.append(b); });
    if (list.length){ m.append(document.createElement('hr')); const c = document.createElement('button'); c.textContent = 'Liste leeren'; c.onclick = () => { closeCtx(); clear(); }; m.append(c); }
    m.classList.add('open');
    const br = btn.getBoundingClientRect(), r = m.getBoundingClientRect();
    m.style.left = Math.min(br.right + 4, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(br.top, innerHeight - r.height - 8) + 'px';
  }
  if (!ok) $('#bRecent').title = 'Zuletzt geöffnete Dateien: braucht Edge oder Chrome';
  $('#bRecent').onclick = e => { e.stopPropagation(); menu(e.currentTarget); };
  render();
  return {add, render, open, readList};
})();
