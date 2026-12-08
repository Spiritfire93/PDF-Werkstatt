// ===== v3.15: Tabellen – dynamische Zeilenhöhe und seitenübergreifende Tabellen =====
/* Zeilenhöhe: Jede Zeile ist so hoch wie ihr Inhalt, aber nie niedriger als a.rowMin[r] (pt). rowMin wird beim Anlegen
   (aufgezogener Rahmen) und bei jedem manuellen Ziehen/Ändern der Größe gesetzt. Ältere Tabellen ohne rowMin behalten ihre
   bisherigen Höhen als Mindesthöhe.
   Seitenumbruch: Wächst eine Zeile über den unteren DIN-5008-Rand, wandern sie und alle Zeilen darunter auf die nächste
   Seite (bei Bedarf wird eine leere Seite angehängt). Dort entsteht eine Fortsetzungstabelle (contOf = tid der ersten),
   optional mit wiederholter Kopfzeile (headRep). Weitere Überläufe werden vorn in die Fortsetzung eingefügt. */

// Mindesthöhen (pt) der Zeilen – fehlen sie, gelten die aktuellen Höhen
function rowMinOf(a, T){ if (!a.rowMin || a.rowMin.length !== a.rows) a.rowMin = T.rh.slice(); return a.rowMin; }
// nach manuellem Ändern (Ziehen, Größe, gleich verteilen): aktuelle Höhen als Mindesthöhen übernehmen
function setRowMin(p, a, rows){ const T = tableGeom(a, vpOf(p, 1), 1); rowMinOf(a, T); (rows || T.rh.map((_, r) => r)).forEach(r => { a.rowMin[r] = T.rh[r]; }); }

// Seitenübergreifend: Überlauf der Tabelle i auf Seite pid auf die Folgeseite verschieben. Liefert {qid, bi, k, hr} oder null.
async function tableOverflow(pid, i, depth = 0){
  if (!marginsOn || depth > 20) return null;
  const p = pageById(pid), a = p?.annots[i]; if (!a || a.t !== 'table') return null;
  const v1 = vpOf(p, 1), M = marginBox(v1, 1), T = tableGeom(a, v1, 1);
  if (T.y + T.h <= M.y1 + 0.5) return null;
  let k = a.rows; for (let r = 0; r < a.rows; r++) if (T.ys[r+1] > M.y1 + 0.5){ k = r; break; }
  const first = a.headRep ? 1 : (a.head ? 1 : 0);   // Kopfzeile bleibt immer auf der Seite
  if (k <= first){ msg('Tabelle: Die Zeile ist höher als der Platz auf der Seite und kann nicht umbrechen.'); return null; }
  const rep = a.head && a.repHead !== false ? 1 : 0;   // Kopfzeile auf der Folgeseite wiederholen
  // Folgeseite (fehlt sie, wird eine leere Seite im gleichen Format angehängt)
  let at = pages.indexOf(p) + 1, q = pages[at];
  const tid = a.tid || (a.tid = nid('t'));
  let bi = q ? q.annots.findIndex(x => x.t === 'table' && x.contOf === tid) : -1;
  if (!q){ q = await blankPage(v1.width, v1.height); q.autoTbl = true; pages.splice(at, 0, q); await rebuild(); }   // v3.19: Merker für leere Seite
  const vq = vpOf(q, 1), Mq = marginBox(vq, 1);
  // Zeilen ab k herausnehmen
  const rmin = rowMinOf(a, T).slice(), cs = a.cscr ? a.cscr.map(r => r.slice()) : null;
  const moved = a.cells.slice(k), movedH = T.rh.slice(k), movedMin = rmin.slice(k), movedScr = cs ? cs.slice(k) : null;
  a.cells = a.cells.slice(0, k); if (cs) a.cscr = cs.slice(0, k); a.rows = k;
  const hsA = T.rh.slice(0, k), HA = hsA.reduce((s, h) => s + h, 0);
  a.rowH = hsA.map(h => h / HA); a.rowMin = rmin.slice(0, k); a.p = [P(v1, [T.x, T.y]), P(v1, [T.x + T.w, T.y + HA])];
  if (a.cscr && !a.cscr.some(r => r.some(Boolean))) delete a.cscr;
  const nullRow = () => Array(a.cols).fill(null);
  let b = bi >= 0 ? q.annots[bi] : null;
  if (b){   // vorn in die vorhandene Fortsetzung einfügen (hinter die wiederholte Kopfzeile)
    const TB = tableGeom(b, vq, 1), h0 = b.headRep ? 1 : 0, hs = TB.rh.slice(), bm = rowMinOf(b, TB);
    b.cells.splice(h0, 0, ...moved); hs.splice(h0, 0, ...movedH); bm.splice(h0, 0, ...movedMin);
    if (movedScr || b.cscr){ if (!b.cscr) b.cscr = b.cells.map(nullRow).slice(moved.length); b.cscr.splice(h0, 0, ...(movedScr || moved.map(nullRow))); }
    const H = hs.reduce((s, h) => s + h, 0); b.rows = b.cells.length; b.rowH = hs.map(h => h / H); b.p = [P(vq, [TB.x, TB.y]), P(vq, [TB.x + TB.w, TB.y + H])];
  } else {
    const rows = (rep ? [a.cells[0].slice()] : []).concat(moved), hs = (rep ? [T.rh[0]] : []).concat(movedH), H = hs.reduce((s, h) => s + h, 0);
    b = {t:'table', p:[P(vq, [T.x, Mq.y0]), P(vq, [T.x + T.w, Mq.y0 + H])], rows: rows.length, cols: a.cols, head: !!rep, headRep: !!rep,
      cells: rows, colW: a.colW ? a.colW.slice() : Array(a.cols).fill(1 / a.cols), rowH: hs.map(h => h / H), rowMin: (rep ? [rmin[0]] : []).concat(movedMin),
      size: a.size, fam: a.fam, color: a.color, w: a.w, contOf: tid};
    if (a.repHead === false) b.repHead = false;
    if (movedScr) b.cscr = (rep ? [cs[0] ? cs[0].slice() : nullRow()] : []).concat(movedScr);
    q.annots.push(b); bi = q.annots.length - 1;
  }
  b.tid = b.tid || nid('t');
  drawAnnots(pid); drawAnnots(q.id);
  msg(`Tabelle: ${moved.length} Zeile${moved.length > 1 ? 'n' : ''} auf Seite ${pages.indexOf(q) + 1} umgebrochen.`);
  await tableOverflow(q.id, bi, depth + 1);   // die Fortsetzung kann selbst wieder überlaufen
  return {qid: q.id, bi, k, hr: b.headRep ? 1 : 0};
}

// Kopfzeile in den Fortsetzungen gleich halten (Text der ersten Tabelle)
function syncRepHeads(a){
  if (!a.tid || !a.head) return;
  for (const q of pages) for (const b of q.annots) if (b.t === 'table' && b.contOf === a.tid && b.headRep){ b.cells[0] = a.cells[0].slice(); if (pageEls.has(q.id)) drawAnnots(q.id); syncRepHeads(b); }
}

// Nach dem Tippen in einer Zelle: Höhe anpassen und bei Überlauf umbrechen (Editor wandert ggf. mit in die neue Zeile)
async function cellChanged(p, a){
  const grown = fitTableRows(p, a);
  if (!grown) return;
  drawAnnots(p.id);
  const v1 = vpOf(p, 1), R = vRect(v1, a.p[0], a.p[1]);
  if (!marginsOn || R.y + R.h <= marginBox(v1, 1).y1 + 0.5 || !editing || !editing.cell){ cellShrunk(p, a); return; }   // v3.18
  const i = p.annots.indexOf(a), cell = editing.cell.slice(), pos = editing.ta.selectionStart;
  commitEdit();
  const res = await tableOverflow(p.id, i);
  if (!res || cell[0] < res.k){ startCellEdit(p.id, i, cell); editing && editing.ta.setSelectionRange(pos, pos); return; }
  startCellEdit(res.qid, res.bi, [cell[0] - res.k + res.hr, cell[1]]); editing && editing.ta.setSelectionRange(pos, pos);
  scrollToPage(res.qid);
}

// ===== v3.18: Fortsetzungen gemeinsam verschieben, Zeilen zurückholen =====
// Alle Teile einer seitenübergreifenden Tabelle in Reihenfolge: [{p, a}, …] (Anfang über contOf, dann die Fortsetzungen)
function tableParts(a){
  const find = pred => { for (const q of pages) for (const b of q.annots) if (b.t === 'table' && pred(b)) return {p: q, a: b}; return null; };
  let root = {p: pages.find(q => q.annots.includes(a)), a}, guard = 0;
  while (root.a.contOf && guard++ < 50){ const up = find(b => b.tid === root.a.contOf); if (!up) break; root = up; }
  const out = [root]; guard = 0;
  while (out[out.length-1].a.tid && guard++ < 50){ const t = out[out.length-1].a.tid, nx = find(b => b.contOf === t); if (!nx) break; out.push(nx); }
  return out;
}
// Lage und Spaltenbreiten des Teils a auf alle anderen Teile übertragen (x, Breite, colW); true = etwas geändert
function tableSyncParts(p, a){
  const parts = tableParts(a); if (parts.length < 2) return false;
  const v1 = vpOf(p, 1), R = vRect(v1, a.p[0], a.p[1]); let ch = false;
  for (const {p: q, a: b} of parts){ if (b === a) continue;
    const vq = vpOf(q, 1), Rq = vRect(vq, b.p[0], b.p[1]);
    if (Math.abs(Rq.x - R.x) < 0.01 && Math.abs(Rq.w - R.w) < 0.01 && (b.cols !== a.cols || JSON.stringify(b.colW) === JSON.stringify(a.colW))) continue;
    b.p = [P(vq, [R.x, Rq.y]), P(vq, [R.x + R.w, Rq.y + Rq.h])];
    if (b.cols === a.cols && a.colW) b.colW = a.colW.slice();
    fitTableRows(q, b); if (pageEls.has(q.id)) drawAnnots(q.id); ch = true; }
  return ch;
}
// Ist unten auf der Seite wieder Platz, Zeilen aus der Fortsetzung zurückholen (leere Fortsetzung verschwindet).
// Liefert die Zahl der zurückgeholten Zeilen.
function tablePullBack(pid, i, depth = 0){
  if (!marginsOn || depth > 20) return 0;
  const p = pageById(pid), a = p?.annots[i]; if (!a || a.t !== 'table' || !a.tid) return 0;
  const v1 = vpOf(p, 1), M = marginBox(v1, 1); let n = 0, guard = 0;
  for (;;){ if (guard++ > 500) break;
    const parts = tableParts(a), k = parts.findIndex(x => x.a === a), nx = parts[k + 1]; if (!nx) break;
    const {p: q, a: b} = nx, vq = vpOf(q, 1), h0 = b.headRep ? 1 : 0;
    if (b.rows <= h0){   // leere Fortsetzung entfernen; ihre eigene Fortsetzung hängt sich an a
      const nn = parts[k + 2]; if (nn) nn.a.contOf = a.tid;
      q.annots.splice(q.annots.indexOf(b), 1); if (pageEls.has(q.id)) drawAnnots(q.id); offerDropEmptyPage(q); continue; }
    const T = tableGeom(a, v1, 1), TB = tableGeom(b, vq, 1), need = TB.rh[h0];
    if (T.y + T.h + need > M.y1 + 0.5) break;
    // Zeile h0 von b ans Ende von a
    const hs = T.rh.slice(), am = rowMinOf(a, T), bm = rowMinOf(b, TB), bh = TB.rh.slice();
    a.cells.push(b.cells[h0]);   // gleiches Array: ein offener Editor findet seine Zeile wieder
    hs.push(need); am.push(bm[h0] ?? need);
    if (a.cscr || b.cscr){ if (!a.cscr) a.cscr = a.cells.slice(0, -1).map(() => Array(a.cols).fill(null)); a.cscr.push(b.cscr && b.cscr[h0] ? b.cscr[h0].slice() : Array(a.cols).fill(null)); }
    b.cells.splice(h0, 1); bh.splice(h0, 1); bm.splice(h0, 1); if (b.cscr) b.cscr.splice(h0, 1);
    const H = hs.reduce((s, h) => s + h, 0); a.rows = a.cells.length; a.rowH = hs.map(h => h / H); a.p = [P(v1, [T.x, T.y]), P(v1, [T.x + T.w, T.y + H])];
    b.rows = b.cells.length;
    if (b.rows){ const HB = bh.reduce((s, h) => s + h, 0); b.rowH = bh.map(h => h / HB); b.p = [P(vq, [TB.x, TB.y]), P(vq, [TB.x + TB.w, TB.y + HB])]; }
    if (a.cscr && !a.cscr.some(r => r && r.some(Boolean))) delete a.cscr; if (b.cscr && !b.cscr.some(r => r && r.some(Boolean))) delete b.cscr;
    n++;
  }
  if (n){ drawAnnots(pid); msg(`Tabelle: ${n} Zeile${n > 1 ? 'n' : ''} von der Folgeseite zurückgeholt.`); }
  // die Fortsetzung hat jetzt selbst unten Platz
  const parts = tableParts(a), k = parts.findIndex(x => x.a === a), nx = parts[k + 1];
  if (nx && n) n += tablePullBack(nx.p.id, nx.p.annots.indexOf(nx.a), depth + 1);
  return n;
}
// nach Verschieben, Größe ändern, Spalten ziehen, Zeilen löschen …: Teile angleichen und ggf. Zeilen zurückholen
function tableAfterChange(p, a){
  if (!a || a.t !== 'table') return;
  tableSyncParts(p, a);
  for (const {p: q, a: b} of tableParts(a)) tablePullBack(q.id, q.annots.indexOf(b));
}
// v3.18: Zelle ist kleiner geworden – Zeilen zurückholen. Liegt die Zelle in einer Fortsetzung, kann ihre Zeile selbst auf
// die Seite davor wandern: dann wandert der Editor mit (die Zeile wird über ihr cells-Array wiedergefunden).
function cellShrunk(p, a){
  if (!marginsOn) return;
  const parts = tableParts(a), k = parts.findIndex(x => x.a === a);
  if (!editing || !editing.cell || k <= 0){ tablePullBack(p.id, p.annots.indexOf(a)); return; }
  const prev = parts[k - 1], TB = tableGeom(a, vpOf(p, 1), 1), h0 = a.headRep ? 1 : 0;
  const Tp = tableGeom(prev.a, vpOf(prev.p, 1), 1), M = marginBox(vpOf(prev.p, 1), 1);
  if (a.rows <= h0 || Tp.y + Tp.h + TB.rh[h0] > M.y1 + 0.5){ tablePullBack(p.id, p.annots.indexOf(a)); return; }
  const cell = editing.cell.slice(), pos = editing.ta.selectionStart; commitEdit();
  const row = a.cells[cell[0]];
  tablePullBack(prev.p.id, prev.p.annots.indexOf(prev.a));
  for (const q of pages) for (let i = 0; i < q.annots.length; i++){ const b = q.annots[i]; if (b.t !== 'table') continue; const r = b.cells.indexOf(row);
    if (r >= 0){ startCellEdit(q.id, i, [r, cell[1]]); if (editing) editing.ta.setSelectionRange(pos, pos); if (q !== p) scrollToPage(q.id); return; } }
}

// ===== v3.19: Spalten in allen Teilen, leere angehängte Seite =====
// Spalte in den anderen Teilen gleich einfügen/löschen (aufrufen, bevor a selbst geändert wird: Spaltenzahl noch gleich)
function tableColsInParts(a, op, c){
  const parts = tableParts(a).filter(x => x.a !== a && x.a.cols === a.cols);
  for (const {p: q, a: b} of parts){
    if (!b.colW) b.colW = Array(b.cols).fill(1 / b.cols);
    const grid = b.cscr;
    if (op === 'colDel'){ const S = 1 - b.colW[c]; b.colW.splice(c, 1); b.colW = b.colW.map(f => f / S);
      b.cells.forEach(r => r.splice(c, 1)); if (grid) grid.forEach(r => r && r.splice(c, 1)); b.cols--; }
    else { const k = op === 'colLeft' ? c : c + 1, fNew = b.colW[c], S = 1 + fNew; b.colW.splice(k, 0, fNew); b.colW = b.colW.map(f => f / S);
      b.cells.forEach(r => r.splice(k, 0, '')); if (grid) grid.forEach(r => r && r.splice(k, 0, null)); b.cols++; }
    if (b.cscr && !b.cscr.some(r => r && r.some(Boolean))) delete b.cscr;
    fitTableRows(q, b); if (pageEls.has(q.id)) drawAnnots(q.id);
  }
  return parts.length;
}
// Steht in Spalte c irgendeines Teils Text?
function tableColHasText(a, c){ return tableParts(a).some(x => x.a.cols === a.cols && x.a.cells.some(r => r[c])); }
// Eine für die Tabelle angehängte Seite (q.autoTbl) ist leer geworden: Löschen anbieten (erst wenn nichts mehr bearbeitet wird)
function offerDropEmptyPage(q){
  if (!q || !q.autoTbl || q.annots.length) return;
  q.autoTbl = false;
  const ask = async () => {
    if (!pages.includes(q) || q.annots.length || pages.length < 2) return;
    if (editing){ setTimeout(ask, 1000); return; }
    if (!confirm(`Seite ${pages.indexOf(q) + 1} ist jetzt leer (sie wurde für die Tabelle angehängt). Seite löschen?`)) return;
    snap(); const i = pages.indexOf(q); pages = pages.filter(x => x !== q); selPages.clear();
    if (curId === q.id) curId = pages[Math.min(i, pages.length - 1)].id;
    await rebuild(); msg('Leere Seite gelöscht. Strg+Z = rückgängig.');
  };
  setTimeout(ask, 300);
}
