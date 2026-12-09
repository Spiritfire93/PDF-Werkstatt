// ===== v3.28: PDF ausfüllbar machen (Formularfelder) =====
/* Element t:'field' = {p:[Ecke, Ecke], kind:'text'|'check', multi, name, fid, val?}. In der Werkstatt blaue, gestrichelte
   Rahmen (verschieben, Größe ändern, Entf; Doppelklick = Name/Art/Vorgabe). Beim Speichern werden daraus echte
   PDF-Formularfelder (AcroForm) ohne Rand und Hintergrund: Edge/Acrobat zeigen sie zum Ausfüllen an, Tab springt von
   Feld zu Feld. Jedes Feld trägt die Kennung /PWField = fid; beim Neuöffnen werden diese Felder wieder zu Rahmen
   (Eingetragenes bleibt als Vorgabe erhalten, siehe zeichen-objekte.js). */
const fieldCfg = {kind:'text'};

// ===== Namen =====
function fieldNames(except){ const s = new Set(); for (const p of pages) for (const a of p.annots) if (a.t === 'field' && a !== except) s.add(a.name); return s; }
function fieldUniqueName(name, except){
  const base = FormDetect.cleanName(name) || 'Feld', used = fieldNames(except);
  if (!used.has(base)) return base;
  let k = 2; while (used.has(base + '_' + k)) k++; return base + '_' + k;
}

// ===== Anzeige (aus annotSvg) =====
function fieldSvg(g, a, vp, scale){
  const r = vRect(vp, a.p[0], a.p[1]);
  el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, class:'area fieldbox' + (a.kind === 'check' ? ' chk' : '')}, g);
  el('rect', {x:r.x, y:r.y, width:r.w, height:r.h, fill:'none', stroke:'transparent', 'stroke-width':10}, g);
  if (a.kind === 'check'){
    if (a.val){ const t = el('text', {x:r.x + r.w/2, y:r.y + r.h*0.8, 'font-size':r.h*0.9, 'text-anchor':'middle', class:'fieldval'}, g); t.textContent = '✓'; }
  } else if (a.val){
    const fs = Math.min(r.h*0.6, fieldFontSize(a)*scale), t = el('text', {x:r.x + 2*scale, y:r.y + Math.min(r.h - 2*scale, fs + 2*scale), 'font-size':fs, 'font-family':CSSFAM.sans, class:'fieldval'}, g);
    t.textContent = String(a.val).split('\n')[0];
  }
  if (r.h >= 10 && r.w >= 24){
    const t = el('text', {x:r.x + 2, y:r.y - 2, 'font-size':Math.max(7, Math.min(10, 7*scale)), 'font-family':CSSFAM.sans, class:'fieldname'}, g);
    t.textContent = a.name + (a.multi ? ' ¶' : '');
  }
}
// Schriftgröße im Feld (pt): passend zur Höhe, mehrzeilig fest 10 pt
function fieldFontSize(a){ const h = Math.abs(a.p[0][1] - a.p[1][1]); return a.multi ? 10 : Math.max(6, Math.min(12, h*0.62)); }

// ===== Werkzeug „Formularfeld“ =====
// Neues Feld beim Aufziehen (aus onPointerDown)
function newField(pt){
  const kind = fieldCfg.kind === 'check' ? 'check' : 'text';
  return {t:'field', p:[pt, pt], kind, multi: fieldCfg.kind === 'multi', name: fieldUniqueName(kind === 'check' ? 'Ankreuzfeld' : 'Feld'), fid: nid('f')};
}
// nur geklickt: Ankreuzfeld 11 pt, Textfeld 150 × 16 pt (ab Klickpunkt)
function fieldClickSize(a, vp){
  const v = V(vp, a.p[0]), s = zoom;
  a.p = a.kind === 'check' ? [P(vp, [v[0] - 5.5*s, v[1] - 5.5*s]), P(vp, [v[0] + 5.5*s, v[1] + 5.5*s])]
                           : [P(vp, [v[0], v[1] - 14*s]), P(vp, [v[0] + 150*s, v[1] + (a.multi ? 46 : 2)*s])];
}
function fieldMsg(){ return 'Formularfeld: Rahmen aufziehen (oder klicken) – oder „Felder erkennen“. Blaue Rahmen werden beim Speichern zu Feldern, die man in Edge mit Tab nacheinander ausfüllt. Doppelklick = Name, Art, Vorgabe.'; }

// ===== Dialog: Name, Art, Vorgabe =====
function editField(pid, i){
  const p = pageById(pid), a = p?.annots[i]; if (!a || a.t !== 'field') return;
  const d = $('#dField');
  $('#fdName').value = a.name; $('#fdKind').value = a.kind === 'check' ? 'check' : a.multi ? 'multi' : 'text';
  $('#fdVal').value = a.kind === 'check' ? '' : (a.val || ''); $('#fdChk').checked = a.kind === 'check' && !!a.val;
  const sync = () => { const c = $('#fdKind').value === 'check'; $('#fdValRow').style.display = c ? 'none' : ''; $('#fdChkRow').style.display = c ? '' : 'none'; };
  $('#fdKind').onchange = sync; sync();
  $('#fdOk').onclick = () => {
    const nm = FormDetect.cleanName($('#fdName').value);
    if (!nm){ alert('Bitte einen Namen eingeben (er erscheint beim Ausfüllen als Hinweis).'); return; }
    d.close(); snap();
    a.name = fieldUniqueName(nm, a); const k = $('#fdKind').value;
    a.kind = k === 'check' ? 'check' : 'text'; a.multi = k === 'multi';
    if (a.kind === 'check'){ if ($('#fdChk').checked) a.val = true; else delete a.val; }
    else { const v = $('#fdVal').value; if (v) a.val = v; else delete a.val; }
    delete a.auto; drawAnnots(pid);
    msg(a.name === nm ? `Feld „${a.name}“ geändert.` : `Feld heißt „${a.name}“ (der Name „${nm}“ war schon vergeben).`);
  };
  $('#fdDel').onclick = () => { d.close(); selAnn = {pid, i}; deleteAnn(); };
  $('#fdCancel').onclick = () => d.close();
  $('#fdName').onkeydown = $('#fdVal').onkeydown = e => { if (e.key === 'Enter' && !(e.target.id === 'fdVal' && $('#fdKind').value === 'multi')){ e.preventDefault(); $('#fdOk').click(); } };
  d.showModal(); $('#fdName').focus(); $('#fdName').select();
}

// ===== Felder erkennen =====
async function detectFields(all){
  if (!pages.length) return;
  if (editing) commitEdit();
  const list = all ? pages.slice() : targetPages();
  const found = [];
  await busy('Suche Formularfelder …', async () => {
    for (let n = 0; n < list.length; n++){
      msg(`Suche Formularfelder … Seite ${n+1} von ${list.length}`);
      try { found.push([list[n], await FormDetect.page(list[n])]); } catch(e){ console.warn('Felderkennung fehlgeschlagen, Seite', n+1, e); }
    }
  });
  const total = found.reduce((s, f) => s + f[1].length, 0);
  if (!total){ msg('Keine Felder erkannt. Felder von Hand aufziehen (Werkzeug „Formularfeld“).'); return; }
  snap();
  for (const [p, fs] of found){ for (const a of fs){ a.name = fieldUniqueName(a.name); p.annots.push(a); } if (pageEls.has(p.id)) drawAnnots(p.id); }
  if (tool !== 'field') setTool('field');
  const nPages = found.filter(f => f[1].length).length;
  msg(`${total} Felder auf ${nPages} Seite(n) erkannt. Bitte prüfen: blaue Rahmen verschieben, Größe ändern, Entf = löschen, Doppelklick = Name/Art. Speichern macht die PDF ausfüllbar.`);
}
function removeFields(){
  const t = targetPages(), n = t.reduce((s, p) => s + p.annots.filter(a => a.t === 'field').length, 0);
  if (!n){ msg('Auf den gewählten Seiten gibt es keine Formularfelder.'); return; }
  if (!confirm(`${n} Formularfeld(er) auf ${t.length === 1 ? 'dieser Seite' : t.length + ' Seiten'} entfernen?`)) return;
  snap(); t.forEach(p => { p.annots = p.annots.filter(a => a.t !== 'field'); if (pageEls.has(p.id)) drawAnnots(p.id); });
  selAnn = null; multi = null; updateButtons(); msg(`${n} Formularfeld(er) entfernt. Strg+Z = rückgängig.`);
}

// ===== Speichern (nach dem Zeichnen aller Seiten aus buildPdf) =====
async function pdfFields(out, items){
  if (!items.length) return 0;
  const L = PDFLib, form = out.getForm(), helv = await out.embedFont(StandardFonts.Helvetica);
  const used = new Set(); try { form.getFields().forEach(f => used.add(f.getName())); } catch(e){}
  let made = 0;
  for (const {page, a, R} of items){
    let name = FormDetect.cleanName(a.name) || 'Feld'; const base = name; let k = 2; while (used.has(name)) name = base + '_' + k++; used.add(name);
    const x = Math.min(a.p[0][0], a.p[1][0]), y = Math.min(a.p[0][1], a.p[1][1]), w = Math.abs(a.p[0][0] - a.p[1][0]), h = Math.abs(a.p[0][1] - a.p[1][1]);
    if (w < 2 || h < 2) continue;
    const opt = {x, y, width:w, height:h, borderWidth:0, rotate:degrees(R)};
    let f = null;
    try {
      if (a.kind === 'check'){ f = form.createCheckBox(name); f.addToPage(page, opt); if (a.val) f.check(); }
      else {
        f = form.createTextField(name); if (a.multi) f.enableMultiline();
        f.addToPage(page, {...opt, font:helv});
        f.setFontSize(fieldFontSize(a));   // erst nach addToPage (braucht /DA)
        if (a.val){ try { helv.encodeText(String(a.val)); f.setText(String(a.val)); } catch(e){ console.warn('Vorgabe enthält Zeichen außerhalb von Helvetica, bleibt leer', name); } }
      }
      f.acroField.dict.set(L.PDFName.of('PWField'), L.PDFString.of(a.fid || ''));
      f.acroField.dict.set(L.PDFName.of('TU'), L.PDFHexString.fromText(a.name));   // Hinweis beim Überfahren
      made++;
    } catch(e){ console.warn('Formularfeld nicht angelegt', name, e); if (f){ try { form.removeField(f); } catch(_){} } }
  }
  return made;
}

// ===== Knöpfe =====
$('#fDetect').onclick = () => detectFields(false);
$('#fDetectAll').onclick = () => detectFields(true);
$('#fRemove').onclick = removeFields;
$$('#fieldProps [data-fkind]').forEach(b => b.onclick = () => { fieldCfg.kind = b.dataset.fkind; $$('#fieldProps [data-fkind]').forEach(x => x.classList.toggle('on', x === b)); });
