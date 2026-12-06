// =====
// Pflichtprüfung nach dem Bauen: vergleicht zwei HTML-Stände zeilenweise (als Mengen, daher schnell
// auch bei 14-MB-Dateien) und meldet entfernte/neue Zeilen, fehlende Funktionen und I18N_DATA-Schlüssel.
// Aufruf: node _build\vergleich.js <alt.html> <neu.html>
// =====
'use strict';
const fs = require('fs');
const [A, B] = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8'));
const cut = s => s.length > 140 ? s.slice(0, 140) + '…' : s;

function count(text){ const m = new Map(); for (const l of text.split('\n')) m.set(l, (m.get(l) || 0) + 1); return m; }
const ca = count(A), cb = count(B);
const gone = [], added = [];
for (const [l, n] of ca) if ((cb.get(l) || 0) < n) gone.push(l);
for (const [l, n] of cb) if ((ca.get(l) || 0) < n) added.push(l);

const fns = t => new Set([...t.matchAll(/function\s+([\w$]+)\s*\(/g)].map(m => m[1]));
const fa = fns(A), fb = fns(B);
const lostFns = [...fa].filter(f => !fb.has(f));

const keys = t => { const m = /const I18N_DATA = (\{.*?\});\n/s.exec(t); try { return m ? Object.keys(JSON.parse(m[1])) : []; } catch { return null; } };
const ka = keys(A), kb = keys(B);
const lostKeys = ka && kb ? ka.filter(k => !kb.includes(k)) : ['(I18N_DATA nicht lesbar)'];

console.log(`Entfernte Zeilen: ${gone.length}`); gone.slice(0, 40).forEach(l => console.log('  - ' + cut(l)));
console.log(`Neue Zeilen: ${added.length}`); added.slice(0, 40).forEach(l => console.log('  + ' + cut(l)));
console.log(`Verlorene Funktionen: ${lostFns.length ? lostFns.join(', ') : 'keine'}`);
console.log(`Verlorene I18N_DATA-Einträge: ${lostKeys.length ? lostKeys.slice(0, 20).join(' | ') : 'keine'} (alt ${ka && ka.length}, neu ${kb && kb.length})`);
