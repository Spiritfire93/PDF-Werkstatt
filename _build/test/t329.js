// ===== Tests v3.29: Standard-Schriftgröße für neuen Text = 10 pt =====
const tests = [
  ['Startwerte', `async () => 'APP ' + APP_VERSION + ' | DEFAULT ' + DEFAULT_TEXT_SIZE + ' | new ' + newTextSize + ' | state ' + state.size + ' | Feld ' + document.getElementById('pSize').value`],
  ['Textwerkzeug setzt 10', `async () => { await newDocument('A4', false, 1); setTool('text'); state.size = 18; document.getElementById('pSize').value = 18;
     const id = pages[0].id, r = pageEls.get(id).svg.getBoundingClientRect();
     pageEls.get(id).svg.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, clientX:r.left + 100, clientY:r.top + 100, button:0, buttons:1, pointerId:1, isPrimary:true}));
     await new Promise(z => setTimeout(z, 100)); if (editing) document.activeElement.blur(); return 'state ' + state.size + ' | Feld ' + document.getElementById('pSize').value; }`],
  ['Strg+A, Größe 10, neu auswählen, Pfeil hoch', `async () => { if (editing) commitEdit(); setTool('select'); await new Promise(z => setTimeout(z, 50)); const p = pages[0]; p.annots.length = 0;
     p.annots.push({t:'text', p:[[100,500]], text:'Hallo Welt', size:12, fam:'sans', color:'#000000'}); drawAnnots(p.id);
     startEdit(p.id, 0, false); const ta = editing.ta; ta.focus(); ta.setSelectionRange(0, ta.value.length);
     const s = document.getElementById('pSize'); s.value = '10'; s.oninput({target: s}); s.onchange({target: s});
     commitEdit(); selAnn = null; setTool('select'); selAnn = {pid:p.id, i:0}; syncPropsFrom(p.annots[0]);
     const shown = s.value, a = p.annots[0]; s.value = String(parseFloat(s.value) + 0.5); s.oninput({target: s});
     return 'gezeigt ' + shown + ' | nach Pfeil ' + a.size + ' | cz ' + JSON.stringify(a.cz); }`],
  ['Gemischt: Anzeige = erstes Zeichen', `async () => { const p = pages[0], a = p.annots[0]; a.size = 12; a.cz = [8,8,null,null,null,null,null,null,null,null];
     syncPropsFrom(a); return 'gezeigt ' + document.getElementById('pSize').value; }`],
  ['Rechner: 89 % = 0,89', `async () => { const r = s => { const p = CALC.value(s.v, s.d); return s.v + '→' + p.v + (p.unit ? ' ' + p.unit : ''); };
     return [{v:'89%', d:''}, {v:'89 %', d:''}, {v:'5 ‰', d:''}, {v:'3 %', d:'%'}, {v:'14 kW', d:'W'}, {v:'0,89', d:''}].map(r).join(' | '); }`],
];
module.exports = tests;
