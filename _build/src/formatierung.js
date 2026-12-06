// ===== v3.18: Zeichenformat beim Tippen – „ab jetzt fett/kursiv/unterstrichen“ ohne Markierung (wie Hoch/Tief) =====
/* Cursor ohne Markierung in einem nicht leeren Textfeld: F / K / U merken das Format für die nächsten getippten Zeichen vor
   (editing.typeSty = {at: Cursorstelle, cb/ci/cu: true|false}). Das erste eingefügte Zeichen bekommt es, die folgenden
   übernehmen es wie gewohnt vom Zeichen davor (remapStyles). Wandert der Cursor weg, verfällt die Vormerkung.
   Leeres Textfeld oder Element nur ausgewählt (nicht im Bearbeiten): wie bisher das ganze Textfeld. */
const TYPE_KEYS = {bold: 'cb', ital: 'ci', under: 'cu'};
const TYPE_BTN = {cb: '#pBold', ci: '#pItal', cu: '#pUnder'};
const TYPE_NAME = {bold: 'Fett', ital: 'Kursiv', under: 'Unterstrichen'};

// true = vorgemerkt (applyProp ändert dann nichts am Textfeld)
function typeStyleSet(a, k, v){
  const ta = editing && !editing.cell ? editing.ta : null;
  if (!TYPE_KEYS[k] || !ta || !isLayText(a) || ta.selectionStart !== ta.selectionEnd || !(a.text || '').length) return false;
  const at = ta.selectionStart, ts = editing.typeSty && editing.typeSty.at === at ? editing.typeSty : {at};
  ts[TYPE_KEYS[k]] = !!v; editing.typeSty = ts; typeStyleUi();
  msg(`${TYPE_NAME[k]} ${v ? 'an' : 'aus'}: gilt für das, was du jetzt tippst. Ganzes Textfeld: erst alles markieren (Strg+A).`);
  return true;
}
// nach remapStyles im input-Ereignis: eingefügte Zeichen bekommen das vorgemerkte Format
function typeStyleApply(a, oldT, newT){
  const ts = editing && editing.typeSty; if (!ts) return;
  const n0 = oldT.length, n1 = newT.length; let p0 = 0;
  while (p0 < n0 && p0 < n1 && oldT[p0] === newT[p0]) p0++;
  let s0 = 0; while (s0 < n0 - p0 && s0 < n1 - p0 && oldT[n0-1-s0] === newT[n1-1-s0]) s0++;
  const ins = n1 - p0 - s0; if (ins <= 0) return;
  editing.typeSty = null;
  if (p0 !== ts.at) return;   // anderswo eingefügt: Vormerkung verfällt
  for (const key of ['cb', 'ci', 'cu']){ if (ts[key] === undefined) continue;
    if (!a[key]) a[key] = new Array(n1).fill(null);
    for (let q = p0; q < p0 + ins; q++) if (newT[q] !== '\n') a[key][q] = ts[key]; }
}
// Knöpfe F / K / U zeigen das Format an der Schreibmarke (Zeichen davor) bzw. am Anfang der Markierung
function typeStyleUi(){
  if (!editing || editing.cell || !editing.ta) return; const a = pageById(editing.pid)?.annots[editing.i]; if (!isLayText(a)) return;
  const ta = editing.ta, s0 = ta.selectionStart, n = (a.text || '').length; if (!n) return;
  const ts = editing.typeSty && editing.typeSty.at === s0 && s0 === ta.selectionEnd ? editing.typeSty : null;
  if (editing.typeSty && !ts){ editing.typeSty = null; }   // Cursor bewegt: Vormerkung verfällt
  const k = Math.min(n - 1, s0 === ta.selectionEnd ? Math.max(0, s0 - 1) : s0);
  const st = charStyle(a, k), cur = {cb: st.b, ci: st.i, cu: st.u};
  for (const key of ['cb', 'ci', 'cu']) setTog(TYPE_BTN[key], ts && ts[key] !== undefined ? ts[key] : cur[key]);
}
document.addEventListener('selectionchange', () => { if (editing && editing.ta && document.activeElement === editing.ta) typeStyleUi(); });
