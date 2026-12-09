// ===== v3.28: Formularfelder automatisch erkennen =====
/* Gesucht wird im gerenderten Seitenbild (funktioniert für normale PDFs und für Scans gleich):
   1. waagerechte und senkrechte Linien (durchgehend) sowie Punkt-/Strichlinien (……, ____),
   2. Zellen = von Linien umschlossene Rechtecke (Tabellen, Kästen); kleine leere Quadrate = Ankreuzfelder,
   3. leere Zellen → Feld über die ganze Zelle; Zelle mit kurzem Text links/oben und viel Platz → Feld im freien Teil
      (nicht in Kopfzeilen und nicht, wenn die Nachbarzelle rechts schon leer ist – dann ist die das Feld),
   4. Schreiblinien außerhalb von Zellen mit freiem Platz darüber → Feld auf der Linie
      (nur mit Beschriftung links/auf der Linie oder darunter, als Punktlinie oder nicht länger als die halbe Seite –
      lange Trennlinien bleiben so außen vor),
   5. leere Zellen eigener Tabellen der Werkstatt.
   Namen kommen aus dem Text links, darüber oder darunter (bzw. Spaltenkopf + Zeilenbeschriftung). Alles sind nur
   Vorschläge: blaue Rahmen, die man verschiebt, ändert oder löscht. */
const FormDetect = (() => {
  const INK = 170;   // dunkler als das = Tinte (Graustufe 0–255)

  // ===== Seitenbild =====
  async function inkMap(p){
    const pg = await pp(p), R = rotOf(p), v1 = pg.getViewport({scale:1, rotation:R});
    const k = Math.min(2, Math.sqrt(12e6 / (v1.width * v1.height)));
    const vp = pg.getViewport({scale:k, rotation:R});
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d', {willReadFrequently:true}); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    await pg.render({canvasContext:ctx, viewport:vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE}).promise;
    const d = ctx.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, ink = new Uint8Array(W*H);
    for (let i = 0, j = 0; i < ink.length; i++, j += 4) ink[i] = (d[j]*0.299 + d[j+1]*0.587 + d[j+2]*0.114) < INK ? 1 : 0;
    c.width = c.height = 0;
    return {ink, W, H, k, vp};
  }
  // Tinte in einem Rechteck (Pixel, Grenzen eingeschlossen)
  function inkCount(M, x0, y0, x1, y1){
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(M.W-1, Math.round(x1)); y1 = Math.min(M.H-1, Math.round(y1));
    let n = 0; for (let y = y0; y <= y1; y++){ const o = y*M.W; for (let x = x0; x <= x1; x++) n += M.ink[o+x]; } return n;
  }
  function density(M, x0, y0, x1, y1){ const a = Math.max(1, (Math.round(x1)-Math.round(x0)+1) * (Math.round(y1)-Math.round(y0)+1)); return inkCount(M, x0, y0, x1, y1) / a; }

  // ===== 1. Linien =====
  // Läufe je Zeile (dir 'h') oder Spalte ('v'); Lücken bis maxGap Pixel werden überbrückt
  function runs(M, dir, maxGap, minLen){
    const {ink, W, H} = M, out = [], N = dir === 'h' ? H : W, L = dir === 'h' ? W : H;
    for (let a = 0; a < N; a++){
      let s = -1, last = -1, dark = 0;
      const flush = () => { if (s >= 0 && last - s + 1 >= minLen) out.push({a, s, e:last, dark}); };
      for (let b = 0; b < L; b++){
        if (!(dir === 'h' ? ink[a*W + b] : ink[b*W + a])) continue;
        if (s < 0 || b - last - 1 > maxGap){ flush(); s = b; dark = 0; }
        last = b; dark++;
      }
      flush();
    }
    return out;
  }
  // benachbarte Zeilen/Spalten mit überlappenden Läufen zu einer Linie zusammenfassen
  function group(rs){
    rs.sort((p, q) => p.a - q.a || p.s - q.s);
    const segs = []; let open = [];
    for (const r of rs){
      open = open.filter(q => q.a1 >= r.a - 1);
      const q = open.find(q => q.a1 === r.a - 1 && Math.min(q.e, r.e) - Math.max(q.s, r.s) > 0.7 * Math.min(q.e - q.s, r.e - r.s));
      if (q){ q.a1 = r.a; q.s = Math.min(q.s, r.s); q.e = Math.max(q.e, r.e); q.dark += r.dark; q.n++; }
      else { const g = {a0:r.a, a1:r.a, s:r.s, e:r.e, dark:r.dark, n:1}; segs.push(g); open.push(g); }
    }
    segs.forEach(g => g.th = g.a1 - g.a0 + 1);
    return joinSlanted(segs);
  }
  // Leicht schiefe Linien (Scans) zerfallen in Treppenstücke: Stücke, die mit höchstens 1 Pixel Versatz aneinander
  // anschließen, wieder zu einer Linie verbinden (th = Dicke des dicksten Stücks)
  function joinSlanted(segs){
    segs.sort((p, q) => p.s - q.s);
    const out = [];
    for (const g of segs){
      const m = out.find(o => g.s <= o.e + 3 && g.a0 <= o.a1 + 1 && g.a1 >= o.a0 - 1 && g.e > o.e && g.a1 - g.a0 <= 2*Math.max(1, o.th));
      if (m){ m.e = g.e; m.a0 = Math.min(m.a0, g.a0); m.a1 = Math.max(m.a1, g.a1); m.dark += g.dark; m.th = Math.max(m.th, g.th); }
      else out.push(g);
    }
    return out;
  }
  function lines(M){
    const k = M.k, maxT = 4*k;
    // durchgehende Linien (ab 6 pt, für Ankreuz-Kästchen); Punktlinien (ab 30 pt, 15–90 % Tinte)
    const hS = group(runs(M, 'h', 1, 6*k).filter(r => r.dark >= 0.9 * (r.e - r.s + 1)));
    const hD = group(runs(M, 'h', Math.round(3.5*k), 30*k).filter(r => { const f = r.dark / (r.e - r.s + 1); return f >= 0.15 && f < 0.9; }));
    const vS = group(runs(M, 'v', 1, 6*k).filter(r => r.dark >= 0.9 * (r.e - r.s + 1)));
    const H = [], Vs = [];
    const iso = (s, m) => density(M, s.s, s.a0 - m - 1, s.e, s.a0 - 2) < 0.12 && density(M, s.s, s.a1 + 2, s.e, s.a1 + m + 1) < 0.12;
    for (const s of hS){ if (s.th > maxT) continue; const len = s.e - s.s;
      if (len >= 15*k && !iso(s, 2.5*k)) continue;   // Unterstrich unter Text, Balken in Schrift
      H.push({x0:s.s, x1:s.e, y0:s.a0, y1:s.a1, y:(s.a0 + s.a1)/2, th:s.th, dotted:false}); }
    for (const s of hD){ if (s.th > 2.5*k || !iso(s, 2.5*k)) continue;
      if (H.some(h => Math.abs(h.y - (s.a0 + s.a1)/2) < 2*k && Math.min(h.x1, s.e) - Math.max(h.x0, s.s) > 0.5*(s.e - s.s))) continue;
      H.push({x0:s.s, x1:s.e, y0:s.a0, y1:s.a1, y:(s.a0 + s.a1)/2, th:s.th, dotted:true}); }
    for (const s of vS){ if (s.th > maxT) continue; Vs.push({y0:s.s, y1:s.e, x0:s.a0, x1:s.a1, x:(s.a0 + s.a1)/2}); }
    return {H, V:Vs};
  }

  // ===== 2. Zellen =====
  function cells(M, H, Vs){
    const k = M.k, tol = 2.5*k, out = [], hs = H.filter(h => !h.dotted).sort((p, q) => p.y - q.y);
    for (const T of hs){
      const L = Vs.filter(v => v.x >= T.x0 - tol && v.x <= T.x1 + tol && v.y0 <= T.y + tol && v.y1 >= T.y + 4*k).sort((p, q) => p.x - q.x);
      for (let i = 0; i < L.length - 1; i++){
        for (let j = i + 1; j < L.length; j++){
          const a = L[i], b = L[j]; if (b.x - a.x < 4*k) continue;
          const maxY = Math.min(a.y1, b.y1) + tol;
          const B = hs.find(h => h.y > T.y + 4*k && h.y <= maxY && h.x0 <= a.x + tol && h.x1 >= b.x - tol);
          if (B){ out.push({x0:a.x, x1:b.x, y0:T.y, y1:B.y, t:Math.max(T.y1 - T.y0, B.y1 - B.y0, a.x1 - a.x0, b.x1 - b.x0) / 2 + 1}); break; }   // t: halbe Liniendicke (schief: inkl. Versatz)
        }
      }
    }
    // doppelte entfernen, sehr große Rahmen (Seitenrand, Kasten um alles) und Behälter anderer Zellen auslassen
    const uniq = [];
    for (const c of out) if (!uniq.some(u => Math.abs(u.x0-c.x0) < tol && Math.abs(u.x1-c.x1) < tol && Math.abs(u.y0-c.y0) < tol && Math.abs(u.y1-c.y1) < tol)) uniq.push(c);
    return uniq.filter(c => !((c.x1 - c.x0) > 0.6*M.W && (c.y1 - c.y0) > 0.3*M.H)
      && !uniq.some(o => o !== c && o.x0 >= c.x0 - 1 && o.x1 <= c.x1 + 1 && o.y0 >= c.y0 - 1 && o.y1 <= c.y1 + 1 && (o.x1-o.x0)*(o.y1-o.y0) < 0.9*(c.x1-c.x0)*(c.y1-c.y0)));
  }
  // belegter Bereich im Inneren (Zeilen/Spalten mit mind. 2 Tintenpixeln; einzelne Störpixel aus Scans zählen nicht)
  function inkBox(M, x0, y0, x1, y1){
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    if (x1 <= x0 || y1 <= y0) return null;
    let bx0 = 1e9, bx1 = -1, by0 = 1e9, by1 = -1, total = 0;
    for (let y = y0; y <= y1; y++){ let n = 0; const o = y*M.W; for (let x = x0; x <= x1; x++) n += M.ink[o+x]; total += n; if (n >= 2){ by0 = Math.min(by0, y); by1 = y; } }
    if (total < 6 || by1 < 0) return null;
    for (let x = x0; x <= x1; x++){ let n = 0; for (let y = y0; y <= y1; y++) n += M.ink[y*M.W + x]; if (n >= 2){ bx0 = Math.min(bx0, x); bx1 = x; } }
    return bx1 < 0 ? null : {x0:bx0, y0:by0, x1:bx1, y1:by1};
  }
  function cellFields(M, C){
    const k = M.k, tol = 2.5*k, F = [];
    C.forEach(c => { const pad = c.t + 1.5*k; c.in = {x0:c.x0 + pad, y0:c.y0 + pad, x1:c.x1 - pad, y1:c.y1 - pad}; c.box = inkBox(M, c.in.x0, c.in.y0, c.in.x1, c.in.y1); });
    const ov = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
    const below = c => C.filter(o => Math.abs(o.y0 - c.y1) < tol && ov(o.x0, o.x1, c.x0, c.x1) > 0.8*Math.min(o.x1-o.x0, c.x1-c.x0));
    const above = c => C.filter(o => Math.abs(o.y1 - c.y0) < tol && ov(o.x0, o.x1, c.x0, c.x1) > 0.8*Math.min(o.x1-o.x0, c.x1-c.x0));
    const right = c => C.filter(o => Math.abs(o.x0 - c.x1) < tol && ov(o.y0, o.y1, c.y0, c.y1) > 0.6*Math.min(o.y1-o.y0, c.y1-c.y0));
    for (const c of C){
      const w = (c.in.x1 - c.in.x0) / k, h = (c.in.y1 - c.in.y0) / k, cw = (c.x1 - c.x0) / k, ch = (c.y1 - c.y0) / k;
      if (!c.box){
        // Ankreuzfeld: kleines Quadrat mit freiem Rand ringsum (Buchstaben großer Schrift haben Nachbarn)
        const r0 = 1*k, r1 = 2.5*k, ring = (inkCount(M, c.x0 - r1, c.y0 - r1, c.x1 + r1, c.y1 + r1) - inkCount(M, c.x0 - r0, c.y0 - r0, c.x1 + r0, c.y1 + r0))
          / Math.max(1, (c.x1 - c.x0 + 2*r1) * (c.y1 - c.y0 + 2*r1) - (c.x1 - c.x0 + 2*r0) * (c.y1 - c.y0 + 2*r0));
        if (cw <= 22 && ch <= 22 && cw >= 5 && ch >= 5 && cw/ch > 0.6 && cw/ch < 1.6){
          const grid = above(c).length || below(c).length;   // kleine Zelle in einer Tabelle (z. B. Spalte „i. O.“)
          if (grid || ring < 0.04) F.push({x0:c.x0 + c.t, y0:c.y0 + c.t, x1:c.x1 - c.t, y1:c.y1 - c.t, kind:'check', cell:c});
          continue; }
        if (w >= 12 && h >= 6) F.push({x0:c.in.x0, y0:c.in.y0, x1:c.in.x1, y1:c.in.y1, kind:'text', multi: h >= 32, cell:c});
        continue;
      }
      // Zelle mit Text: Kopfzeile einer Tabelle (oben, darunter weitere Zeilen, daneben weitere Spalten)
      // oder Beschriftung neben einer leeren Zelle → kein Feld
      const left = C.some(o => Math.abs(o.x1 - c.x0) < tol && ov(o.y0, o.y1, c.y0, c.y1) > 0.6*Math.min(o.y1-o.y0, c.y1-c.y0));
      if (!above(c).length && below(c).length && (left || right(c).length)) continue;
      if (right(c).some(o => !o.box)) continue;
      const fr = (c.in.x1 - c.box.x1) / k, fb = (c.in.y1 - c.box.y1) / k;
      if (fr >= Math.max(30, 0.35*w) && h >= 6) F.push({x0:c.box.x1 + 3*k, y0:c.in.y0, x1:c.in.x1, y1:c.in.y1, kind:'text', multi:false, cell:c, label:c.box});
      else if (fb >= 10 && w >= 12) F.push({x0:c.in.x0, y0:c.box.y1 + 2*k, x1:c.in.x1, y1:c.in.y1, kind:'text', multi: fb >= 32, cell:c, label:c.box});
    }
    return F;
  }

  // ===== 4. Schreiblinien =====
  function lineFields(M, H, C){
    const k = M.k, tol = 2.5*k, F = [];
    // Ober-/Unterkante von Zellen (zusammen mehr als die halbe Linienlänge) = Tabellenlinie, keine Schreiblinie
    const edge = s => C.filter(c => Math.abs(c.y0 - s.y) < tol || Math.abs(c.y1 - s.y) < tol)
      .reduce((sum, c) => sum + Math.max(0, Math.min(c.x1, s.x1) - Math.max(c.x0, s.x0)), 0) > 0.5*(s.x1 - s.x0);
    for (const s of H){
      if (s.x1 - s.x0 < 30*k || s.th > 2.5*k || edge(s)) continue;
      // freie Spalten im Band über der Linie (14 pt hoch)
      const top = s.y0 - 14*k, free = [];
      for (let x = Math.round(s.x0); x <= Math.round(s.x1); x++){ let n = 0; for (let y = Math.max(0, Math.round(top)); y <= s.y0 - 2; y++) n += M.ink[y*M.W + x]; free.push(n < 2); }
      let best = null, st = -1;
      for (let i = 0; i <= free.length; i++){ if (i < free.length && free[i]){ if (st < 0) st = i; continue; } if (st >= 0){ if (!best || i - st > best[1] - best[0]) best = [st, i]; st = -1; } }
      if (!best || (best[1] - best[0]) < 25*k) continue;
      const fx0 = s.x0 + best[0], fx1 = s.x0 + best[1] - 1;
      // Höhe: nach oben bis zur nächsten Tinte, höchstens 18 pt
      let y = s.y0 - 2, lim = Math.max(0, s.y0 - 18*k);
      while (y > lim && inkCount(M, fx0, y, fx1, y) < 2) y--;
      const hgt = (s.y0 - 1 - y) / k; if (hgt < 8) continue;
      // keine bloße Trennlinie: Beschriftung links / auf der Linie / darunter, Punktlinie oder höchstens halbe Seitenbreite
      const labelLeft = inkCount(M, s.x0 - 60*k, s.y - 14*k, s.x0 - 2, s.y + 2*k) >= 10 || best[0] > 10*k;
      const textBelow = inkCount(M, s.x0, s.y1 + 2, s.x1, s.y1 + 10*k) >= 10;
      const long = (s.x1 - s.x0) > 0.6*M.W;   // fast seitenbreit: nur mit Beschriftung links oder als Punktlinie
      if (!(s.dotted || labelLeft || (!long && (textBelow || (s.x1 - s.x0) < 0.5*M.W)))) continue;
      F.push({x0:fx0 + k, y0:y + 1, x1:fx1 - k, y1:s.y0 - 1, kind:'text', multi:false, line:s});
    }
    return F;
  }

  // ===== Namen =====
  function cleanName(s){ return String(s || '').replace(/[._…:\s]+$/g, '').replace(/^[._…:\s]+/g, '').replace(/\s+/g, ' ').replace(/\./g, '_').slice(0, 40).trim(); }
  async function textRects(p, M){
    let L = []; try { L = await textLines(p.id); } catch(e){ console.warn('Text für Feldnamen nicht lesbar', e); }
    return L.map(ln => { const pts = lineQuad(ln).map(q => V(M.vp, q)), xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      return {x0:Math.min(...xs), y0:Math.min(...ys), x1:Math.max(...xs), y1:Math.max(...ys), str:ln.str}; });
  }
  function nameFor(f, T, M, C){
    const k = M.k, ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
    const inside = r => T.filter(t => t.x0 >= r.x0 - 2*k && t.x1 <= r.x1 + 2*k && t.y0 >= r.y0 - 2*k && t.y1 <= r.y1 + 2*k).map(t => t.str).join(' ');
    if (f.label) { const s = inside(f.label); if (s) return s; }
    if (f.cell){   // Tabellenzelle: Spaltenkopf + erste Zelle der Zeile (nur über lückenlos anschließende Zellen)
      const tol = 2.5*k, chain = (c, step) => { let q = c, last = null; for (let g = 0; g < 60; g++){ const n = step(q); if (!n) break; q = n; if (q.box) last = q; } return last; };
      const up = c => C.find(o => Math.abs(o.y1 - c.y0) < tol && ov(o.x0, o.x1, c.x0, c.x1) > 0.8*Math.min(o.x1 - o.x0, c.x1 - c.x0));
      const lf = c => C.find(o => Math.abs(o.x1 - c.x0) < tol && ov(o.y0, o.y1, c.y0, c.y1) > 0.6*Math.min(o.y1 - o.y0, c.y1 - c.y0));
      const col = chain(f.cell, up), row = chain(f.cell, lf);
      const s = [col && inside(col), row && inside(row)].filter(Boolean).join(' ');
      if (s) return s;
    }
    if (f.kind === 'check'){   // Ankreuzfeld: Beschriftung meist rechts daneben
      const r = T.filter(t => ov(t.y0, t.y1, f.y0, f.y1) > 0.3*(f.y1 - f.y0) && t.x0 >= f.x1 - 2*k && t.x0 - f.x1 < 15*k).sort((a, b) => a.x0 - b.x0)[0];
      if (r) return r.str;
    }
    const near = T.filter(t => ov(t.y0, t.y1, f.y0, f.y1) > 0.4*Math.min(t.y1 - t.y0, f.y1 - f.y0) && t.x1 <= f.x0 + 4*k && f.x0 - t.x1 < 200*k).sort((a, b) => b.x1 - a.x1)[0];
    if (near) return near.str;
    const up = T.filter(t => t.y1 <= f.y0 + 2*k && f.y0 - t.y1 < 25*k && ov(t.x0, t.x1, f.x0, f.x1) > 0).sort((a, b) => b.y1 - a.y1)[0];
    if (up) return up.str;
    const dn = T.filter(t => t.y0 >= f.y1 - 2*k && t.y0 - f.y1 < 16*k && ov(t.x0, t.x1, f.x0, f.x1) > 0).sort((a, b) => a.y0 - b.y0)[0];
    return dn ? dn.str : '';
  }

  // ===== Eine Seite =====
  async function page(p){
    const M = await inkMap(p), k = M.k;
    const {H, V:Vs} = lines(M), C = cells(M, H, Vs);
    let F = cellFields(M, C).concat(lineFields(M, H, C));
    // eigene Tabellen der Werkstatt: leere Zellen
    for (const a of p.annots) if (a.t === 'table'){ const T = tableGeom(a, M.vp, k);
      a.cells.forEach((row, r) => row.forEach((txt, c) => { if ((txt || '').trim() || (a.head && r === 0)) return;
        const x0 = T.xs[c] + 2*k, x1 = T.xs[c+1] - 2*k, y0 = T.ys[r] + 2*k, y1 = T.ys[r+1] - 2*k;
        if (x1 - x0 >= 10*k && y1 - y0 >= 6*k) F.push({x0, y0, x1, y1, kind:'text', multi:(y1 - y0) >= 32*k, own:{a, r, c}}); })); }
    // Überschneidungen: schon vorhandene Felder, eigener Text im Feld, doppelte Vorschläge
    const own = p.annots.filter(a => a.t === 'field').map(a => vRect(M.vp, a.p[0], a.p[1]));
    const txt = p.annots.filter(a => a.t === 'text').map(a => V(M.vp, a.p[0]));
    const area = r => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
    const iou = (a, b) => { const i = area({x0:Math.max(a.x0, b.x0), y0:Math.max(a.y0, b.y0), x1:Math.min(a.x1, b.x1), y1:Math.min(a.y1, b.y1)}); return i / Math.max(1, Math.min(area(a), area(b))); };
    const keep = [];
    for (const f of F){
      if (own.some(o => iou(f, {x0:o.x, y0:o.y, x1:o.x + o.w, y1:o.y + o.h}) > 0.4)) continue;
      if (txt.some(q => q[0] > f.x0 && q[0] < f.x1 && q[1] > f.y0 && q[1] < f.y1 + 4*k)) continue;
      if (keep.some(g => iou(f, g) > 0.4)) continue;
      keep.push(f);
    }
    // Lesereihenfolge (Tab-Reihenfolge beim Ausfüllen): Zeilen von oben, darin von links
    keep.sort((a, b) => Math.abs(a.y0 - b.y0) < 4*k ? a.x0 - b.x0 : a.y0 - b.y0);
    const T = await textRects(p, M);
    return keep.map(f => ({t:'field', p:[P(M.vp, [f.x0, f.y0]), P(M.vp, [f.x1, f.y1])], kind:f.kind, multi:!!f.multi,
      name: cleanName(nameFor(f, T, M, C)) || (f.kind === 'check' ? 'Ankreuzfeld' : 'Feld'), fid: nid('f'), auto:true}));
  }
  // zur Fehlersuche: gefundene Linien und Zellen der Seite in PDF-Punkten (Ansicht, oben links = 0)
  async function debug(p){ const M = await inkMap(p), {H, V:Vs} = lines(M), C = cells(M, H, Vs), r = o => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'number').map(([n, v]) => [n, Math.round(v / M.k)]));
    return {k:M.k, H:H.map(r), V:Vs.map(r), C:C.map(r)}; }
  return {page, cleanName, debug};
})();
