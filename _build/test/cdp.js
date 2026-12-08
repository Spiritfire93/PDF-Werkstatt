// =====
// Kleiner lokaler Browser-Test ohne Zusatzpakete: startet Edge headless, öffnet PDF-Werkstatt.html (file://),
// sammelt JS-Fehler und führt die Prüfungen aus einer Testdatei aus (Ausdrücke werden im Seitenkontext ausgewertet).
// Aufruf: node _build\test\cdp.js [testdatei.js]
// Testdatei: module.exports = [ ['Name', 'async () => { …; return wert; }'], … ]
// =====
'use strict';
const {spawn} = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9333 + Math.floor(Math.random() * 500);
const APP = 'file:///' + path.join(__dirname, '..', '..', 'PDF-Werkstatt.html').replace(/\\/g, '/');
const tests = process.argv[2] ? require(path.resolve(process.argv[2])) : [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pwtest-'));
  const br = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', ...(process.env.PW_FILEACCESS ? ['--allow-file-access-from-files', '--disable-popup-blocking'] : []), '--window-size=1400,900', 'about:blank'], {stdio: 'ignore'});
  let list = null;
  for (let k = 0; k < 50 && !list; k++){ await sleep(200); try { list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch(e){} }
  const pg = list.find(t => t.type === 'page');
  const ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)){ wait.get(m.id)(m); wait.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown'){ const d = m.params.exceptionDetails; errors.push(`${(d.exception && d.exception.description) || d.text} @${d.lineNumber}:${d.columnNumber}`); }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error')) errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', {accept: true});
  };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', {url: APP});
  await sleep(4000);
  const evalJs = async src => { const r = await send('Runtime.evaluate', {expression: `(${src})()`, awaitPromise: true, returnByValue: true});
    if (r.result.exceptionDetails) return 'FEHLER: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    return r.result.result.value; };
  console.log('Version:', await evalJs('() => document.getElementById("ver").textContent'));
  for (const [name, src] of tests){
    let out; try { out = await evalJs(src); } catch(e){ out = 'FEHLER: ' + e.message; }
    // v3.21: Rückgabe {__clicks:[[x,y],…]} = echte Mausklicks (wie Hand) an diesen Bildschirmpunkten ausführen
    // v3.25: drittes Element = Zusatztasten (2 = Strg, 8 = Umschalt)
    if (out && out.__clicks){ for (const [x, y, modifiers = 0] of out.__clicks){
        await send('Input.dispatchMouseEvent', {type:'mouseMoved', x, y});
        await send('Input.dispatchMouseEvent', {type:'mousePressed', x, y, button:'left', buttons:1, clickCount:1, modifiers});
        await send('Input.dispatchMouseEvent', {type:'mouseReleased', x, y, button:'left', buttons:0, clickCount:1, modifiers}); await sleep(60); }
      delete out.__clicks; }
    // v3.25: Rückgabe {__drags:[[x0,y0,x1,y1,modifiers]]} = mit gedrückter linker Maustaste ziehen (in 8 Schritten)
    if (out && out.__drags){ for (const [x0, y0, x1, y1, modifiers = 0] of out.__drags){
        await send('Input.dispatchMouseEvent', {type:'mouseMoved', x:x0, y:y0});
        await send('Input.dispatchMouseEvent', {type:'mousePressed', x:x0, y:y0, button:'left', buttons:1, clickCount:1, modifiers});
        for (let s = 1; s <= 8; s++) await send('Input.dispatchMouseEvent', {type:'mouseMoved', x:x0 + (x1-x0)*s/8, y:y0 + (y1-y0)*s/8, button:'left', buttons:1, modifiers});
        await send('Input.dispatchMouseEvent', {type:'mouseReleased', x:x1, y:y1, button:'left', buttons:0, clickCount:1, modifiers}); await sleep(80); }
      delete out.__drags; }
    // v3.23: Rückgabe {__keys:['Delete',…]} = echte Tastendrücke (Delete, Backspace)
    if (out && out.__keys){ const VK = {Delete:46, Backspace:8, Enter:13};
      for (const k of out.__keys){
        if (!VK[k] && k.length === 1){ const vk = k === ' ' ? 32 : /[A-Za-z0-9]/.test(k) ? k.toUpperCase().charCodeAt(0) : ({'.':190, ',':188, '-':189})[k] || 0;   // ein Zeichen = echte Taste (keydown kommt an)
          await send('Input.dispatchKeyEvent', {type:'keyDown', key:k, text:k, unmodifiedText:k, windowsVirtualKeyCode:vk});
          await send('Input.dispatchKeyEvent', {type:'keyUp', key:k, windowsVirtualKeyCode:vk}); await sleep(30); continue; }
        if (!VK[k]){ await send('Input.insertText', {text:k}); await sleep(30); continue; }   // längerer Text = einfügen
        await send('Input.dispatchKeyEvent', k === 'Enter' ? {type:'keyDown', key:k, code:k, windowsVirtualKeyCode:13, text:'\r'} : {type:'rawKeyDown', key:k, code:k, windowsVirtualKeyCode:VK[k]});
        await send('Input.dispatchKeyEvent', {type:'keyUp', key:k, code:k, windowsVirtualKeyCode:VK[k]}); await sleep(60); }
      delete out.__keys; }
    console.log(`[${name}]`, typeof out === 'string' ? out : JSON.stringify(out));
  }
  await sleep(500);
  console.log(errors.length ? 'JS-Fehler:\n  ' + errors.join('\n  ') : 'Keine JS-Fehler.');
  ws.close(); br.kill();
  setTimeout(() => { try { fs.rmSync(prof, {recursive: true, force: true}); } catch(e){} process.exit(0); }, 800);
})().catch(e => { console.error(e); process.exit(1); });
