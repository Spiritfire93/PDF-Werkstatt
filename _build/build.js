// =====
// Baut PDF-Werkstatt.html aus vorlage.html und den eingebundenen Teilen
// (Zeilen der Form <!--#include pfad-->, Pfade relativ zu _build\).
// Danach Zeitstempel-Sicherung in _archiv\PDF-Werkstatt_vX.Y_YYYY-MM-DD_HHMM.html.
// Aufruf: node _build\build.js            -> schreibt ..\PDF-Werkstatt.html
//         node _build\build.js <Ziel>     -> schreibt nur <Ziel> (ohne Sicherung, z. B. zum Vergleichen)
// =====
'use strict';
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..');
const INC = /^<!--#include (.+?)-->$/;

function expand(file, depth = 0){
  if (depth > 5) throw new Error('Include zu tief verschachtelt: ' + file);
  const lines = fs.readFileSync(path.join(DIR, file), 'utf8').replace(/^﻿/, '').split('\n');   // BOM entfernen
  const out = [];
  lines.forEach((ln, k) => {
    const m = INC.exec(ln.trim());
    if (!m){ out.push(ln); return; }
    const inner = expand(m[1], depth + 1);
    if (inner[inner.length - 1] === '') inner.pop();   // Datei endet mit Zeilenumbruch
    out.push(...inner);
  });
  return out;
}

const html = expand('vorlage.html').join('\n');
const ver = (/const APP_VERSION = '([\d.]+)'/.exec(html) || [])[1];
if (!ver) throw new Error('APP_VERSION nicht gefunden');

const target = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'PDF-Werkstatt.html');
fs.writeFileSync(target, html);
console.log(`v${ver} gebaut: ${target} (${(html.length / 1e6).toFixed(2)} MB)`);

if (!process.argv[2]){
  const d = new Date(), z = n => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`;
  const arch = path.join(ROOT, '_archiv');
  fs.mkdirSync(arch, {recursive: true});
  const bak = path.join(arch, `PDF-Werkstatt_v${ver}_${stamp}.html`);
  fs.copyFileSync(target, bak);
  console.log('Sicherung:', bak);
}
