// ===== Menüband =====
"use strict";
/* v3.2/v3.3: Menüband in zwei Zeilen.
   Zeile 1 (#toolrow): alle Gruppen als Dropdown-Menüs, ganz rechts die Suche.
   Zeile 2 (#proprow): Schnellzugriff (Auswahl, Text bearbeiten, Text hinzufügen, Stift …) und die Optionen des gerade aktiven
   Werkzeugs (Stift, Messen), rechts Hilfe und Sprache. Die Knöpfe selbst (IDs, Funktionen, Tastenkürzel) bleiben unverändert, sie werden nur
   umgehängt. Die Werkzeug-Knöpfe bleiben in #toolrow, weil das Programm dort die Markierung „aktiv“ setzt. */
(() => {
  // v3.22: Menü „Text“ entfällt (Auswahl, Text bearbeiten, Text hinzufügen liegen im Schnellzugriff)
  const NAMES = ['Datei', 'Bearbeiten & Seiten', 'Formeln', 'Stift & Zeichnen', 'Einfügen', 'Messen', 'Schrift', 'Ansicht', 'Tabelle'];
  const STAY = ['Schrift'];   // Einstellungs-Menü (Schrift & Farbe) bleibt beim Klicken offen
  const top = document.getElementById('toolrow'), low = document.getElementById('proprow');
  const capOf = g => g.querySelector(':scope > .gcap'), nameOf = g => (capOf(g) || {}).textContent?.trim();
  const groups = {}; document.querySelectorAll('header .grp').forEach(g => { if (!g.id || g.id === 'tableProps') groups[nameOf(g)] = groups[nameOf(g)] || g; });
  const row = (...els) => { const r = document.createElement('div'); r.className = 'ddrow'; els[0].before(r); r.append(...els); return r; };
  const $1 = s => document.querySelector(s);
  // Inhalte der Einstellungs-Menüs in Zeilen ordnen
  row($1('#pBold'), $1('#pItal'), $1('#pUnder'), $1('#pSup'), $1('#pSub'));
  row($1('#pList'), $1('#pNum'));
  row($1('#pColor'), $1('#pSwatches')).classList.add('drawkeep');   // v3.20: bleibt beim Zeichnen sichtbar
  row($1('#pWidth').previousElementSibling, $1('#pWidth')).classList.add('drawkeep');
  row($1('#bZoomOut'), $1('#zoomLbl'), $1('#bZoomIn'));

  /* --- Zeile 1: Dropdowns --- */
  const brand = $1('header .brand'), menus = [];
  top.prepend(brand);
  // v3.4: „Farbe & Strich“ in das Menü „Schrift“ übernehmen → ein Menü „Schrift & Farbe“
  const gS = groups['Schrift'], gF = groups['Farbe & Strich'];
  if (gS && gF){ [...gF.childNodes].forEach(x => { if (x !== capOf(gF)) gS.append(x); }); gF.remove(); delete groups['Farbe & Strich']; capOf(gS).textContent = 'Schrift & Farbe'; }
  // v3.12: „Bearbeiten“ und „Seiten“ zu einem Menü „Bearbeiten & Seiten“ zusammenfügen (mit Trennlinie)
  const gB = groups['Bearbeiten'], gP = groups['Seiten'];
  if (gB && gP){ const sep = document.createElement('div'); sep.className = 'ddsep'; gB.append(sep);
    [...gP.childNodes].forEach(x => { if (x !== capOf(gP)) gB.append(x); }); gP.remove(); delete groups['Seiten'];
    capOf(gB).textContent = 'Bearbeiten & Seiten'; groups['Bearbeiten & Seiten'] = gB; delete groups['Bearbeiten']; }
  for (const n of NAMES){
    const g = n === 'Tabelle' ? $1('#tableProps') : groups[n]; if (!g) continue;
    const cap = capOf(g), m = document.createElement('div'); m.className = 'ddm';
    [...g.childNodes].forEach(x => { if (x !== cap) m.append(x); });
    g.append(m); g.classList.add('dd'); if (STAY.includes(n)) g.classList.add('stay');
    cap.setAttribute('role', 'button'); cap.tabIndex = 0;
    top.append(g); menus.push(g);
  }
  const grow = document.createElement('span'); grow.className = 'grow'; top.append(grow);
  top.append(groups['Suchen']);   // Suche ganz rechts
  capOf(groups['Suchen']).remove();   // das Feld zeigt „Suchen (Strg+F)“ schon selbst
  // Hilfe und Sprache rechts in Zeile 2 (oben ist der Platz für die Menüs)
  low.querySelectorAll(':scope > .grow').forEach(x => x.remove());
  const grow2 = document.createElement('span'); grow2.className = 'grow'; low.append(grow2, $1('#bHelp'), $1('#uiLang'));

  /* --- Zeile 2: Schnellzugriff (Doppel der Werkzeug-Knöpfe, die Originale bleiben im Menü) --- */
  const q = document.createElement('span'); q.className = 'grp'; q.id = 'quickGrp';
  q.innerHTML = '<span class="gcap">Schnellzugriff</span>';
  const pairs = [];
  // v3.12: zusätzlich „Formel“ und „Tabelle einfügen“ (Werkzeuge) sowie „• Liste“ (Knopf)
  for (const t of ['select', 'edit', 'text', 'formula', 'table', 'list', 'ink']){   // v3.22: + Auswahl
    const o = t === 'list' ? $1('#pList') : $1('#toolrow [data-tool="' + t + '"]'); if (!o) continue;
    const c = o.cloneNode(true);
    c.removeAttribute('data-tool'); c.removeAttribute('id'); c.dataset.qtool = t;
    if (t === 'formula') c.textContent = '½ Formel';
    if (t === 'table') c.textContent = '▦ Tabelle einfügen';
    c.addEventListener('mousedown', e => e.preventDefault());
    c.onclick = () => o.click();
    if (t === 'list'){ c.textContent = '• Liste ▾'; c.title = 'Liste: Punkte, Nummern oder keine Liste für die aktuelle oder markierte Zeilen wählen (auch eine bestehende Liste umschalten). Strg+Umschalt+8 / 7, Tab / Umschalt+Tab = Ebene';
      c.onclick = () => openListMenu(c); }   // v3.18: Auswahlmenü
    o.hidden = true;   // v3.4: im Dropdown nicht doppelt zeigen (das Original bleibt für setTool in #toolrow)
    q.append(c); pairs.push([o, c]);
  }
  // v3.5: Freihand-Formel (Schreibfeld mit Handschrift-Erkennung, siehe handschrift.js); v3.12: im Abteil „Stift“
  if (typeof HW !== 'undefined'){
    const hw = document.createElement('button'); hw.id = 'qHw'; hw.textContent = '✍ Freihand-Formel';
    hw.title = 'Formel mit Stift oder Maus schreiben: wird erkannt und in Computerschrift übernommen, passende Formeln werden vorgeschlagen';
    hw.addEventListener('mousedown', e => e.preventDefault()); hw.onclick = () => HW.toggle();
    HW.onChange(o => hw.classList.toggle('on', o)); $1('#inkProps').append(hw);
  }
  low.prepend(q);
  if (groups['Text']) groups['Text'].style.display = 'none';   // v3.22: Knöpfe bleiben für setTool im DOM, Menü unsichtbar

  /* --- v3.12: Abteil „Schrift & Farbe“ rechts neben dem Schnellzugriff (bei Text bearbeiten/hinzufügen oder offenem Textfeld).
     Die Bedienelemente des Menüs „Schrift & Farbe“ werden dafür hierher umgehängt und danach zurück. --- */
  const gFont = groups['Schrift'], fontM = gFont && gFont.querySelector(':scope > .ddm');
  const fp = document.createElement('span'); fp.className = 'grp'; fp.id = 'fontProps'; fp.style.display = 'none';
  fp.innerHTML = '<span class="gcap">Schrift &amp; Farbe</span>';
  const fpBox = document.createElement('span'); fpBox.className = 'fpbox';
  const pre = document.createElement('span'); pre.className = 'fpre';
  const PRESETS = [
    ['✔ Korrektur', 'Rot und fett – für Korrekturen', {color:'#d92d20', bold:true, ital:false}],
    ['✎ Notiz', 'Blau, normale Schrift – für Notizen', {color:'#1d4ed8', bold:false, ital:false, size:10}],   // v3.29: 12 → 10
    ['🖍 Marker', 'Gelber Textmarker: Bereich über dem Text aufziehen', {marker:true}],
    ['↺ Standard', 'Schwarz, normal, 10 pt', {color:'#000000', bold:false, ital:false, size:10}],
  ];
  for (const [label, tip, o] of PRESETS){
    const b = document.createElement('button'); b.textContent = label; b.title = tip;
    b.addEventListener('mousedown', e => e.preventDefault());
    b.onclick = () => {
      if (o.marker){ $1('#pColor').value = state.color = '#ffd400'; setTool('hl'); return; }
      if (o.size){ $1('#pSize').value = o.size; applyProp('size', o.size); }
      applyProp('bold', o.bold, false, true); setTog('#pBold', o.bold); applyProp('ital', o.ital, false, true); setTog('#pItal', o.ital);   // v3.18: Vorlage gilt fürs ganze Textfeld
      $1('#pColor').value = o.color; applyProp('color', o.color); markSwatch();
    };
    pre.append(b);
  }
  fp.append(fpBox, pre); q.after(fp);
  let fontHere = false;
  const DRAW = ['ink', 'hl', 'rect', 'line'];   // v3.20: Zeichen-Werkzeuge = Typen der Zeichenobjekte
  const syncFont = () => {
    if (!fontM) return;
    // v3.20: auch bei den Zeichen-Werkzeugen und bei ausgewähltem Zeichenobjekt (zum schnellen Umfärben)
    // v3.27: im Modus „Auswahl“ alle gewählten Elemente prüfen (Mehrfachauswahl: Text, Zeichnungen, gemischt)
    const selObjs = tool !== 'select' || editing ? [] : (typeof multiActive === 'function' && multiActive() ? multiList().map(o => o.a)
      : [selAnn && pageById(selAnn.pid)?.annots[selAnn.i]].filter(Boolean));
    const isText = a => a.t === 'text' || a.t === 'table';
    const selText = selObjs.some(isText);
    const selStyle = selText || selObjs.some(a => DRAW.includes(a.t) || ['measure', 'angle', 'area', 'count'].includes(a.t));   // v3.21: auch Maße/Winkel umfärben; v3.28: Fläche, Zählen
    const on = tool === 'edit' || tool === 'text' || !!editing || DRAW.includes(tool) || tool === 'area' || tool === 'count' || selStyle;   // v3.28: Farbe wählen = eigene Zählung
    if (!on && fp.contains(document.activeElement)) return;   // gerade in Größe/Farbe tippen: Abteil nicht wegziehen
    if (on && !fontHere){ fpBox.append(...fontM.childNodes); gFont.style.display = 'none'; fontHere = true; }
    else if (!on && fontHere){ fontM.append(...fpBox.childNodes); gFont.style.display = ''; fontHere = false; }
    fp.style.display = on ? 'inline-flex' : 'none';
    // v3.20: beim Zeichnen nur Farbe und Strich zeigen (Schriftknöpfe und Vorlagen ausblenden, Zeile bleibt kurz)
    const textOn = tool === 'edit' || tool === 'text' || !!editing || selText;   // v3.27: Text gewählt → Schriftknöpfe zeigen
    const dm = on && !textOn;
    if (dm !== fp.classList.contains('drawmode')){ fp.classList.toggle('drawmode', dm); capOf(fp).textContent = dm ? 'Farbe & Strich' : 'Schrift & Farbe'; }   // nur bei Wechsel (Übersetzung bleibt)
  };
  window.syncFontProps = syncFont;   // v3.20: wird von updateButtons() bei Auswahlwechsel aufgerufen
  document.addEventListener('focusin', () => setTimeout(syncFont, 0));
  document.addEventListener('focusout', () => setTimeout(syncFont, 150));
  const syncQuick = () => pairs.forEach(([o, c]) => { c.classList.toggle('on', o.classList.contains('on')); c.disabled = o.disabled; });

  /* --- Dropdown-Verhalten --- */
  const closeAll = except => menus.forEach(g => { if (g !== except) g.classList.remove('open'); });
  function open(g){
    closeAll(g); g.classList.add('open'); g.classList.remove('right');
    const r = g.querySelector('.ddm').getBoundingClientRect(); if (r.right > innerWidth - 4) g.classList.add('right');
  }
  menus.forEach(g => {
    const cap = capOf(g), m = g.querySelector('.ddm');
    // Fokus nicht vom Textfeld auf der Seite wegnehmen (z. B. für Hoch/Tief auf markierte Zeichen)
    cap.addEventListener('mousedown', e => e.preventDefault());
    m.addEventListener('mousedown', e => { if (!e.target.closest('input, select, label')) e.preventDefault(); });
    cap.addEventListener('click', e => { e.stopPropagation(); g.classList.contains('open') ? g.classList.remove('open') : open(g); });
    cap.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown'){ e.preventDefault(); open(g); const b = m.querySelector('button:not(:disabled):not([hidden]), select, input'); if (b) b.focus(); } });
    // ist schon ein Menü offen, wechselt das Überfahren eines anderen Gruppennamens direkt dorthin (wie in einer Menüleiste)
    cap.addEventListener('mouseenter', () => { if (menus.some(x => x !== g && x.classList.contains('open'))) open(g); });
    // nach dem Klick auf einen Eintrag schließen (Einstellungs-Menüs und Zoom-Knöpfe bleiben offen)
    m.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !g.classList.contains('stay') && !b.closest('.ddrow')) setTimeout(() => g.classList.remove('open'), 0); });
    m.addEventListener('keydown', e => {
      if (e.key === 'Escape'){ e.stopPropagation(); g.classList.remove('open'); return; }
      if (e.target.matches('input, select')) return;
      const list = [...m.querySelectorAll('button:not(:disabled):not([hidden])')], i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); const k = (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; list[k] && list[k].focus(); }
    });
  });
  document.addEventListener('pointerdown', e => { if (!(e.target instanceof Element) || !e.target.closest('.grp.dd')) closeAll(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  addEventListener('blur', () => closeAll());
  // Menü hervorheben, wenn eines seiner Werkzeuge gerade aktiv ist; Schnellzugriff mitführen
  const mark = () => { menus.forEach(g => g.classList.toggle('act', !!g.querySelector('.ddm button.on[data-tool]:not([data-tool="select"]):not([hidden])'))); syncQuick(); syncFont(); };
  new MutationObserver(mark).observe(top, {subtree:true, attributes:true, attributeFilter:['class', 'disabled']});
  mark();
})();
