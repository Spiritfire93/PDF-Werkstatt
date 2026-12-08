// ===== Listen: Punkte und Nummern (v3.14, ausgelagert in v3.18) =====
// Gehört die Zeile, die bei pos beginnt, zu einer Liste? (Punkt „• “ / Nummer „1. “ oder eingerückte Folgezeile darunter)
// v3.14: auch nummerierte Listen und Ebenen (je zwei Leerzeichen vor dem Punkt)
function listLine(v, pos){
  let st = pos;
  for (;;){ const n = v.indexOf('\n', st), ln = v.slice(st, n < 0 ? v.length : n);
    if (/^( *)(• |\d+\. )/.test(ln)) return true; if (!/^ +\S/.test(ln) || st === 0) return false;
    st = v.lastIndexOf('\n', st - 2) + 1; }
}
// Listenpunkt, zu dem die Zeile bei ls gehört: {ls (Zeilenanfang des Punktes), lead, mark}
function listItemAt(v, ls){
  let st = ls;
  for (;;){ const n = v.indexOf('\n', st), ln = v.slice(st, n < 0 ? v.length : n), m = /^( *)(• |\d+\. )/.exec(ln);
    if (m) return {ls: st, lead: m[1].length, mark: m[2]}; if (st === 0) return null; st = v.lastIndexOf('\n', st - 2) + 1; }
}
// Nummern neu zählen (je Ebene; ein Absatz ohne Listenzeichen beginnt neu). Cursor/Markierung bleiben.
function renumberList(ta){
  const v = ta.value, cnt = []; let o = 0, inList = false; const edits = [];
  for (const ln of v.split('\n')){ const m = /^( *)(\d+)\. /.exec(ln), b = /^( *)• /.exec(ln);
    if (m){ const lv = m[1].length; cnt.length = lv + 1; cnt[lv] = (cnt[lv] || 0) + 1; const want = String(cnt[lv]);
      if (m[2] !== want) edits.push([o + lv, o + lv + m[2].length, want]); inList = true; }
    else if (b){ cnt.length = b[1].length + 1; cnt[b[1].length] = 0; inList = true; }
    else if (!(inList && /^ +\S/.test(ln))){ cnt.length = 0; inList = false; }
    o += ln.length + 1; }
  for (let k = edits.length - 1; k >= 0; k--) ta.setRangeText(edits[k][2], edits[k][0], edits[k][1], 'preserve');
  return edits.length > 0;
}
// Zeilenanfänge aller Zeilen im markierten Bereich
function selLineStarts(ta){
  const v = ta.value, s0 = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, out = [];
  const e = Math.max(s0, ta.selectionEnd - (ta.selectionEnd > ta.selectionStart ? 1 : 0));
  for (let st = s0; st <= e && st <= v.length;){ out.push(st); const n = v.indexOf('\n', st); if (n < 0 || n >= e) break; st = n + 1; }
  return out;
}
// Enter = neuer Punkt, Strg+Enter = neue Zeile im selben Punkt, Enter im leeren Punkt = Aufzählung beenden
// v3.14: Tab / Umschalt+Tab = Punkt ein-/ausrücken, Strg+Umschalt+8 = Punkte, Strg+Umschalt+7 = Nummern
function listKey(ev, ta){
  const ctrl = ev.ctrlKey || ev.metaKey;
  if (ta._autoList && !['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key) && autoListUndo(ev, ta)) return true;   // v3.24
  if (ctrl && ev.shiftKey && !ev.altKey && (ev.code === 'Digit8' || ev.code === 'Digit7')){ ev.preventDefault(); ev.stopPropagation(); toggleList(ev.code === 'Digit7' ? 'num' : 'dot'); return true; }
  const v = ta.value, c = ta.selectionStart, ls = v.lastIndexOf('\n', c - 1) + 1;
  if (autoList(ev, ta, v, c, ls)) return true;
  if (ev.key === 'Tab' && !ctrl && !ev.altKey){
    const starts = selLineStarts(ta).filter(st => /^( *)(• |\d+\. )/.test(v.slice(st)));
    if (!starts.length) return false;
    ev.preventDefault(); ev.stopPropagation();
    for (let k = starts.length - 1; k >= 0; k--){ const st = starts[k];
      if (!ev.shiftKey) ta.setRangeText('  ', st, st, 'preserve');
      else { const sp = /^ {1,2}/.exec(v.slice(st)); if (sp) ta.setRangeText('', st, st + sp[0].length, 'preserve'); } }
    renumberList(ta); ta.dispatchEvent(new Event('input')); return true;
  }
  if (ev.key !== 'Enter' || ev.shiftKey || ev.altKey) return false;
  if (!listLine(v, ls)) return false;
  const it = listItemAt(v, ls); if (!it) return false;
  ev.preventDefault(); ev.stopPropagation();
  const n = v.indexOf('\n', c), le = n < 0 ? v.length : n, pre = ' '.repeat(it.lead);
  if (!ctrl && it.ls === ls && v.slice(ls, le) === pre + it.mark){   // leerer Punkt: ausrücken bzw. Liste beenden
    if (it.lead) ta.setRangeText('', ls, ls + 2, 'end'); else ta.setRangeText('', ls, le, 'end'); }
  else if (ctrl) ta.setRangeText('\n' + ' '.repeat(it.lead + it.mark.length), c, ta.selectionEnd, 'end');
  else ta.setRangeText('\n' + pre + (it.mark === '• ' ? '• ' : (parseInt(it.mark) + 1) + '. '), c, ta.selectionEnd, 'end');
  renumberList(ta); ta.dispatchEvent(new Event('input')); return true;
}
// v3.24: automatische Listen-Erkennung am Zeilenanfang: „1.“ / „1)“ + Leertaste oder Tab = Nummern, „-“ / „*“ + Leertaste = Punkte.
// Gilt nur, wenn vor dem Cursor in der Zeile nichts anderes steht (Einrückung = Ebene). Strg+Z = rückgängig.
function autoList(ev, ta, v, c, ls){
  if ((ev.key !== ' ' && ev.key !== 'Tab') || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || ta.selectionEnd !== c) return false;
  const m = /^( *)(?:(\d+)[.)]|([-*]))$/.exec(v.slice(ls, c));
  if (!m || (ev.key === 'Tab' && (m[3] || (editing && editing.cell)))) return false;   // Tab in Tabellenzellen = nächste Zelle
  if (/^( *)(• |\d+\. )/.test(v.slice(ls)) ) return false;   // schon eine Listenzeile
  ev.preventDefault(); ev.stopPropagation();
  ta.setRangeText(m[3] ? '• ' : m[2] + '. ', ls + m[1].length, c, 'end');
  renumberList(ta); ta.dispatchEvent(new Event('input'));
  msg((m[3] ? 'Aufzählung' : 'Nummerierung') + ' automatisch gestartet: Enter = neuer Punkt, Strg+Enter = neue Zeile im selben Punkt, Tab / Umschalt+Tab = ein-/ausrücken, Enter im leeren Punkt = Ende. Rücktaste direkt danach = zurück zu normalem Text.');
  ta._autoList = {pos: ta.selectionStart, ls: ls + m[1].length, raw: v.slice(ls + m[1].length, c) + (ev.key === 'Tab' ? '\t' : ' ')};
  return true;
}
// Rücktaste direkt nach der automatischen Erkennung: Listenzeichen wieder in den getippten Text zurückverwandeln
function autoListUndo(ev, ta){
  const u = ta._autoList; ta._autoList = null;
  if (!u || ev.key !== 'Backspace' || ta.selectionStart !== u.pos || ta.selectionEnd !== u.pos) return false;
  ev.preventDefault(); ev.stopPropagation();
  // „1. “ mit normalem Leerzeichen wäre wieder eine Listenzeile → geschütztes Leerzeichen
  ta.setRangeText(u.raw.replace(/[\t ]$/, /^\d/.test(u.raw) ? ' ' : ' '), u.ls, u.pos, 'end'); renumberList(ta); ta.dispatchEvent(new Event('input'));
  msg('Normaler Text statt Liste.'); return true;
}
// Knopf „• Liste“ / „1. Liste“: Punkte bzw. Nummern für die Zeile(n) am Cursor ein-/ausschalten
function toggleList(kind = 'dot'){ setList(kind, null); }
// v3.18: Listenart der aktuellen/markierten Zeilen ('dot' | 'num' | 'none' oder null); on = null → umschalten
function listKindAt(){
  const ta = editing && editing.ta; if (!ta) return null;
  const it = listItemAt(ta.value, ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1);
  return it && listLine(ta.value, ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1) ? (it.mark === '• ' ? 'dot' : 'num') : 'none';
}
function setList(kind = 'dot', on = true){
  const ta = editing && editing.ta, a = editing && pageById(editing.pid)?.annots[editing.i];
  if (!ta || (a && a.math && !editing.cell)){ msg('Aufzählung: Erst in einen Text oder eine Tabellenzelle klicken.'); return; }
  const none = kind === 'none'; if (none){ kind = 'dot'; on = false; }
  const re = kind === 'num' ? /^( *)\d+\. / : /^( *)• /, v = ta.value, lineAt = st => { const n = v.indexOf('\n', st); return v.slice(st, n < 0 ? v.length : n); };
  const isCont = l => /^ +\S/.test(l) && !LIST_RE.test(l);
  const starts = selLineStarts(ta);
  // v3.18: Cursor in einer Folgezeile → der ganze Punkt; Folgezeilen des letzten Punktes gehören mit dazu
  if (isCont(lineAt(starts[0])) && listLine(v, starts[0])){ const it = listItemAt(v, starts[0]); if (it && it.ls < starts[0]) starts.unshift(it.ls); }
  if (listLine(v, starts[starts.length - 1])) for (let n = v.indexOf('\n', starts[starts.length - 1]); n >= 0 && isCont(lineAt(n + 1)); n = v.indexOf('\n', n + 1)) starts.push(n + 1);
  const lines = starts.map(lineAt);
  const items = lines.filter(l => !isCont(l));   // Folgezeilen zählen nicht mit
  if (on === null) on = !items.every(l => re.test(l));
  const collapsed = ta.selectionStart === ta.selectionEnd;
  for (let k = starts.length - 1; k >= 0; k--){ const st = starts[k], l = lines[k];
    if (isCont(l)){   // Folgezeile bleibt; ohne Liste fällt ihre Einrückung weg
      if (!on && listLine(v, st)){ const sp = l.match(/^ +/)[0].length, c = ta.selectionStart; ta.setRangeText('', st, st + sp, 'preserve');
        if (collapsed && c >= st && c <= st + sp) ta.setSelectionRange(st, st); }
      continue; }
    const m = /^( *)(• |\d+\. )?/.exec(l), lead0 = m[1].length, old = m[2] ? m[2].length : 0, ins = on ? (kind === 'num' ? '1. ' : '• ') : '';
    if (!m[2] && !on) continue;   // keine Listenzeile: nichts zu entfernen
    const cut = none ? 0 : lead0, lead = cut;   // „Keine Liste“: auch die Ebenen-Einrückung entfernen
    const c = ta.selectionStart;
    ta.setRangeText(ins, st + lead, st + lead0 + old, 'preserve');
    if (collapsed && c >= st && c <= st + lead0 + old) ta.setSelectionRange(st + lead + ins.length, st + lead + ins.length);   // Cursor hinter das Zeichen
  }
  renumberList(ta); ta.focus(); ta.dispatchEvent(new Event('input'));
  msg(on ? (kind === 'num' ? 'Nummerierung an' : 'Aufzählung an') + ': Enter = neuer Punkt, Strg+Enter = neue Zeile im selben Punkt, Tab / Umschalt+Tab = ein-/ausrücken, Enter im leeren Punkt = Ende.' : (kind === 'num' ? 'Nummerierung aus.' : 'Aufzählung aus.'));
}
// v3.18: Auswahlmenü am Knopf „• Liste“: Punkte / Nummern / keine Liste (wirkt auf aktuelle oder markierte Zeilen,
// schaltet eine bestehende Liste um; Ebenen bleiben erhalten)
function openListMenu(btn){
  let m = document.getElementById('listMenu');
  if (!m){ m = document.createElement('div'); m.id = 'listMenu'; document.body.append(m);
    m.addEventListener('mousedown', e => e.preventDefault());   // Fokus im Textfeld behalten
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#listMenu') && e.target !== m._btn && !(m._btn && m._btn.contains(e.target))) m.classList.remove('open'); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') m.classList.remove('open'); }, true); }
  if (m.classList.contains('open') && m._btn === btn){ m.classList.remove('open'); return; }
  m._btn = btn; const cur = listKindAt();
  m.innerHTML = '';
  for (const [k, label, tip] of [['dot', '• Punkte', 'Aufzählung mit Punkten (Strg+Umschalt+8)'], ['num', '1. Nummern', 'Nummerierte Liste (Strg+Umschalt+7)'], ['none', '✕ Keine Liste', 'Listenzeichen und Einrückung entfernen']]){
    const b = document.createElement('button'); b.textContent = label; b.title = tip; b.dataset.list = k;
    if (cur === k) b.classList.add('on');
    b.onclick = () => { m.classList.remove('open'); setList(k, true); };
    m.append(b); }
  const r = btn.getBoundingClientRect(); m.style.left = Math.min(r.left, innerWidth - 200) + 'px'; m.style.top = (r.bottom + 2) + 'px';
  m.classList.add('open');
}
