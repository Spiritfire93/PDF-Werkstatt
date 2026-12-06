// ===== Tests v3.12: Menüs, Schnellzugriff, Abteil Schrift & Farbe, Autosave, Standardgröße, Rechtschreibung =====
module.exports = [
  ['Menüs', `() => [...document.querySelectorAll('#toolrow .grp.dd > .gcap')].filter(c => c.closest('.grp').style.display !== 'none').map(c => c.textContent).join(' | ')`],
  ['Schnellzugriff', `() => [...document.querySelectorAll('#quickGrp button')].map(b => b.textContent.trim()).join(' | ')`],
  ['Freihand im Stift-Abteil', `() => !!document.querySelector('#inkProps #qHw') && !document.querySelector('#quickGrp #qHw')`],
  ['Schrift-Abteil bei Text', `async () => { await newDocument('A4', false, 1); setTool('text'); await new Promise(r => setTimeout(r, 50));
     const fp = document.getElementById('fontProps'); const a = fp.style.display, inside = !!fp.querySelector('#pSize');
     setTool('select'); await new Promise(r => setTimeout(r, 50)); return [a, inside, fp.style.display, !!fp.querySelector('#pSize')]; }`],
  ['Standardgröße', `async () => { state.size = 9.3; document.getElementById('pSize').value = 9.3; setTool('text');
     const id = pages[0].id, e = pageEls.get(id), r = e.svg.getBoundingClientRect();
     onPointerDown({button:0, pointerType:'mouse', clientX:r.left+200, clientY:r.top+200, target:e.svg, preventDefault(){}}, id);
     const a = pages[0].annots.at(-1); const sp = editing && editing.ta.spellcheck, lang = editing && editing.ta.lang; commitEdit(); return {size:a.size, spell:sp, lang}; }`],
  ['Autosave', `async () => {
     const d = await PDFLib.PDFDocument.create(); d.addPage([595, 842]); const bytes = await d.save();
     const f = new File([bytes], 'test-autosave.pdf', {type:'application/pdf', lastModified: Date.now() - 60000});
     dirty = false; await openFiles([f]);
     snap(); pages[0].annots.push({t:'rect', p:[[50,50],[150,150]], color:'#ff0000', w:2});
     await Autosave.saveNow(); const rec = await StorageAdapter.get('test-autosave.pdf|' + f.size);
     dirty = false; await openFiles([f]);   // Wiederherstellung wird bestätigt (Dialog automatisch OK)
     await new Promise(r => setTimeout(r, 300));
     const restored = pages[0].annots.length;
     dirty = false; await Autosave.clean(); const rec2 = await StorageAdapter.get('test-autosave.pdf|' + f.size);
     return {saved: !!rec, clean0: rec && rec.clean, restored, clean1: rec2.clean}; }`],
];
