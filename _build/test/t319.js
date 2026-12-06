// ===== Tests v3.19: Spalten in Fortsetzungen, leere angehängte Seite =====
const H = `
  const type = (s) => { const ta = editing.ta; ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); };
  const mkTable = (p, y, rows, head) => { const v1 = vpOf(p, 1), M = marginBox(v1, 1), h = 20;
    const a = {t:'table', p:[P(v1, [M.x0, y]), P(v1, [M.x0 + 300, y + rows*h])], rows, cols:2, head, cells: Array.from({length: rows}, (_, r) => ['Zeile ' + (r+1), '']),
      colW:[0.5, 0.5], rowH: Array(rows).fill(1/rows), size: 11, fam:'sans', color:'#000000', w:0.75, rowMin: Array(rows).fill(h)};
    p.annots.push(a); drawAnnots(p.id); return p.annots.length - 1; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const split = async () => { await newDocument('A4', false, 1); const p = pages[0], M = marginBox(vpOf(p, 1), 1);
    const i = mkTable(p, M.y1 - 5*20 - 2, 5, true), a = p.annots[i]; a.cells[0] = ['Kopf A', 'Kopf B'];
    a.cells[3][1] = 'A\\nB\\nC\\nD\\nE\\nF'; fitTableRows(p, a); await tableOverflow(p.id, i);
    return {p, i, a, q: pages[1], b: pages[1].annots.find(x => x.t === 'table')}; };
`;
module.exports = [
  ['Spalte einfügen wirkt in der Fortsetzung', `async () => { ${H} const {p, i, a, b} = await split();
     tableOp('colRight', {pid: p.id, i, cell: [1, 0]});
     const r1 = {erste: a.cols + ' ' + a.cells[0].join('|'), fortsetzung: b.cols + ' ' + b.cells.map(r => r.join('|')).join(' / '), colW: b.colW.map(x => Math.round(x * 100))};
     const q = pages[1]; tableOp('colDel', {pid: q.id, i: q.annots.indexOf(b), cell: [1, 1]});
     return Object.assign(r1, {nachLoeschenErste: a.cols + ' ' + a.cells[0].join('|'), nachLoeschenFortsetzung: b.cols}); }`],
  ['Löschen fragt, wenn nur die Fortsetzung Text hat', `async () => { ${H} const {p, i, a, b} = await split(); b.cells[1][1] = 'Wichtig';
     let gefragt = ''; window.confirm = t => { gefragt = t; return false; }; a.cells.forEach(r => r[1] = '');
     tableOp('colDel', {pid: p.id, i, cell: [1, 1]}); return {gefragt: !!gefragt, spaltenErste: a.cols, spaltenFortsetzung: b.cols}; }`],
  ['Leere angehängte Seite wird zum Löschen angeboten', `async () => { ${H} const {p, i, a, q} = await split();
     const n0 = pages.length; let gefragt = ''; window.confirm = t => { gefragt = t; return true; };
     startCellEdit(q.id, q.annots.findIndex(x => x.t === 'table'), [1, 1]); editing.ta.select(); type('kurz'); await wait(100); commitEdit(); await wait(800);
     return {seitenVorher: n0, seitenNachher: pages.length, gefragt, zeilenErste: a.rows, angehaengtMerker: q.autoTbl}; }`],
];
