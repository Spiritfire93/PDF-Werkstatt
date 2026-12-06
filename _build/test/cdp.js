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
    console.log(`[${name}]`, typeof out === 'string' ? out : JSON.stringify(out));
  }
  await sleep(500);
  console.log(errors.length ? 'JS-Fehler:\n  ' + errors.join('\n  ') : 'Keine JS-Fehler.');
  ws.close(); br.kill();
  setTimeout(() => { try { fs.rmSync(prof, {recursive: true, force: true}); } catch(e){} process.exit(0); }, 800);
})().catch(e => { console.error(e); process.exit(1); });
