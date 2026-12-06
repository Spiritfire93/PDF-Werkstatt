// ===== Freihand-Formel (Handschrifterkennung) =====
"use strict";
/* ---------- v3.5: Freihand-Formel – Formel mit Stift oder Maus schreiben, offline erkennen ----------
   Schreibfeld als schwebendes Fenster (Knopf „✍ Freihand-Formel“ im Schnellzugriff).
   Erkennung: $P-Punktwolken-Verfahren (Vatavu/Anthony/Wobbrock 2012). Die Muster je Zeichen werden beim ersten Öffnen
   aus den Windows-Schriften erzeugt (Zeichen zeichnen → auf Strichbreite 1 ausdünnen → Punktwolke), nichts wird geladen.
   Korrigierte Zeichen werden als eigene Muster gemerkt (localStorage „pw-hw-muster“) – so lernt die Erkennung die
   eigene Handschrift. Aufbau: Bruchstriche, Wurzelzeichen, Hoch-/Tiefstellung werden aus der Lage der Striche erkannt.
   Vorschläge: Anfang der Schrift wird mit Formel-Vorlagen und eigenen Formeln verglichen (auch die Alternativen je
   Zeichen zählen), Klick übernimmt die Formel wie aus dem Formel-Fenster.
   v3.7: robuster für unsaubere Handschrift – Seitenverhältnis teilweise ausgeglichen, Schreibschrift-Grundformen und
   Muster aus Sandros Schrift (Δ U √3 φ κ cos …), Wörter cos/sin/tan als Ganzes, „=“ aus zwei flachen Strichen,
   Bruch nimmt nur, was über/unter dem Strich steht; Vorschläge vergleichen unscharf (Abstand zu jedem Zeichen)
   und nach Aufbau (Bruch, Faktoren in Zähler/Nenner). */
const HW = (() => {
  const N = 32;
  const SYMS = [...'0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZαβδεηθκλμπρσφωΔΦΩ+-=/()√%<>≤≥'];
  const FONTS = ['Ink Free', 'Segoe Print', 'Comic Sans MS', 'Segoe UI', 'Times New Roman', 'Cambria Math'];
  const SAME = ['cC', 'oO0', 'sS', 'uU', 'vV', 'wW', 'xX', 'zZ', 'kK', 'pP', 'yY', 'lI1', 'θΘ', 'φΦ'];   // gleiche Form, Unterschied nur Größe
  const UPPERISH = new Set([...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZΔΦΩbdfhklθλ()√']);
  const SUPC = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','n':'ⁿ'};
  const SUBC = {'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','a':'ₐ','e':'ₑ','o':'ₒ','x':'ₓ','h':'ₕ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','p':'ₚ','s':'ₛ','t':'ₜ','i':'ᵢ','r':'ᵣ','u':'ᵤ','v':'ᵥ'};
  const UNSUP = Object.fromEntries(Object.entries(SUPC).map(([k, v]) => [v, k])), UNSUB = Object.fromEntries(Object.entries(SUBC).map(([k, v]) => [v, k]));
  const USER_KEY = 'pw-hw-muster';
  // v3.7: Schreibvarianten (werden als das Hauptzeichen erkannt) und ganze Wörter (nur für breite, zusammenhängende Schrift)
  const VARS = {'ϕ': 'φ', 'ϰ': 'κ', 'ϑ': 'θ'};
  const WORDS = ['cos', 'sin', 'tan'];
  const isWord = ch => [...ch].length > 1;
  const HAND_SRC = `
Δ|10 95 50 5 90 95 10 95
Δ|50 5 10 95 92 95 50 5
U|20 0 20 70 35 95 65 95 80 70 80 0
U|15 0 18 75 40 98 62 96 80 70 85 0
√|0 55 12 48 30 100 52 0 100 0
√|0 60 25 100 45 0 100 0
φ|10 25 18 50 30 62 48 64 66 55 76 38 70 22 58 20 52 35 50 60 48 100
φ|15 20 10 40 20 58 45 62 70 52 80 32 68 18 55 22|50 0 50 100
κ|20 0 20 100|70 25 22 62 75 100
κ|15 30 40 25 55 50 60 80 80 95|85 25 55 55 30 85
A|0 100 50 0 100 100|22 60 78 60
Δ*|28 0 26 8 35 11 43 16 51 22 58 29 65 35 73 42 78 49 84 57 89 63 95 70 100 79 100 84 90 82 81 80 71 79 61 79 51 79 40 79 30 79 19 79 9 80 0 78 1 69 4 60 8 51 10 42 14 33 19 24 21 15 24 1
U*|33 0 38 5 41 12 43 19 45 26 47 33 49 40 51 45 51 53 53 60 51 67 51 75 49 80 46 87 43 94 38 98 31 100 23 100 17 96 13 90 10 83 6 78 4 72 2 65 1 57 0 50 0 42 0 35 0 27 0 19 0 11 0 4
√3*|8 100 8 90 11 84 11 74 11 64 8 57 6 49 4 40 8 34 9 27 15 19 22 14 28 10 36 6 42 2 51 0 59 3 66 10 70 17 74 25 74 34 75 43 2 57 0 65 0 74 2 83 50 56 54 64 55 73 59 78 62 87 51 77
I*|0 0 0 3 0 7 0 10 0 13 0 17 0 20 0 24 0 27 0 30 0 34 0 37 0 40 0 44 0 47 0 50 0 54 0 57 0 60 0 64 0 67 0 71 0 74 2 75 2 78 2 82 2 85 2 88 5 91 5 94 5 98 2 100
L*|11 0 11 5 11 10 11 15 11 20 11 25 11 31 10 35 8 40 8 45 7 49 5 54 5 59 5 64 3 68 3 73 3 78 0 81 0 86 0 91 0 96 3 98 7 100 11 98 16 98 21 98 24 96 28 96 32 94 36 93 41 92 45 90
cos*|0 14 4 10 9 7 14 5 20 2 26 1 32 0 37 2 33 7 28 11 28 17 32 21 39 21 45 20 51 19 57 18 58 23 61 29 67 30 73 28 77 24 80 18 83 13 89 12 95 13 99 17 100 23 97 27 91 27 68 15 63 17 38 1
φ*|7 90 13 97 21 100 30 99 38 97 42 92 47 85 47 75 45 67 39 60 34 53 30 45 26 38 23 30 22 23 23 14 27 6 31 1 38 0 42 6 43 13 42 22 38 30 34 37 25 47 17 50 8 48 2 42 0 33 0 24 0 15 0 5
κ*|0 4 7 2 16 1 25 0 35 0 42 5 44 13 46 22 48 31 50 37 59 35 67 31 71 23 73 15 75 6 82 4 91 6 100 6 48 40 46 49 41 56 39 65 34 71 26 72 20 68 17 60 15 51 16 44 20 36 29 33 37 37 46 37
R*|0 100 0 90 0 80 0 70 0 59 0 49 0 39 2 31 4 23 8 14 12 6 18 0 28 1 35 8 40 16 44 25 47 34 47 42 44 52 40 60 34 68 27 75 20 81 22 89 31 91 41 91 52 91 61 89 71 89 79 84 87 79 89 71
R*|2 100 2 91 2 82 0 74 0 65 0 57 2 48 0 40 0 32 4 25 7 18 12 11 16 4 22 0 30 0 37 6 39 14 39 22 37 31 34 38 30 45 25 52 20 59 16 66 16 75 20 82 26 87 33 90 41 94 49 96 56 92 58 84
R*|0 100 0 90 0 81 0 71 0 62 0 52 2 44 2 34 2 25 2 15 8 11 16 6 23 0 32 0 41 2 45 8 48 17 46 26 43 34 39 39 35 46 30 51 26 56 22 63 22 72 26 80 33 85 39 89 48 91 58 91 66 89 74 85
I*|2 0 2 4 2 8 2 12 2 17 2 21 2 25 2 29 2 33 0 35 0 39 0 43 0 48 0 52 0 56 0 60 0 64 0 68 0 72 0 77 0 81 0 85 0 89 2 91 2 95 5 98 8 100 11 99 14 97 17 94 18 91 20 87
I*|8 0 6 2 4 5 4 8 4 12 4 15 4 19 4 22 4 25 4 29 4 32 4 36 3 39 1 41 0 44 0 47 0 51 0 54 0 58 0 61 0 64 0 68 0 71 0 75 0 78 0 81 1 84 3 87 4 90 4 93 4 97 4 100
A*|45 0 45 8 41 12 37 17 35 24 31 30 28 37 25 44 21 50 19 57 13 61 11 68 7 73 2 78 0 86 48 57 54 61 62 61 68 57 66 50 65 42 63 35 62 28 57 22 54 15 48 12 76 63 81 66 85 72 89 78 94 84 100 89
`;
  let tpl = null;   // [{ch, pts, user, hand}]

  /* --- $P-Grundlagen --- */
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function normalize(pts){
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts){ x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const w = x1 - x0, h = y1 - y0, s = Math.max(w, h) || 1; let cx = 0, cy = 0;
    // v3.7: Seitenverhältnis zur Hälfte ausgleichen – schmale oder breite Handschrift passt so besser zu den Mustern
    // (Striche wie - | / bleiben unverändert, sonst würden sie zu Flächen)
    const sx = w > 0.25 * s && h > 0.25 * s ? Math.sqrt(w * s) : s, sy = w > 0.25 * s && h > 0.25 * s ? Math.sqrt(h * s) : s;
    const out = pts.map(p => ({x: (p.x - x0) / sx, y: (p.y - y0) / sy})); out.forEach(p => { cx += p.x; cy += p.y; });
    cx /= out.length; cy /= out.length; return out.map(p => ({x: p.x - cx, y: p.y - cy}));
  }
  // Striche einer Gruppe gleichmäßig auf N Punkte verteilen ($P-Resample über alle Striche)
  function resample(strokes){
    const pts = []; strokes.forEach((s, k) => s.forEach(p => pts.push({x: p.x, y: p.y, id: k + '.' + (p.seg || 0)})));   // seg: Teilstücke (nur Tests aus Bildern)
    let L = 0; for (let i = 1; i < pts.length; i++) if (pts[i].id === pts[i-1].id) L += dist(pts[i], pts[i-1]);
    if (L < 1e-6) return Array.from({length: N}, () => ({x: pts[0].x, y: pts[0].y}));
    const I = L / (N - 1), out = [{x: pts[0].x, y: pts[0].y}]; let D = 0;
    for (let i = 1; i < pts.length; i++){
      if (pts[i].id !== pts[i-1].id) continue;
      const d = dist(pts[i-1], pts[i]);
      if (D + d >= I && d > 0){ const t = (I - D) / d, q = {x: pts[i-1].x + t * (pts[i].x - pts[i-1].x), y: pts[i-1].y + t * (pts[i].y - pts[i-1].y), id: pts[i].id};
        out.push({x: q.x, y: q.y}); pts.splice(i, 0, q); D = 0; }
      else D += d;
    }
    while (out.length < N) out.push({x: pts[pts.length-1].x, y: pts[pts.length-1].y});
    return out.slice(0, N);
  }
  function cloudDist(a, b, start){
    const used = new Array(N).fill(false); let sum = 0, i = start;
    do { let min = Infinity, idx = -1;
      for (let j = 0; j < N; j++) if (!used[j]){ const d = (a[i].x - b[j].x) ** 2 + (a[i].y - b[j].y) ** 2; if (d < min){ min = d; idx = j; } }
      used[idx] = true; const w = 1 - ((i - start + N) % N) / N; sum += w * Math.sqrt(min); i = (i + 1) % N;
    } while (i !== start);
    return sum;
  }
  function match(a, b){ const step = Math.floor(Math.sqrt(N)); let m = Infinity;
    for (let i = 0; i < N; i += step) m = Math.min(m, cloudDist(a, b, i), cloudDist(b, a, i)); return m; }

  /* --- Muster aus Schriften erzeugen --- */
  function fontOK(f){ const c = document.createElement('canvas').getContext('2d'), s = 'mmmWWWiil0Ωφ';
    c.font = '40px monospace'; const a = c.measureText(s).width; c.font = `40px "${f}", monospace`; return c.measureText(s).width !== a; }
  function thin(img, w, h){
    let changed = true; const del = [];
    while (changed){ changed = false;
      for (let pass = 0; pass < 2; pass++){ del.length = 0;
        for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++){ const i = y*w + x; if (!img[i]) continue;
          const p2 = img[i-w], p3 = img[i-w+1], p4 = img[i+1], p5 = img[i+w+1], p6 = img[i+w], p7 = img[i+w-1], p8 = img[i-1], p9 = img[i-w-1];
          const B = p2+p3+p4+p5+p6+p7+p8+p9; if (B < 2 || B > 6) continue;
          const A = (!p2&&p3)+(!p3&&p4)+(!p4&&p5)+(!p5&&p6)+(!p6&&p7)+(!p7&&p8)+(!p8&&p9)+(!p9&&p2); if (A !== 1) continue;
          if (pass === 0 ? (p2*p4*p6 || p4*p6*p8) : (p2*p4*p8 || p2*p6*p8)) continue;
          del.push(i); }
        if (del.length){ changed = true; for (const i of del) img[i] = 0; } } }
    return img;
  }
  function inkOf(cv, ctx){   // Pixel → 0/1, ausgedünnt
    const w = cv.width, h = cv.height, d = ctx.getImageData(0, 0, w, h).data, img = new Uint8Array(w*h);
    for (let i = 0; i < w*h; i++) img[i] = d[i*4+3] > 110 ? 1 : 0;
    return thin(img, w, h);
  }
  function sampleCloud(px){   // gleichmäßig verteilte Punkte (Fernste-Punkte-Auswahl)
    if (!px.length) return null; const out = [px[0]], dmin = px.map(p => dist(p, px[0]));
    while (out.length < N){ let k = 0; for (let i = 1; i < px.length; i++) if (dmin[i] > dmin[k]) k = i;
      out.push(px[k]); for (let i = 0; i < px.length; i++) dmin[i] = Math.min(dmin[i], dist(px[i], px[k])); }
    return out;
  }
  function build(){
    const cv = document.createElement('canvas'); cv.width = cv.height = 96; const ctx = cv.getContext('2d', {willReadFrequently: true});
    const list = [], fonts = FONTS.filter(fontOK); if (!fonts.length) fonts.push('sans-serif');
    for (const f of fonts) for (const ch of [...SYMS, ...Object.keys(VARS), ...WORDS]){
      ctx.clearRect(0, 0, 96, 96); ctx.font = `${isWord(ch) ? 30 : 60}px "${f}"`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = '#000';
      ctx.fillText(ch, 48, 50);
      const img = inkOf(cv, ctx), px = [];
      for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) if (img[y*96 + x]) px.push({x, y});
      if (px.length < 4) continue;
      const c = sampleCloud(px); if (c) list.push({ch: VARS[ch] || ch, pts: normalize(c), font: f});
    }
    // v3.7: handgeschriebene Grundformen (Schreibschrift-Varianten, die in keiner Schrift so vorkommen)
    for (const [ch, ss] of HAND) list.push(ch.length > 1 && ch.endsWith('*')
      ? {ch: ch.slice(0, -1), pts: normalize(ss[0]), hand: true}   // fertige Punktwolke
      : {ch, pts: normalize(resample(ss)), hand: true});
    for (const u of loadUser()) list.push({ch: u.ch, pts: normalize(u.pts), user: true});
    return list;
  }
  /* Handschrift-Grundformen: je Zeichen Striche als Punktfolgen (x y x y …, Kasten 0–100, y nach unten).
     „ch*“ = fertige Punktwolke aus Sandros Schrift (aus seinen Bildschirmfotos vom 2026-12-04 zurückgewonnen). */
  const HAND = (() => {
    const src = HAND_SRC, out = [];
    for (const line of src.trim().split('\n')){
      const [ch, ...st] = line.trim().split('|');
      out.push([ch, st.map(s => { const n = s.trim().split(/\s+/).map(Number), p = []; for (let i = 0; i + 1 < n.length; i += 2) p.push({x: n[i], y: n[i+1]}); return p; })]);
    }
    return out;
  })();
  const loadUser = () => { try { const v = JSON.parse(localStorage.getItem(USER_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch(e){ return []; } };
  function learn(ch, cloud){
    const l = loadUser(); l.push({ch, pts: cloud.map(p => ({x: +p.x.toFixed(4), y: +p.y.toFixed(4)}))});
    const per = l.filter(u => u.ch === ch); if (per.length > 15) l.splice(l.indexOf(per[0]), 1);
    while (l.length > 800) l.shift();
    try { localStorage.setItem(USER_KEY, JSON.stringify(l)); } catch(e){}
    if (tpl) tpl.push({ch, pts: normalize(l[l.length-1].pts), user: true});
    ccache.clear();   // neues Muster: Zeichen neu bewerten
  }

  /* --- ein Zeichen erkennen --- */
  function classify(strokes){
    const raw = resample(strokes), cloud = normalize(raw), best = new Map(), b = boxOf(strokes);
    const wide = b.w > 1.5 * b.h && b.h > 0.15 * b.w;   // Wörter (cos, sin, tan) nur bei breiter, nicht flacher Schrift
    for (const t of tpl){ if (WORDS.includes(t.ch) && !wide) continue;
      let d = match(cloud, t.pts); if (t.user) d *= 0.85; else if (t.hand) d *= 0.92;   // eigene Handschrift zählt mehr
      if (!best.has(t.ch) || d < best.get(t.ch)) best.set(t.ch, d); }
    const all = [...best.entries()].sort((a, b) => a[1] - b[1]).map(([ch, d]) => ({ch, d}));
    return {cloud: raw, alts: all.slice(0, 12), dm: best, d0: all[0].d};   // cloud = Rohpunkte (zum Lernen, wird beim Laden normiert)
  }

  /* --- Striche in eine Formel zerlegen --- */
  const boxOf = ss => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of ss) for (const p of s){ x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    return {x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2}; };
  const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  // Wurzelzeichen: Haken links unten, dann langer waagerechter Strich oben nach rechts
  // v3.9: auch kleine Wurzeln (nur über einer Ziffer), Stamm von unten hochgezogen, Überstrich mit Haken am Ende
  function rootInfo(s, H){
    const b = boxOf([s]); if (b.w < 0.6 * H || b.h < 0.5 * H) return null;
    let iTop = -1;   // erster Punkt, der oben ankommt, nachdem der Strich unten war
    let wasLow = false;
    for (let i = 0; i < s.length; i++){ if (s[i].y > b.y0 + 0.55 * b.h) wasLow = true; if (wasLow && s[i].y < b.y0 + 0.25 * b.h){ iTop = i; break; } }
    if (iTop < 0) return null;
    const xt = s[iTop].x, rest = s.slice(iTop); if (rest.length < 2) return null;
    // Überstrich bleibt oben. Geht der Strich danach wieder nach unten, ist das ein Haken am Ende (kurz) –
    // oder, ohne abzusetzen weitergeschrieben, schon der Inhalt (z. B. die 3 von √3)
    // Überstrich = bis zum Punkt ganz rechts, solange der Strich oben bleibt
    const lim = b.y0 + 0.35 * b.h; let iLeave = rest.findIndex(p => p.y > lim); if (iLeave < 0) iLeave = rest.length;
    const band = b.y0 + Math.max(0.08 * b.h, 0.1 * H);   // nur Punkte im oberen Band zählen (ein Haken am Ende reicht oft noch weiter nach rechts)
    let iR = 0; for (let i = 0; i < iLeave; i++) if (rest[i].y <= band && rest[i].x > rest[iR].x) iR = i;
    const bar = rest.slice(0, iR + 1);
    if (bar.length < 2) return null;
    // der Überstrich ist flach: bis auf sein Ende (Haken) dicht an der Oberkante – ein R/P-Bogen ist bauchiger
    let bl = 0; for (let i = 1; i < bar.length; i++) bl += dist(bar[i], bar[i-1]);
    const i0 = bar.findIndex(p => p.y <= b.y0 + 0.1 * b.h + 1);   // erst ab der Oberkante prüfen (der Aufstrich davor zählt nicht)
    for (let i = i0 + 1, l = 0; i0 >= 0 && i < bar.length; i++){ l += dist(bar[i], bar[i-1]); if (l <= 0.8 * bl && bar[i].y > b.y0 + Math.max(0.15 * b.h, 0.12 * H)) return null; }
    // am rechten Ende kommt der Überstrich waagerecht an (bei R, P, B, D endet dort ein Bogen, der senkrecht läuft)
    let jb = bar.length - 1, back = 0; while (jb > 0 && back < 0.5 * H){ back += dist(bar[jb], bar[jb-1]); jb--; }
    const ex = bar[bar.length-1].x - bar[jb].x, ey = Math.abs(bar[bar.length-1].y - bar[jb].y); if (ex <= 0 || ey > 0.6 * ex) return null;
    const xe = Math.max(...bar.map(p => p.x));
    if (xe - xt < 0.4 * b.w || xe - xt < 0.5 * H || xe - xt < 0.55 * b.h || xt - b.x0 > 0.6 * b.w) return null;   // Überstrich lang (der Bogen von P/R ist kürzer)
    let tail = iR >= rest.length - 1 ? null : rest.slice(iR), tl = 0;
    if (tail){ for (let i = 1; i < tail.length; i++) tl += dist(tail[i], tail[i-1]);
      if (tl < 0.6 * H || (tl < 1.2 * H && Math.min(...tail.map(p => p.x)) > xe - 0.3 * (xe - xt))) tail = null;   // nur Haken am Ende
      else if (xe - xt < 0.58 * b.h) return null;   // ohne Absetzen weitergeschrieben: nur bei deutlich langem Überstrich
      // Inhalt steht unter dem Strich: rechts vom Haken und nicht weit über das Ende hinaus (sonst z. B. R mit Bein)
      else if (Math.min(...tail.map(p => p.x)) < xt + 0.12 * (xe - xt) || Math.max(...tail.map(p => p.x)) > xe + 0.25 * H) return null; }
    if (tail){
      // die gerade Verbindungslinie vom Strichende zurück zum Anfang des Inhalts gehört nicht zum Zeichen
      // (sie läuft nach links unten; der Inhalt beginnt dort, wo der Strich wieder nach rechts dreht)
      const a0 = tail[0], far = tail.findIndex(p => dist(p, a0) > 0.3 * H);
      if (far > 0 && tail[far].x < a0.x - 0.15 * H){ let k = far;
        while (k < tail.length - 1 && tail[k+1].x <= tail[k].x + 0.3) k++;
        if (k < tail.length - 3 && dist(tail[k], a0) > 0.4 * H) tail = tail.slice(k); }
      tail.id = (s.id || 0) + 0.5; }
    return {x0: xt, x1: xe, y: b.y0, y1: b.y1, tail, long: xe - xt >= 0.6 * b.h};
  }
  // zweiteilige Wurzel: Haken (✓) und danach ein flacher Strich, der oben an dessen rechtem Ende ansetzt
  function rootPair(a, c, H){
    const A = boxOf([a]), C = boxOf([c]);
    if (!(C.h < 0.3 * C.w && C.w > 0.6 * H && A.h > 0.5 * H && A.w > 0.3 * A.h)) return null;
    const low = a.reduce((m, p) => p.y > m.y ? p : m, a[0]); if (low.x < A.x0 + 0.15 * A.w || low.x > A.x1 - 0.15 * A.w) return null;   // Spitze unten in der Mitte
    const top = a.filter(p => p.x > low.x).reduce((m, p) => p.y < m.y ? p : m, {x: 0, y: Infinity});   // oberes rechtes Ende des Hakens
    const start = c[0].x < c[c.length-1].x ? c[0] : c[c.length-1];
    if (!isFinite(top.y) || dist(top, start) > 0.6 * H || C.x0 < A.cx || Math.abs(C.cy - A.y0) > 0.4 * H) return null;
    return {x0: top.x, x1: C.x1, y: Math.min(A.y0, C.y0), y1: A.y1};
  }
  // v3.8: mehrere Formeln im Feld – Striche nach Nähe zu Blöcken bündeln, jede Formel wird für sich erkannt.
  // Zwei Striche gehören zusammen, wenn der Abstand waagerecht < 2,5 Zeichenhöhen und senkrecht < 0,6 ist
  // (ein Bruchstrich reicht weiter nach oben/unten zu Zähler und Nenner).
  function splitBlocks(ss){
    ss = ss.filter(s => s.length); if (ss.length < 2) return ss.length ? [ss] : [];
    const bx = ss.map(s => boxOf([s])), sz = bx.map(b => Math.max(b.h, b.w * 0.5)), big = Math.max(...sz);
    const H = Math.max(8, median(sz.filter(v => v > 0.25 * big)));   // Punkte und Striche zählen für die Zeichenhöhe nicht
    const E = bx.map(b => { const gx = 1.25 * H, gy = b.h < 0.25 * b.w && b.w > 0.8 * H ? 1.2 * H : 0.3 * H; return {x0: b.x0 - gx, x1: b.x1 + gx, y0: b.y0 - gy, y1: b.y1 + gy}; });
    const par = ss.map((s, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
    for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++){
      const a = E[i], b = E[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) par[find(i)] = find(j); }
    const m = new Map(); ss.forEach((s, i) => { const r = find(i); if (!m.has(r)) m.set(r, []); m.get(r).push(s); });
    const out = [...m.values()].map(l => ({ss: l, b: boxOf(l)}));
    // Lesereihenfolge: was auf gleicher Höhe steht von links nach rechts, sonst von oben nach unten
    out.sort((p, q) => { const ov = Math.min(p.b.y1, q.b.y1) - Math.max(p.b.y0, q.b.y0); return ov > 0.3 * Math.min(p.b.h, q.b.h) ? p.b.x0 - q.b.x0 : p.b.y0 - q.b.y0; });
    return out.map(o => o.ss);
  }
  function parse(strokes){
    strokes = strokes.filter(s => s.length);
    if (!strokes.length) return [];
    const boxes = strokes.map(s => boxOf([s]));
    const H = Math.max(8, median(boxes.map(b => Math.max(b.h, b.w * 0.5)).filter(v => v > 3)));
    const used = new Set(), items = [], fracs = [];   // fracs: erkannte Brüche {ids, box, it} (v3.13: für Wurzel über Bruch)
    // 1) Bruchstriche (längste zuerst): waagerecht, mit Strichen darüber und darunter
    const bars = strokes.map((s, i) => i).filter(i => boxes[i].h < 0.25 * boxes[i].w && boxes[i].w > 0.8 * H).sort((a, b) => boxes[b].w - boxes[a].w);
    for (const i of bars){
      if (used.has(i)) continue; const B = boxes[i], pad = Math.min(0.15 * B.w, 0.4 * H);
      // v3.7: nur was wirklich über/unter dem Strich steht (ein „=“ links davor gehört nicht in den Zähler)
      const inX = j => j !== i && !used.has(j) && boxes[j].cx > B.x0 - pad && boxes[j].cx < B.x1 + pad && boxes[j].x1 > B.x0 && boxes[j].x0 < B.x1;
      const above = strokes.map((s, j) => j).filter(j => inX(j) && boxes[j].cy < B.cy && B.cy - boxes[j].y1 < 2.2 * H && boxes[j].w < B.w * 1.15);
      const below = strokes.map((s, j) => j).filter(j => inX(j) && boxes[j].cy > B.cy && boxes[j].y0 - B.cy < 2.2 * H && boxes[j].w < B.w * 1.15);
      // „=“ ist kein Bruch: dann liegt nur ein zweiter, ähnlich langer Strich direkt darüber oder darunter
      const onlyBar = l => l.length === 1 && boxes[l[0]].h < 0.25 * boxes[l[0]].w && boxes[l[0]].w > 0.6 * B.w;
      if (!above.length || !below.length || onlyBar(above) || onlyBar(below)) continue;
      // erst zusammenhängende Gruppen über/unter dem Strich ergänzen (z. B. i-Punkt)
      const ids = [i, ...above, ...below]; ids.forEach(j => used.add(j));
      const fit = {kind: 'frac', num: parse(above.map(j => strokes[j])), den: parse(below.map(j => strokes[j])), box: boxOf([strokes[i]])};
      items.push(fit); fracs.push({ids, box: boxOf(ids.map(j => strokes[j])), it: fit});
    }
    // 2) Wurzeln
    // v3.9: Inhalt = was unter dem Überstrich steht (nicht tiefer als die Wurzel selbst). Ohne Inhalt keine Wurzel-Struktur –
    // dann entscheidet die Zeichenerkennung (√ allein, oder z. B. ein r, das ähnlich aussieht).
    const bodyOf = (r, own) => strokes.map((t, j) => j).filter(j => !own.includes(j) && !used.has(j) && boxes[j].cx > r.x0 && boxes[j].cx < r.x1 + 0.2 * H
      && boxes[j].cy > r.y && boxes[j].y0 > r.y - 0.1 * H && boxes[j].cy < r.y1 + 0.3 * H)
      // v3.13: Wurzel über einem Bruch – ein schon erkannter Bruch unter dem Überstrich gehört ganz in die Wurzel (Bounding-Box-Überlappung)
      .concat(fracs.filter(f => !f.taken && f.box.cx > r.x0 && f.box.cx < r.x1 + 0.2 * H && f.box.y0 > r.y - 0.2 * H && f.box.cy < r.y1 + 0.3 * H
        && f.box.x1 < r.x1 + 0.5 * H && !f.ids.some(j => own.includes(j))).flatMap(f => f.ids));
    // v3.9: das Wurzelzeichen ist im Ergebnis anklickbar – wählt man dort ein anderes Zeichen, wird es keine Wurzel mehr
    const keyOf = js => js.map(j => strokes[j].id).sort((x, y) => x - y).join(',');
    const addRoot = (own, body, tail) => { own.forEach(j => used.add(j)); body.forEach(j => used.add(j));
      for (const f of fracs) if (!f.taken && f.ids.every(j => body.includes(j))){ f.taken = true; items.splice(items.indexOf(f.it), 1); }   // v3.13
      const bs = body.map(j => strokes[j]); if (tail) bs.unshift(tail);
      const key = keyOf(own), it = {kind: 'root', body: parse(bs), box: boxOf([...own, ...body].map(j => strokes[j]))};
      const ss = own.map(j => strokes[j]); let cr = ccache.get('r' + key); if (!cr){ cr = classify(ss); if (ss.every(s => s.id)) ccache.set('r' + key, cr); }
      it.mark = {kind: 'mark', ch: '√', key, cloud: cr.cloud, alts: [{ch: '√'}, ...cr.alts.filter(a => !a.ch.startsWith('√'))], box: it.box};
      items.push(it); };
    const noRoot = js => forced.has(keyOf(js)) && forced.get(keyOf(js)) !== '√';
    strokes.forEach((s, i) => { if (used.has(i) || noRoot([i])) return; const r = rootInfo(s, H); if (!r) return;
      const body = bodyOf(r, [i]); if (body.length || r.tail || r.long) addRoot([i], body, r.tail); });   // langer Überstrich: auch leere Wurzel (Inhalt folgt noch)
    strokes.forEach((c, k) => { if (used.has(k)) return;
      for (let i = 0; i < strokes.length; i++){ if (i === k || used.has(i) || noRoot([i, k])) continue; const r = rootPair(strokes[i], c, H); if (!r) continue;
        const body = bodyOf(r, [i, k]); if (body.length){ addRoot([i, k], body); break; } } });
    // 3) übrige Striche nach senkrechter Überdeckung zu Zeichen bündeln
    const rest = strokes.map((s, i) => i).filter(i => !used.has(i)).sort((a, b) => boxes[a].x0 - boxes[b].x0);
    const groups = [], paired = new Set();
    // v3.8: „=“ auch mit kurzem, versetztem oder nur angedeutetem zweitem Strich (Strichlein/Punkt knapp darunter)
    const flatS = x => x.h < 0.75 * x.w && x.w > 0.25 * H && x.h < 0.45 * H;   // auch schräg angesetzt
    for (const i of rest){ if (paired.has(i) || !flatS(boxes[i])) continue; const a = boxes[i];
      const j = rest.find(j => j !== i && !paired.has(j) && (flatS(boxes[j]) || Math.max(boxes[j].w, boxes[j].h) < 0.45 * H) && boxes[j].h < 0.5 * H
        && boxes[j].y0 >= a.y1 - 0.1 * H && boxes[j].y0 - a.y1 < 0.8 * H && boxes[j].cx > a.x0 - 0.2 * H && boxes[j].cx < a.x1 + 0.5 * H && boxes[j].w < 1.6 * a.w + 0.2 * H);
      if (j !== undefined){ paired.add(i); paired.add(j); groups.push({ids: [i, j], box: boxOf([strokes[i], strokes[j]]), eq: true}); } }
    for (const i of rest){
      if (paired.has(i)) continue;
      const b = boxes[i];
      // v3.9: einzeln korrigierter Strich (z. B. „√“ → „r“) bleibt ein eigenes Zeichen
      if (forced.has(keyOf([i]))){ groups.push({ids: [i], box: b, solo: true}); continue; }
      // mit einer der letzten Gruppen zusammenfassen, wenn sich die Striche senkrecht überdecken (=, +, x, π, P …);
      // i-Punkt/Umlaut gehört zum Zeichen darunter, ein Mal-Punkt daneben bleibt eigenes Zeichen
      const g = groups.filter(g => !g.eq && !g.solo).slice(-3).reverse().find(g => { const gb = g.box, ov = Math.min(gb.x1, b.x1) - Math.max(gb.x0, b.x0), mw = Math.max(1, Math.min(gb.w, b.w));
        const isDot = x => Math.max(x.w, x.h) < 0.28 * H;
        const dotOn = (d, g2) => ov > -0.05 * H && d.y1 < g2.y0 + 0.25 * g2.h && d.cx > g2.x0 - 0.1 * H && d.cx < g2.x1 + 0.1 * H;
        const stem = Math.min(gb.w, b.w) < 0.25 * H && ov > -0.04 * H && Math.min(gb.y1, b.y1) - Math.max(gb.y0, b.y0) > -0.15 * H;   // Strich, der einen Bogen berührt (P, R, r, b, d)
        return (!isDot(b) && !isDot(gb) && (ov > 0.3 * mw || stem)) || (isDot(b) && !isDot(gb) && dotOn(b, gb)) || (isDot(gb) && !isDot(b) && dotOn(gb, b)); });
      if (g){ g.ids.push(i); g.box = boxOf(g.ids.map(j => strokes[j])); continue; }
      groups.push({ids: [i], box: b});
    }
    for (const g of groups){
      const ss = g.ids.map(j => strokes[j]), b = g.box, key = ss.map(s => s.id).sort((x, y) => x - y).join(',');
      if (Math.max(b.w, b.h) < 0.28 * H && !forced.has(key)){ items.push({kind: 'dot', box: b, key}); continue; }
      // v3.7: schon erkannte Zeichen nicht bei jedem neuen Strich neu berechnen (Schreiben bleibt flüssig)
      const ck = ss.every(s => s.id) ? key : null; let cr = ck && ccache.get(ck); if (!cr){ cr = classify(ss); if (ck) ccache.set(ck, cr); }
      const {cloud, alts, dm, d0} = cr, it = {kind: 'sym', alts, cloud, dm, d0, box: b, ch: alts[0].ch, key};
      // v3.7: zwei flache Striche übereinander = „=“ (auch wenn einer gewellt ist)
      if (g.eq){ it.ch = '='; it.alts = [{ch: '=', d: d0}, ...alts.filter(a => a.ch !== '=')]; }
      else if (ss.length === 2){ const [p, q] = ss.map(s => boxOf([s])), flat = x => x.h < 0.5 * x.w && x.w > 0.3 * H;
        const ovx = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0);
        if (flat(p) && flat(q) && ovx > 0.5 * Math.min(p.w, q.w) && (p.y1 <= q.y0 + 0.2 * H || q.y1 <= p.y0 + 0.2 * H)){ it.ch = '='; it.alts = [{ch: '=', d: d0}, ...alts.filter(a => a.ch !== '=')]; } }
      // v3.6: von Hand korrigiertes Zeichen bleibt korrigiert, auch wenn danach weitergeschrieben wird
      if (forced.has(key)){ it.ch = forced.get(key); it.forced = true; it.alts = [{ch: it.ch}, ...alts.filter(a => a.ch !== it.ch)]; }
      // v3.9: Rückweg – ein als Wurzel gezeichneter, aber umkorrigierter Strich bietet „√“ wieder an
      if (g.solo && it.ch !== '√' && rootInfo(ss[0], H) && !it.alts.some(a => a.ch === '√')) it.alts.splice(1, 0, {ch: '√'});
      items.push(it);
    }
    items.sort((a, b) => a.box.cx - b.box.cx);
    layout(items, H);
    return items;
  }
  // Größe/Lage auswerten: Groß-/Kleinschreibung, Punkte, Hoch-/Tiefstellung
  function layout(items, H){
    // Zeilenhöhe = Höhe der großen Zeichen (80-%-Wert), oben/unten = deren Mittelwerte
    const hs = items.filter(it => it.kind === 'sym').map(it => it.box.h).sort((a, b) => a - b);
    const capH = hs.length ? hs[Math.floor(0.8 * (hs.length - 1))] : H;
    const tall = items.filter(it => it.kind === 'sym' && it.box.h > 0.7 * capH);
    const top = median(tall.map(it => it.box.y0)), bot = median(tall.map(it => it.box.y1)), rowH = Math.max(0.5 * H, bot - top, capH * 0.9);
    items.forEach((it, k) => {
      const prev = items[k-1], next = items[k+1], b = it.box;
      if (it.kind === 'dot'){ it.ch = b.cy > top + 0.75 * rowH ? ',' : '·'; it.alts = [{ch: it.ch}, {ch: it.ch === ',' ? '·' : ','}]; return; }
      if (it.kind !== 'sym') return;
      if (it.forced){ supSub(it, prev, b); return; }
      if (isWord(it.ch)) return;   // cos, sin, tan: keine Groß/Klein-, Minus- oder Hoch/Tief-Regel
      // Form-Geschwister: nach Größe Groß/Klein wählen
      const big = b.h > 0.78 * rowH;
      const pick = ch => { const fam = SAME.find(f => f.includes(ch)); if (!fam) return ch;
        if (fam === 'lI1'){ const dig = c => c && c.kind === 'sym' && /\d/.test(c.ch); return dig(prev) || dig(next) ? '1' : 'I'; }
        if (fam === 'oO0'){ const dig = c => c && c.kind === 'sym' && /\d/.test(c.ch); return big ? (dig(prev) || dig(next) ? '0' : 'O') : 'o'; }
        return big ? fam[1] : fam[0]; };
      const seen = new Set(), alts = [];
      for (const a of it.alts){ const c = pick(a.ch); if (!seen.has(c)){ seen.add(c); alts.push({ch: c, d: a.d}); }
        const fam = SAME.find(f => f.includes(a.ch)); if (fam) for (const c2 of fam) if (!seen.has(c2)){ seen.add(c2); alts.push({ch: c2, d: a.d + 0.01}); } }
      it.alts = alts.slice(0, 10); it.ch = alts[0].ch;
      // kurzer waagerechter Strich = Minus
      if (b.h < 0.25 * b.w && b.w < 1.5 * rowH && it.ch !== '=') { it.ch = '-'; if (!seen.has('-')) it.alts.unshift({ch: '-'}); }
      supSub(it, prev, b);
    });
    // Hoch-/Tiefstellung: kleines Zeichen hinter einem Buchstaben/einer Ziffer/Klammer
    function supSub(it, prev, b){
      if (!prev || !(prev.kind === 'sym' || prev.kind === 'root' || prev.kind === 'frac') || b.h >= 0.7 * rowH || /[-=+·]/.test(it.ch)) return;
      const pb = prev.box;
      if (b.y1 < pb.y0 + 0.55 * pb.h && b.cy < top + 0.35 * rowH) it.pos = 'sup';
      else if (b.y0 > pb.y0 + 0.45 * pb.h && b.y1 > bot + 0.12 * rowH) it.pos = 'sub';
    }
  }

  /* --- Text bilden --- */
  function toText(items){
    let out = '';
    items.forEach((it, k) => {
      let t;
      if (it.kind === 'frac'){ const n = toText(it.num), d = toText(it.den); t = `${wrap(n)}/${wrap(d)}`; }
      else if (it.kind === 'root'){ const x = toText(it.body); t = '√' + (!x ? '' : [...x].length === 1 || /^\d+$/.test(x) ? x : '(' + x + ')'); }
      else t = it.ch;
      if (it.pos === 'sup') t = [...t].every(c => SUPC[c]) ? [...t].map(c => SUPC[c]).join('') : '^' + ([...t].length > 1 ? '(' + t + ')' : t);
      if (it.pos === 'sub') t = [...t].every(c => SUBC[c]) ? [...t].map(c => SUBC[c]).join('') : '_' + t;
      out += t;
    });
    return pretty(out);
  }
  const wrap = s => /^[\p{L}\p{N}ₐ-ₜ⁰-⁹²³¹]+$/u.test(s) && [...s].length <= 1 ? s : '(' + s + ')';
  function pretty(s){
    // Winkelfunktionen: Form-Geschwister (C/c, O/o/0, S/s/5 …) zu cos/sin/tan, danach φ statt Φ
    s = s.replace(/[cC][oO0][sS5]/g, 'cos').replace(/[sS5][iIl1][nN]/g, 'sin').replace(/[tT][aα][nN]/g, 'tan').replace(/(cos|sin|tan)\s*[Φ0O]/g, '$1 φ');
    return s.replace(/<=/g, '≤').replace(/>=/g, '≥')
      .replace(/\s*([=≤≥<>+·])\s*/g, ' $1 ').replace(/(\S)-(\S)/g, '$1 - $2')
      .replace(/\b(cos|sin|tan)\s*(?=\S)/g, '$1 ').replace(/(\d)\s*%/g, '$1 %').replace(/\s+/g, ' ').trim();
  }

  /* --- Vorschläge --- */
  const NORM = c => UNSUP[c] || UNSUB[c] || (c === '·' || c === '×' ? '*' : c === '−' ? '-' : c);
  const normStr = s => [...s].map(NORM).filter(c => !/[\s()]/.test(c)).join('');
  function tokens(items){   // Folge von Kandidatenlisten (Klammern zählen nicht)
    const out = [];
    for (const it of items){
      if (it.kind === 'frac'){ out.push(...tokens(it.num), [{ch: '/'}], ...tokens(it.den)); continue; }
      if (it.kind === 'root'){ out.push([{ch: '√'}], ...tokens(it.body)); continue; }
      if (isWord(it.ch)){ for (const c of it.ch) out.push([{ch: c}]); continue; }   // cos → c o s
      const al = (it.ch === it.alts?.[0]?.ch ? it.alts : [{ch: it.ch}, ...(it.alts || [])]).filter(a => !isWord(a.ch)).map(a => ({ch: NORM(a.ch)})).filter(a => !/[()]/.test(a.ch));
      if (!al.length) continue;
      if (it.dm && !it.forced){ al.dm = it.dm; al.d0 = it.d0; }   // Abstände zu allen Zeichen: unscharfer Abgleich
      // ein breites Zeichen kann auch ein zusammengeschriebenes Wort sein (cos …): Wortkandidat merken
      const w = it.alts && it.alts.find(a => isWord(a.ch)); if (w && it.dm) al.word = {ch: w.ch, d: w.d};
      out.push(al);
    }
    return out;
  }
  // Aufbau einer Formel: Bruch ja/nein, Anzahl Faktoren in Zähler und Nenner
  function shapeOf(items){
    const fr = items.find(it => it.kind === 'frac'); if (!fr) return {frac: false};
    const nf = l => 1 + l.filter(it => it.kind === 'dot' || it.ch === '·' || it.ch === '*').length;
    return {frac: true, num: nf(fr.num), den: nf(fr.den)};
  }
  function libShape(f){
    const rhs = f.includes('=') ? f.slice(f.indexOf('=') + 1) : f; let d = 0, k = -1;
    for (let i = 0; i < rhs.length; i++){ const c = rhs[i]; if (c === '(') d++; else if (c === ')') d--; else if (c === '/' && !d){ k = i; break; } }
    if (k < 0) return {frac: false};
    const grp = (s, back) => { s = s.trim(); if (back ? s.endsWith(')') : s.startsWith('(')){ let dd = 0;
        if (back){ for (let i = s.length - 1; i >= 0; i--){ if (s[i] === ')') dd++; else if (s[i] === '(' && !--dd) return s.slice(i + 1, -1); } }
        else { for (let i = 0; i < s.length; i++){ if (s[i] === '(') dd++; else if (s[i] === ')' && !--dd) return s.slice(1, i); } } }
      const parts = s.split(/\s+/); return back ? parts[parts.length - 1] : parts[0]; };
    const nf = s => 1 + (s.match(/·/g) || []).length;
    return {frac: true, num: nf(grp(rhs.slice(0, k), true)), den: nf(grp(rhs.slice(k + 1), false))};
  }
  function shapeCost(a, b){
    if (!a.frac) return 0;   // ohne Bruch in der Schrift: nichts ableiten
    if (!b.frac) return 0.25;
    return Math.min(0.3, 0.08 * (Math.abs(a.num - b.num) + Math.abs(a.den - b.den))) - (a.num === b.num && a.den === b.den ? 0.1 : 0);
  }
  function library(){
    const lib = [];
    (typeof FORMULAS !== 'undefined' ? FORMULAS : []).forEach((it, k) => { const f = typeof it === 'string' ? it : it.f; if (!/Zähler|^√\(x\)$/.test(f)) lib.push({f, name: it.name || '', src: 'tpl', k}); });
    let mine = []; try { mine = JSON.parse(localStorage.getItem('pdfwerkstatt.formeln') || '[]'); } catch(e){}
    if (Array.isArray(mine)) mine.forEach((m, k) => m && m.f && lib.push({f: m.f, name: m.name || '', src: 'mine', k}));
    return lib;
  }
  const RANK = [0, 0.2, 0.35, 0.5, 0.6, 0.65, 0.7, 0.75];
  function cost(cands, c){
    let best = 1;
    for (let r = 0; r < cands.length && r < RANK.length; r++){ if (cands[r].ch === c){ best = RANK[r]; break; } }
    if (best > 0) for (let r = 0; r < cands.length && r < RANK.length; r++){ if (cands[r].ch.toLowerCase() === c.toLowerCase()){ best = Math.min(best, RANK[r] + 0.25); break; } }
    // v3.7: unscharf – wie nah kam das geschriebene Zeichen dem gesuchten überhaupt? (hilft bei unsauberer Schrift)
    if (best > 0.3 && cands.dm){ let d = cands.dm.get(c); const u = c.toUpperCase(), l = c.toLowerCase();
      for (const x of [u, l]) if (cands.dm.has(x)) d = Math.min(d ?? Infinity, cands.dm.get(x) + (x === c ? 0 : 0.05 * cands.d0));
      if (d !== undefined && isFinite(d)) best = Math.min(best, 0.3 + 1.4 * (d - cands.d0) / cands.d0); }
    return Math.min(1, best);
  }
  // Kosten, wenn ein breites Zeichen als ganzes Wort (cos) für mehrere Buchstaben der Vorlage steht
  function wordCost(cands, s, j){
    const w = cands.word; if (!w) return null; const n = w.ch.length; if (j < n || s.slice(j - n, j).join('') !== w.ch) return null;
    return {n, c: Math.min(1, 0.15 + 1.4 * (w.d - cands.d0) / cands.d0) * 1.5};
  }
  function align(tok, s){   // Anfang der Schrift gegen Anfang von s; s darf länger sein
    const m = tok.length, n = s.length, INS = 0.8, DEL = 0.8; const rows = [new Float64Array(n + 1)];
    for (let j = 0; j <= n; j++) rows[0][j] = j * INS;
    for (let i = 1; i <= m; i++){ const cur = new Float64Array(n + 1), prev = rows[i-1]; cur[0] = i * DEL;
      for (let j = 1; j <= n; j++){ cur[j] = Math.min(prev[j-1] + cost(tok[i-1], s[j-1]), prev[j] + DEL, cur[j-1] + INS);
        const wc = wordCost(tok[i-1], s, j); if (wc) cur[j] = Math.min(cur[j], prev[j - wc.n] + wc.c); }
      rows.push(cur); }
    let prev = rows[m];
    let best = Infinity, bj = 0; for (let j = 0; j <= n; j++) if (prev[j] < best){ best = prev[j]; bj = j; }
    return {c: best, used: bj, rest: n - bj};
  }
  function suggest(items){
    const tok = tokens(items); if (!tok.length) return [];
    const res = [], sh = shapeOf(items);
    for (const L of library()){
      const s = [...normStr(L.f)], starts = [0]; const eq = s.indexOf('='); if (eq >= 0) starts.push(eq + 1);
      let best = null;
      for (const st of starts){ const a = align(tok, s.slice(st)); if (!best || a.c < best.c) best = a; }
      // v3.7: Aufbau zählt mit (Bruch, Zahl der Faktoren oben/unten) – so greift der Vorschlag auch bei schlecht erkannten Zeichen
      const score = best.c / tok.length + shapeCost(sh, libShape(L.f));
      if (score <= 0.55) res.push({...L, score, rest: best.rest});
    }
    return res.sort((a, b) => a.score - b.score || a.rest - b.rest).slice(0, 6);
  }

  /* --- Fenster --- */
  const T = s => (typeof I18N !== 'undefined' ? I18N.t(s) : s);
  let panel, cv, ctx, strokes = [], cur = null, penSeen = false, timer = 0, pending = false, blocks = [], text = '', openAlt = -1, sid = 0;
  let erasing = null, eraserOn = false, hist = [], queue = [], qTimer = 0;   // v3.8: Radierer, Verlauf für ↶, Warteschlange mehrerer Formeln
  const texts = () => blocks.map(b => b.text).filter(Boolean);
  const forced = new Map();   // Strich-IDs eines Zeichens → von Hand gewähltes Zeichen
  const ccache = new Map();   // Strich-IDs eines Zeichens → Ergebnis der Zeichenerkennung
  const editingText = () => typeof editing !== 'undefined' && editing && !editing.cell;
  function ui(){
    if (panel) return;
    const st = document.createElement('style');
    st.textContent = `
/* v3.6: alle Bereiche haben eine feste Höhe – Ergebnis, Korrektur und Vorschläge verändern Größe und Lage des Fensters
   (und damit des Schreibfelds) nicht mehr. Das Fenster ist oben verankert. */
#hwPanel{position:fixed;z-index:52;left:calc(50% - 300px);top:max(8px, calc(100vh - 575px));width:600px;max-width:calc(100vw - 20px);box-sizing:border-box;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:10px 12px;display:none}
#hwPanel.open{display:block}
#hwPanel>h4{margin:-10px -12px 8px;padding:8px 12px 6px;border-bottom:1px solid #eef0f3;background:#f7f8fa;border-radius:10px 10px 0 0;display:flex;justify-content:space-between;align-items:center;cursor:move;user-select:none;touch-action:none}
#hwPanel canvas{display:block;width:100%;height:190px;border:1px solid #d0d5dd;border-radius:6px;box-sizing:border-box;background:#fff linear-gradient(transparent 69%, #e8ecf3 69%, #e8ecf3 70%, transparent 70%);touch-action:none;cursor:crosshair}
#hwPanel .bar{display:flex;gap:5px;margin-top:6px;align-items:center;flex-wrap:nowrap;height:52px}
#hwPanel .bar>button{flex:none}
#hwPanel .res{flex:1;min-width:0;height:50px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;justify-content:center;padding:2px 6px;border:1px dashed var(--line);border-radius:6px}
#hwPanel .res .chs{display:flex;flex-wrap:nowrap;gap:2px;align-items:center;font:18px/24px "Cambria Math","Segoe UI",serif;white-space:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}
#hwPanel .res .full{font:12px/16px "Segoe UI",sans-serif;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hwPanel .res span.ch{cursor:pointer;padding:0 2px;border-radius:3px}
#hwPanel .res span.ch:hover,#hwPanel .res span.ch.sel{background:var(--accbg);outline:1px solid var(--acc)}
#hwPanel .alts{display:flex;flex-wrap:nowrap;gap:3px;margin-top:5px;height:30px;overflow-x:auto;overflow-y:hidden;align-items:center}
#hwPanel .alts .emp,#hwPanel .sug .emp{color:var(--mut);font-size:11.5px}
#hwPanel .alts button{flex:none;min-width:30px;font:15px "Cambria Math","Segoe UI",serif}
#hwPanel .sug{display:flex;flex-direction:column;gap:3px;margin-top:6px;height:172px;overflow-y:auto;overflow-x:hidden}
#hwPanel .sug button{flex:none;text-align:left;font:14px "Segoe UI","Cambria Math",Arial,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hwPanel .sug button small{color:var(--mut);margin-left:6px;font-size:11.5px}
#hwPanel .sug button.mine{background:#fffbea;border-color:#e0c060}
#hwPanel .sug .emp{padding:4px 2px}
#hwPanel .res .sep{color:var(--mut);padding:0 4px}
#hwPanel .sug button.rec{background:#eef4ff;border-color:#9db8f0}
#hwPanel #hwErase.on{background:var(--accbg);outline:1px solid var(--acc)}
#hwPanel .hint{color:var(--mut);font-size:11.5px;line-height:1.35;margin-top:6px;height:32px;overflow:hidden}`;
    document.head.append(st);
    panel = document.createElement('div'); panel.id = 'hwPanel';
    panel.innerHTML = `<h4 title="Fenster hier anfassen und verschieben">✍ Freihand-Formel <span><button id="hwClose" title="Schließen">✕</button></span></h4>
<canvas id="hwCanvas"></canvas>
<div class="bar"><div class="res" id="hwRes" data-noi18n title="Erkannte Formel. Ein Zeichen anklicken, um es zu korrigieren – die Korrektur wird für deine Handschrift gemerkt."></div>
<button id="hwUndo" title="Letzten Strich oder letztes Radieren zurücknehmen (Strg+Z im Schreibfeld)">↶</button><button id="hwErase" title="Radierer: Striche wegwischen. Mit dem Stift geht es auch ohne diesen Knopf – Stifttaste gedrückt halten oder mit dem Radierer-Ende schreiben.">🧽</button><button id="hwClear" title="Schreibfeld leeren">🗑</button>
<button id="hwOk" class="primary" title="Erkannte Formel in Computerschrift übernehmen (Enter)">✓ Übernehmen</button></div>
<div class="alts" id="hwAlts"></div>
<div class="sug" id="hwSug"></div>
<div class="hint" id="hwHint">Formel mit Stift oder Maus schreiben. Bruch: Strich mit Zähler darüber und Nenner darunter. Hochzahl klein und höher schreiben. Passende Vorlagen erscheinen beim Schreiben – anklicken übernimmt sie.</div>`;
    document.body.append(panel);
    cv = panel.querySelector('canvas'); ctx = cv.getContext('2d');
    const $p = s => panel.querySelector(s), keep = b => b.addEventListener('mousedown', e => e.preventDefault());
    panel.querySelectorAll('button').forEach(keep);
    $p('#hwClose').onclick = close;
    $p('#hwUndo').onclick = undo;
    $p('#hwClear').onclick = clear;
    $p('#hwErase').onclick = () => setEraser(!eraserOn);
    cv.addEventListener('contextmenu', e => e.preventDefault());   // Stifttaste öffnet kein Kontextmenü
    $p('#hwOk').onclick = accept;
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.tabIndex = 0;
    cv.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); accept(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); e.stopPropagation(); undo(); }
      else if (e.key === 'Escape'){ e.stopPropagation(); close(); } });
    // Fenster verschieben
    const h4 = $p('h4'); let drag = null;
    h4.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = panel.getBoundingClientRect(); drag = {dx: e.clientX - r.left, dy: e.clientY - r.top}; try { h4.setPointerCapture(e.pointerId); } catch (_) {} });
    h4.addEventListener('pointermove', e => { if (!drag) return;
      panel.style.left = Math.max(0, Math.min(innerWidth - 80, e.clientX - drag.dx)) + 'px'; panel.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - drag.dy)) + 'px'; });
    h4.addEventListener('pointerup', () => { drag = null; });
    h4.addEventListener('pointercancel', () => { drag = null; });
    h4.addEventListener('dblclick', () => { panel.style.cssText = ''; });
  }
  function size(){ const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * d)){ cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); } ctx.setTransform(d, 0, 0, d, 0, 0); redraw(); }
  const posOf = e => { const r = cv.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
  // v3.8: Radierer wie beim normalen Stift – Radierer-Ende (Taste 5) oder Stifttaste (Taste 2) gedrückt, oder Knopf 🧽 an
  const eraserEv = e => e.pointerType === 'pen' && (e.button === 5 || e.button === 2 || (e.buttons & 32) || (e.buttons & 2));
  function down(e){
    if (e.pointerType === 'pen') penSeen = true;
    if (e.pointerType === 'touch' && penSeen) return;   // Handballen ignorieren, sobald ein Stift benutzt wurde
    if (cur || erasing) return;   // zweiter Finger/Zeiger während eines Strichs
    const er = eraserEv(e) || (eraserOn && e.button === 0);
    if (!er && e.button > 0) return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}   // Zeiger schon weg: Strich trotzdem annehmen
    if (!editingText()) cv.focus({preventScroll: true});   // ein offenes Textfeld auf der Seite behält den Fokus
    clearTimeout(timer); pending = false;
    if (er){ erasing = {pid: e.pointerId, gone: [], last: posOf(e)}; eraseAt(posOf(e)); return; }
    cur = [posOf(e)]; cur.id = ++sid; cur.pid = e.pointerId; strokes.push(cur); redraw();
  }
  function move(e){
    if (erasing && e.pointerId === erasing.pid){ eraseAt(posOf(e)); return; }
    if (!cur || e.pointerId !== cur.pid) return; let ev = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!ev.length) ev = [e]; for (const x of ev) cur.push(posOf(x)); redraw(); }
  function up(e){
    if (erasing && (!e || e.pointerId === erasing.pid)){ if (erasing.gone.length) hist.push({del: erasing.gone}); erasing = null; redraw(); schedule(200); return; }
    if (!cur || (e && e.pointerId !== cur.pid)) return; if (cur.length === 1) cur.push({x: cur[0].x + 0.5, y: cur[0].y + 0.5}); hist.push({add: cur}); cur = null; schedule(350); }
  // ganze Striche löschen, die der Radierer berührt (Strecke seit dem letzten Punkt, Radius 9 px)
  function eraseAt(p){
    const a = erasing.last, R2 = 81; erasing.last = p;
    const near = q => { const dx = p.x - a.x, dy = p.y - a.y, L = dx*dx + dy*dy, t = L ? Math.max(0, Math.min(1, ((q.x - a.x)*dx + (q.y - a.y)*dy) / L)) : 0;
      const x = a.x + t*dx - q.x, y = a.y + t*dy - q.y; return x*x + y*y < R2; };
    const keep = [];
    strokes.forEach((s, i) => { if (s.some(near)) erasing.gone.push({s, i}); else keep.push(s); });
    if (keep.length !== strokes.length){ strokes = keep; redraw(); }
    redraw(p);
  }
  function redraw(eraserAt){
    if (!ctx) return; const r = cv.getBoundingClientRect(); ctx.clearRect(0, 0, r.width, r.height);
    ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#1d2939';
    for (const s of strokes){ ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); if (s.length === 1) ctx.lineTo(s[0].x + 0.1, s[0].y); ctx.stroke(); }
    if (eraserAt){ ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = '#d92d20'; ctx.beginPath(); ctx.arc(eraserAt.x, eraserAt.y, 9, 0, 7); ctx.stroke(); ctx.restore(); }
  }
  function schedule(ms){ clearTimeout(timer); pending = true; timer = setTimeout(recognize, ms); }
  function recognize(){
    clearTimeout(timer); pending = false;
    if (!tpl) tpl = build();
    blocks = splitBlocks(strokes).map(ss => { const items = parse(ss); return {ss, items, text: toText(items)}; });
    text = texts().join('   '); openAlt = -1; render();
  }
  // ↶ nimmt den letzten Strich oder das letzte Radieren zurück
  function undo(){ if (cur || erasing) return; const h = hist.pop(); if (!h) return;
    if (h.add) strokes = strokes.filter(s => s !== h.add);
    else { for (const g of h.del.slice().sort((a, b) => a.i - b.i)) strokes.splice(Math.min(g.i, strokes.length), 0, g.s); }
    redraw(); schedule(0); }
  function setEraser(on){ eraserOn = on; if (!panel) return; panel.querySelector('#hwErase').classList.toggle('on', on); cv.style.cursor = on ? 'cell' : ''; }
  function flat(list, out = []){ for (const it of list){ if (it.kind === 'frac'){ flat(it.num, out); flat(it.den, out); } else if (it.kind === 'root'){ if (it.mark) out.push(it.mark); flat(it.body, out); } else out.push(it); } return out; }
  function render(){
    const res = panel.querySelector('#hwRes'), alts = panel.querySelector('#hwAlts'), sug = panel.querySelector('#hwSug');
    res.innerHTML = ''; alts.innerHTML = ''; sug.innerHTML = '';
    // Hinweistexte als echte Textknoten (werden beim Sprachwechsel mit übersetzt); werden durch Inhalt ersetzt
    const hint = (box, t) => { const s = document.createElement('span'); s.className = 'emp'; s.textContent = t; box.append(s); };
    if (!strokes.length){ hint(sug, 'Passende Formeln erscheinen hier beim Schreiben.'); return; }
    // Ergebnis als Zeichen-Kästchen (anklickbar), darunter die ganze Formel in Computerschrift
    const f = [], chs = document.createElement('div'); chs.className = 'chs';
    blocks.forEach((bl, n) => {
      if (n){ const sep = document.createElement('span'); sep.className = 'sep'; sep.textContent = '│'; chs.append(sep); }   // Grenze zwischen zwei Formeln
      for (const it of flat(bl.items)){ const k = f.length; f.push(it);
        const sp = document.createElement('span'); sp.className = 'ch' + (k === openAlt ? ' sel' : '');
        sp.textContent = it.pos === 'sup' ? (SUPC[it.ch] || '^' + it.ch) : it.pos === 'sub' ? (SUBC[it.ch] || '_' + it.ch) : it.ch;
        sp.title = T('Anklicken zum Korrigieren'); sp.onmousedown = e => e.preventDefault();
        sp.onclick = () => { openAlt = openAlt === k ? -1 : k; render(); };
        chs.append(sp); } });
    const full = document.createElement('div'); full.className = 'full'; full.dataset.noi18n = ''; full.textContent = '→ ' + texts().join('  │  '); full.title = texts().join('\n');
    res.append(chs, full);
    if (openAlt >= 0 && f[openAlt]){
      const it = f[openAlt];
      (it.alts || []).slice(0, 10).forEach(a => { const b = document.createElement('button'); b.textContent = a.ch; b.dataset.noi18n = ''; b.onmousedown = e => e.preventDefault();
        b.title = T('Dieses Zeichen nehmen und für meine Handschrift merken');
        b.onclick = () => fix(it, a.ch); alts.append(b); });
      const o = document.createElement('button'); o.textContent = T('anderes …'); o.onmousedown = e => e.preventDefault();
      o.onclick = () => { const c = prompt(T('Welches Zeichen ist das?'), it.ch); if (c && c.trim() && [...c.trim()].length <= 4) fix(it, c.trim()); };   // auch kurze Einheiten wie √3 oder cos
      alts.append(o);
    } else hint(alts, 'Ein Zeichen oben anklicken, um es zu korrigieren.');
    const btn = (label, small, cls, title, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = label;
      if (small){ const sm = document.createElement('small'); sm.textContent = small; b.append(sm); }
      b.title = T(title); b.onmousedown = e => e.preventDefault(); b.onclick = fn; sug.append(b); };
    if (blocks.length > 1){
      // mehrere Formeln: jede einzeln übernehmen (ihre Striche verschwinden dann aus dem Feld), darunter Vorlagen zu allen
      blocks.forEach((bl, n) => { if (bl.text) btn('✓ ' + bl.text, I18N.f('Formel {0} – so übernehmen, wie geschrieben', n + 1), 'rec', 'Nur diese Formel übernehmen', () => takeBlock(n, bl.text)); });
      const seen = new Map();
      blocks.forEach((bl, n) => suggest(bl.items).forEach(s => { const o = seen.get(s.f); if (!o || s.score < o.score) seen.set(s.f, {...s, n}); }));
      [...seen.values()].sort((a, b) => a.score - b.score).slice(0, 8).forEach(s => btn(s.f, (s.name ? s.name + ' · ' : '') + I18N.f('statt Formel {0}', s.n + 1), s.src === 'mine' ? 'mine' : '', 'Diese Formel übernehmen', () => useLib(s, s.n)));
    } else if (blocks.length) for (const s of suggest(blocks[0].items)) btn(s.f, s.name, s.src === 'mine' ? 'mine' : '', 'Diese Formel übernehmen', () => useLib(s));
    // v3.13: „=“-Knopf – erkannte Formel offline ausrechnen (Rechner CALC, ohne eval) und das Ergebnis als eigenen Text dahinter setzen
    blocks.forEach((bl, n) => { const r = bl.text && resultOf(bl.text); if (!r) return;
      btn('= ' + r, blocks.length > 1 ? I18N.f('Formel {0} ausrechnen', n + 1) : 'ausrechnen', 'rec calc', 'Formel ausrechnen: Formel und Ergebnis werden auf die Seite gesetzt (Ergebnis als eigener, bearbeitbarer Text dahinter)',
        () => { place(bl.text, '= ' + r); if (blocks.length < 2) clear(); else dropBlock(n); }); });
    if (!sug.children.length) hint(sug, 'Keine passende Vorlage – „✓ Übernehmen“ setzt die Formel so, wie sie oben steht.');
  }
  function fix(it, ch){
    if (it.cloud && ch !== '·' && ch !== ',') learn(ch, it.cloud);
    if (it.key) forced.set(it.key, ch);
    if (it.kind === 'mark' || ch === '√'){ openAlt = -1; recognize(); return; }   // Wurzelzeichen umgedeutet: Aufbau neu bestimmen
    it.ch = ch; it.forced = true; it.alts = [{ch}, ...(it.alts || []).filter(a => a.ch !== ch)];
    blocks.forEach(b => b.text = toText(b.items)); text = texts().join('   '); openAlt = -1; render();
  }
  // Vorlage/eigene Formel: wie ein Klick im Formel-Fenster (Rechner, Einfügen auf der Seite).
  // n = Nummer der Formel, die sie ersetzt (bei mehreren Formeln im Feld bleiben die anderen stehen)
  function useLib(s, n){
    const btn = s.src === 'tpl' ? document.querySelectorAll('#fpList > button')[s.k] : document.querySelectorAll('#fpMine .mine button.use')[s.k];
    if (btn) btn.click(); else place(s.f);
    if (n === undefined || blocks.length < 2) clear(); else dropBlock(n);
  }
  function takeBlock(n, f){ place(f); dropBlock(n); }
  // Striche einer Formel aus dem Feld nehmen (↶ holt sie zurück)
  function dropBlock(n){ const bl = blocks[n]; if (!bl) return; const gone = [];
    strokes = strokes.filter((s, i) => { if (bl.ss.includes(s)){ gone.push({s, i}); return false; } return true; });
    if (gone.length) hist.push({del: gone}); redraw(); recognize(); }
  // v3.13: Ergebnis einer Formel ohne offene Größen (null = nicht ausrechenbar)
  function resultOf(f){
    if (typeof liveCalc !== 'function') return null;
    const L = liveCalc(f.replace(/\s*=\s*$/, '') + ' =');
    if (!L || L.kind === 'err' || L.err || L.check || L.missing.length || L.value === null || L.value === undefined || !isFinite(L.value)) return null;
    return CALC.fmt(L.value) + (L.unit ? ' ' + L.unit : '');
  }
  function place(f, result){
    queue = []; clearInterval(qTimer);
    if (editingText() && typeof insertText === 'function'){ insertText(result ? f + ' ' + result : f); return; }
    if (tool !== 'formula') setTool('formula');
    pendingFormula = f; pendingResult = result || null;
    $$('#fpList button').forEach(x => x.classList.remove('on'));
    msg(I18N.f('„{0}“: jetzt auf die Seite klicken, wo es hin soll.', f));
  }
  // v3.8: mehrere Formeln nacheinander auf die Seite setzen – nach jedem Klick auf die Seite ist die nächste dran
  function placeAll(list){
    if (editingText() && typeof insertText === 'function'){ insertText(list.join('; ')); return; }
    // eine vorher einzeln übernommene, noch nicht gesetzte Formel geht nicht verloren
    if (tool === 'formula' && typeof pendingFormula === 'string' && pendingFormula && !list.includes(pendingFormula)) list = [pendingFormula, ...list];
    place(list[0]); queue = list.slice(1); if (!queue.length) return;
    qTimer = setInterval(() => {
      if (tool !== 'formula' || !queue.length){ queue = []; clearInterval(qTimer); return; }
      if (pendingFormula !== null) return;   // die aktuelle ist noch nicht gesetzt
      const f = queue.shift(); pendingFormula = f;
      msg(I18N.f('„{0}“: jetzt auf die Seite klicken, wo es hin soll.', f) + (queue.length ? ' ' + I18N.f('(danach noch {0})', queue.length) : ''));
      if (!queue.length) clearInterval(qTimer);
    }, 200);
  }
  function accept(){
    if (cur || erasing || !strokes.length) return;
    if (pending) recognize();   // Erkennung läuft noch: jetzt sofort (von Hand korrigierte Zeichen bleiben erhalten)
    const l = texts(); if (!l.length) return;
    placeAll(l); clear();
  }
  function clear(){ clearTimeout(timer); pending = false; cur = null; erasing = null; strokes = []; blocks = []; hist = []; text = ''; openAlt = -1; forced.clear(); ccache.clear(); redraw(); if (panel) render(); }
  function open(){
    ui(); panel.classList.add('open'); size(); render();
    if (!tpl) setTimeout(() => { if (tpl) return; const t0 = performance.now(); tpl = build(); console.log('Freihand-Formel: ' + tpl.length + ' Muster in ' + Math.round(performance.now() - t0) + ' ms'); }, 30);
    if (!editingText()) cv.focus({preventScroll: true});
    sync();
  }
  function close(){ if (panel) panel.classList.remove('open'); sync(); }
  const listeners = []; const sync = () => listeners.forEach(fn => fn(isOpen()));
  const isOpen = () => !!(panel && panel.classList.contains('open'));
  addEventListener('resize', () => { if (isOpen()) size(); });
  return {open, close, toggle: () => isOpen() ? close() : open(), onChange: fn => listeners.push(fn), get isOpen(){ return isOpen(); },
    // für Tests
    _parse: s => { if (!tpl) tpl = build(); const it = parse(s); return {text: toText(it), items: it, sug: suggest(it).map(x => x.f)}; },
    _blocks: s => { if (!tpl) tpl = build(); return splitBlocks(s).map(ss => { const it = parse(ss); return {text: toText(it), items: it, sug: suggest(it).map(x => x.f)}; }); }, _classify: s => { if (!tpl) tpl = build(); return classify(s).alts.slice(0, 5); },
    _reset(){ tpl = null; }, _rs: ss => resample(ss), _root: (s, H) => rootInfo(s, H)};
})();

