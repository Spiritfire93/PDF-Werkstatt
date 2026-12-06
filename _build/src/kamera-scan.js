// ===== v3.16: Kamera-Scan („Foto zu PDF“) anbinden =====
/* Das Zusatzprogramm liegt als eigene Dateien in Foto-zu-PDF\ neben der App und wird in einem eigenen Fenster geöffnet
   (?werkstatt=1). Dort erscheint der Knopf „↩ In PDF-Werkstatt einfügen“; die fertige PDF kommt per postMessage zurück
   und wird nach der aktuellen Seite eingefügt (ohne offenes Dokument: als neues Dokument geöffnet). Seiten ohne
   Textebene können danach direkt mit OCR erkannt werden. Es werden nur Nachrichten aus dem selbst geöffneten Fenster angenommen. */
const CamScan = (() => {
  const URL_FZP = 'Foto-zu-PDF/Foto-zu-PDF.html?werkstatt=1';
  let win = null;
  function open(){
    if (win && !win.closed){ win.focus(); return; }
    win = window.open(URL_FZP, 'pw-foto-zu-pdf');
    if (!win){ alert('Das Fenster „Foto zu PDF“ konnte nicht geöffnet werden (Pop-up-Sperre?).'); return; }
    msg('„Foto zu PDF“ geöffnet: Fotos aufnehmen, Ecken prüfen, dann dort „↩ In PDF-Werkstatt einfügen“ klicken.');
  }
  async function receive(name, bytes){
    const file = new File([bytes], name || 'Kamera-Scan.pdf', {type: 'application/pdf'});
    const before = new Set(pages.map(p => p.id));
    if (!pages.length) await openFiles([file]); else await insertFiles([file], curId);
    const added = pages.filter(p => !before.has(p.id)); if (!added.length) return;
    curId = added[0].id; scrollToPage(added[0].id); window.focus();
    // Seiten ohne Textebene: OCR anbieten
    let noText = 0; for (const p of added){ try { const tc = await (await pp(p)).getTextContent(); if (tc.items.reduce((s, it) => s + (it.str || '').trim().length, 0) < 20) noText++; } catch(e){} }
    msg(`Kamera-Scan eingefügt: ${added.length} Seite${added.length > 1 ? 'n' : ''}.`);
    if (noText && confirm(`${noText} der eingefügten Seiten haben noch keinen Text. Jetzt Text erkennen (OCR)?`)){
      selPages = new Set(added.map(p => p.id)); buildThumbs();
      $('#oWhich').value = 'sel'; $('#oSkip').checked = true; $('#bOcr').click(); $('#oGo').click();
    }
  }
  addEventListener('message', ev => {
    if (!win || ev.source !== win) return;   // nur das selbst geöffnete Fenster
    const d = ev.data; if (!d || d.type !== 'fzp-pdf' || !d.bytes) return;
    receive(String(d.name || ''), d.bytes instanceof Uint8Array ? d.bytes : new Uint8Array(d.bytes)).catch(e => { console.error(e); alert('Kamera-Scan konnte nicht eingefügt werden: ' + (e.message || e)); });
  });
  return {open, receive};
})();
$('#bCam').onclick = () => CamScan.open();
