// ===== Tests v3.20: Abteil „Schrift & Farbe“ bei Zeichen-Werkzeugen, Umfärben von Zeichenobjekten =====
module.exports = [
  ['Abteil bei Zeichen-Werkzeugen', `async () => { await newDocument('A4', false, 1); const fp = document.getElementById('fontProps'), r = {};
     for (const t of ['ink', 'hl', 'rect', 'line', 'select', 'measure']){ setTool(t); await new Promise(z => setTimeout(z, 30)); r[t] = fp.style.display + (fp.querySelector('#pColor') ? '+Farbe' : ''); }
     return r; }`],
  ['Nur Farbe & Strich beim Zeichnen', `async () => { const fp = document.getElementById('fontProps'), r = {};
     for (const t of ['text', 'ink', 'line']){ setTool(t); await new Promise(z => setTimeout(z, 30));
       r[t] = fp.querySelector('.gcap').textContent + ' | Größe sichtbar: ' + (document.getElementById('pSize').offsetParent !== null) + ' | Farbe sichtbar: ' + (document.getElementById('pColor').offsetParent !== null) + ' | Zeile ' + document.getElementById('proprow').offsetHeight + 'px'; }
     return r; }`],
  ['Neue Linie in gewählter Farbe', `async () => { setTool('line'); document.querySelector('#pSwatches [data-c="#d92d20"]').click();
     const id = pages[0].id, e = pageEls.get(id), b = e.svg.getBoundingClientRect();
     onPointerDown({button:0, pointerId:1, pointerType:'mouse', clientX:b.left+100, clientY:b.top+100, target:e.svg, preventDefault(){}}, id);
     e.svg.onpointermove({pointerId:1, clientX:b.left+300, clientY:b.top+100});
     e.svg.onpointerup({pointerId:1});
     return pages[0].annots.at(-1).t + ' ' + pages[0].annots.at(-1).color; }`],
  ['Ausgewählte Linie umfärben', `async () => { setTool('select'); const fp = document.getElementById('fontProps'); const i = pages[0].annots.length - 1;
     selAnn = {pid: pages[0].id, i}; updateButtons(); await new Promise(z => setTimeout(z, 30)); const shown = fp.style.display;
     document.querySelector('#pSwatches [data-c="#1d4ed8"]').click(); const col = pages[0].annots[i].color;
     document.getElementById('pWidth').value = '5'; document.getElementById('pWidth').onchange({target: document.getElementById('pWidth')}); const w = pages[0].annots[i].w;
     selAnn = null; updateButtons(); await new Promise(z => setTimeout(z, 30));
     return {shown, col, w, after: fp.style.display}; }`],
];
