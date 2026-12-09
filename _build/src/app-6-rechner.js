// ===== App: Formelrechner, Formel-Kürzel, Zeichenfenster, eigene Formeln =====
/* ---------- Rechner für Formeln ----------
   Versteht die Schreibweise der Formel-Vorlagen: · × * / ÷ : + − ^ ² ³ √ π ( ), Kommazahlen (0,8),
   Funktionen sin/cos/tan (Grad), sqrt, ln, log, exp, abs. „cos φ“ ohne Klammer ist ein eigener Wert (Leistungsfaktor).
   Gleichheits- und Vergleichszeichen (= ≤ ≥ < > ≈) trennen die Formel in Seiten. */
const CALC = (() => {
  const SUPD = {'⁰':0,'¹':1,'²':2,'³':3,'⁴':4,'⁵':5,'⁶':6,'⁷':7,'⁸':8,'⁹':9};
  const FUN = {sin:x=>Math.sin(x*Math.PI/180), cos:x=>Math.cos(x*Math.PI/180), tan:x=>Math.tan(x*Math.PI/180), sqrt:Math.sqrt, wurzel:Math.sqrt, ln:Math.log, log:Math.log10, lg:Math.log10, exp:Math.exp, abs:Math.abs};
  const UNITS = new Set(['V','kV','mV','A','mA','kA','Ω','kΩ','MΩ','mΩ','W','kW','MW','VA','kVA','var','Hz','kHz','s','ms','m','mm','cm','km','mm²','m²','%','‰','°','F','µF','nF','H','mH','K','°C','h','kWh','Wh','N','Nm',
    'µA','uA','µV','GΩ','mW','µs','MHz','pF','uF','µH','MVA','kvar','Ohm','kOhm']);
  const isL = c => /[\p{L}_₀-ₜ'′]/u.test(c), isD = c => c >= '0' && c <= '9';
  function lex(s){
    const t = []; let i = 0;
    while (i < s.length){
      const c = s[i];
      if (/\s/.test(c)){ i++; continue; }
      if (isD(c) || ((c === ',' || c === '.') && isD(s[i+1] || ''))){
        const st = i; while (i < s.length && (isD(s[i]) || ((s[i] === ',' || s[i] === '.') && isD(s[i+1] || '')))) i++;
        let txt = s.slice(st, i), v;
        if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(txt)) v = parseFloat(txt.replace(/\./g, '').replace(',', '.'));   // 1.234,5
        else v = parseFloat(txt.replace(',', '.'));
        t.push({k:'num', v, s:st, e:i}); continue; }
      // v2.0: Grad-Zeichen („cos(30°)“, „φ = 36,87°“, „20 °C“) – vorher Fehlermeldung „Zeichen ° verstehe ich nicht“
      if (c === '°'){ const st = i; i++; if (s[i] === 'C') i++; t.push({k:'id', v:s.slice(st, i), s:st, e:i}); continue; }
      if (c in SUPD){ let n = ''; const st = i; while (i < s.length && s[i] in SUPD) n += SUPD[s[i++]]; t.push({k:'sup', v:+n, s:st, e:i}); continue; }
      if (isL(c) && c !== "'" && c !== '′'){
        const st = i; while (i < s.length && (isL(s[i]) || (isD(s[i]) && /[_₀-ₜ]/.test(s[i-1])))) i++;
        if (s[i] === '_' ) i++;
        t.push({k:'id', v:s.slice(st, i), s:st, e:i}); continue; }
      const op = {'·':'*','⋅':'*','×':'*','*':'*','/':'/','÷':'/',':':'/','+':'+','-':'-','−':'-','–':'-','^':'^','(':'(',')':')','[':'(',']':')','√':'√','%':'%','‰':'‰','=':'=','≤':'≤','≥':'≥','<':'<','>':'>','≈':'≈','≠':'≠'}[c];
      if (c === '<' && s[i+1] === '=') { t.push({k:'rel', v:'≤', s:i, e:i+2}); i += 2; continue; }
      if (c === '>' && s[i+1] === '=') { t.push({k:'rel', v:'≥', s:i, e:i+2}); i += 2; continue; }
      if (!op) throw new Error(`Zeichen „${c}“ verstehe ich nicht`);
      t.push({k: '=≤≥<>≈≠'.includes(op) ? 'rel' : 'op', v:op, s:i, e:i+1}); i++;
    }
    return t;
  }
  // Ausdruck (ohne Vergleichszeichen) -> Baum
  function parse(toks){
    let i = 0; const peek = () => toks[i];
    const startsPrimary = t => t && (t.k === 'num' || t.k === 'id' || (t.k === 'op' && (t.v === '(' || t.v === '√')));
    function expr(){ let a = term(); while (peek() && peek().k === 'op' && (peek().v === '+' || peek().v === '-')){ const o = toks[i++].v; a = {t:o, a, b:term()}; } return a; }
    function term(){ let a = unary();
      for (;;){ const p = peek();
        if (p && p.k === 'op' && (p.v === '*' || p.v === '/')){ i++; a = {t:p.v, a, b:unary()}; }
        else if (startsPrimary(p)) a = {t:'*', a, b:unary()};
        else return a; } }
    function unary(){ const p = peek(); if (p && p.k === 'op' && (p.v === '-' || p.v === '+')){ i++; const x = unary(); return p.v === '-' ? {t:'neg', a:x} : x; } return power(); }
    function power(){ const b = postfix(); const p = peek(); if (p && p.k === 'op' && p.v === '^'){ i++; return {t:'^', a:b, b:unary()}; } return b; }
    function postfix(){ let a = primary();
      for (;;){ const p = peek();
        if (p && p.k === 'sup'){ i++; a = {t:'^', a, b:{t:'num', v:p.v}}; }
        else if (p && p.k === 'op' && (p.v === '%' || p.v === '‰')){ i++; a = {t:'unit', a, u:p.v}; }
        else if (p && p.k === 'id' && p.v === '°'){ i++; a = {t:'unit', a, u:'°'}; }   // v2.0: Grad gilt auch hinter Größen/Klammern
        else if (p && p.k === 'id' && UNITS.has(p.v) && a.t === 'num' && !startsPrimary(toks[i+1])){ i++; let u = p.v;   // v1.26: „2,5 mm²“ – die ² gehört zur Einheit, nicht zur Zahl
          if (peek() && peek().k === 'sup' && /^(mm|cm|m|km)$/.test(u)){ u += String(peek().v).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]); i++; } a = {t:'unit', a, u}; }
        else return a; } }
    function primary(){
      const p = toks[i++]; if (!p) throw new Error('Formel ist unvollständig');
      if (p.k === 'num') return {t:'num', v:p.v};
      if (p.k === 'op' && p.v === '('){ const x = expr(); const q = toks[i++]; if (!q || q.v !== ')') throw new Error('Klammer fehlt'); return x; }
      if (p.k === 'op' && p.v === '√') return {t:'fn', f:'sqrt', a:postfix()};
      if (p.k === 'id'){
        const low = p.v.toLowerCase();
        if (low in FUN){
          const n = peek();
          if (n && n.k === 'op' && n.v === '(') return {t:'fn', f:low, a:postfix()};
          if (n && n.k === 'id' && !(n.v.toLowerCase() in FUN)){ i++; return {t:'var', n:p.v + ' ' + n.v, s:p.s, e:n.e}; }   // cos φ = Leistungsfaktor
          return {t:'fn', f:low, a:postfix()};
        }
        if (p.v === 'π' || p.v === 'pi') return {t:'num', v:Math.PI, s:p.s, e:p.e, c:true};
        return {t:'var', n:p.v, s:p.s, e:p.e};
      }
      throw new Error(`„${p.v}“ an dieser Stelle verstehe ich nicht`);
    }
    const x = expr(); if (i < toks.length) throw new Error(`„${toks[i].v}“ an dieser Stelle verstehe ich nicht`); return x;
  }
  function vars(n, out = []){ if (!n) return out; if (n.t === 'var'){ if (!out.includes(n.n)) out.push(n.n); } ['a','b'].forEach(k => vars(n[k], out)); return out; }
  function varNodes(n, out = []){ if (!n) return out; if (n.t === 'var') out.push(n); ['a','b'].forEach(k => varNodes(n[k], out)); return out; }
  function ev(n, env){
    switch (n.t){
      case 'num': return n.v;
      case 'var': { const v = env[n.n]; if (v === undefined || v === null || isNaN(v)) throw new Error(`Wert für ${n.n} fehlt`); return v; }
      case '+': return ev(n.a, env) + ev(n.b, env);
      case '-': return ev(n.a, env) - ev(n.b, env);
      case '*': return ev(n.a, env) * ev(n.b, env);
      case '/': { const d = ev(n.b, env); if (d === 0) throw new Error('Division durch 0'); return ev(n.a, env) / d; }
      case '^': return Math.pow(ev(n.a, env), ev(n.b, env));
      case 'neg': return -ev(n.a, env);
      case 'unit': { const v = ev(n.a, env); if (n.u === '%' && n.a.t !== 'num') return v / 100;
        // v1.26: Vorsilbe in der Formel selbst umrechnen („230 V / 1,5 kΩ“ = 0,153 A statt 153 A). Längen (mm, cm, km) bleiben.
        const g = unitParts(n.u); if (!g || !g.p || g.b === 'm') return v; return g.p < 0 ? v / Math.pow(10, -g.p) : v * Math.pow(10, g.p); }
      case 'fn': return FUN[n.f](ev(n.a, env));
    }
  }
  // v1.25: sehr kleine Ergebnisse (unter 0,1) mit 3 gültigen Ziffern, sonst würde z. B. 0,0230 A als „0,02“ erscheinen
  const fmt = v => !isFinite(v) ? '–' : (v !== 0 && Math.abs(v) < 0.1 ? v.toLocaleString('de-DE', {maximumSignificantDigits:3, useGrouping:false})
    : v.toLocaleString('de-DE', {minimumFractionDigits:2, maximumFractionDigits:2, useGrouping:false}));
  // Zahl aus einem Eingabefeld (darf selbst eine kleine Rechnung sein, z. B. 2·10)
  function plainNum(str){ str = (str || '').trim(); if (!str) return NaN; try { const n = parse(lex(str)); if (vars(n).length) return NaN; return ev(n, {}); } catch(e){ return NaN; } }
  // Eingabe in Zahl und Einheit zerlegen: „6,69V“ -> {v:6.69, unit:'V'}, „56 m/(Ω·mm²)“ -> {v:56, unit:'m/(Ω·mm²)'}
  function split(str){
    str = (str || '').trim(); if (!str) return {v:NaN, unit:''};
    const m = str.match(/^([^\p{L}°%‰]*?[0-9)²³])\s*([\p{L}°%‰][\s\S]*)$/u);
    if (m && !/^(π|pi\b)/i.test(m[2]) && !/^[a-z]+\s*\(/i.test(m[2]) && !(m[2].split(/[\s(]/)[0].toLowerCase() in FUN)){
      const v = plainNum(m[1]); if (isFinite(v)) return {v, unit: m[2].trim()};
    }
    return {v: plainNum(str), unit:''};
  }
  const num = str => split(str).v;
  // Formel in Seiten zerlegen
  function analyse(text){
    const toks = lex(text), sides = [], rels = []; let cur = [];
    for (const t of toks){ if (t.k === 'rel'){ sides.push(cur); rels.push(t.v); cur = []; } else cur.push(t); }
    sides.push(cur);
    if (sides.some(s => !s.length)) throw new Error('Vor oder nach einem =, ≤ oder ≥ fehlt etwas');
    const trees = sides.map(parse);
    const s0 = sides[0], name = rels[0] !== '=' ? null : s0.length === 1 && s0[0].k === 'id' ? s0[0].v   // „ΔU = …“
      : s0.length === 2 && s0[0].k === 'id' && s0[1].k === 'sup' ? text.slice(s0[0].s, s0[1].e) : null;   // v1.26: „c² = a² + b²“ rechnet c² aus
    const calcTrees = name ? trees.slice(1) : trees;
    const all = []; calcTrees.forEach(t => vars(t, all));
    return {text, toks, sides, rels, trees, name, vars: all};
  }
  function compute(A, env){
    const res = A.trees.map((t, k) => (A.name && k === 0) ? null : (() => { try { return {v: ev(t, env)}; } catch(e){ return {err: e.message}; } })());
    let check = null;
    A.rels.forEach((r, k) => { const L = res[k], R = res[k+1]; if (!L || !R || L.err || R.err || r === '=') return;
      const a = L.v, b = R.v, ok = r === '≤' ? a <= b + 1e-12 : r === '≥' ? a >= b - 1e-12 : r === '<' ? a < b : r === '>' ? a > b : r === '≈' ? Math.abs(a-b) <= 0.01*Math.max(Math.abs(a),Math.abs(b)) : a !== b;
      check = {ok, text: `${fmt(a)} ${r} ${fmt(b)}`}; });
    return {res, check};
  }
  // Formel mit eingesetzten Werten, z. B. „ΔU = (2 · 20 · 16 · 0,8) / (56 · 2,5)“
  // units: optional {Größe: 'V'} – die beim Wert eingetragene Einheit erscheint mit im Rechenweg („230 V · 16 A“)
  function substituted(A, env, units = {}){
    const t = A.text, nodes = []; A.trees.forEach((tr, k) => { if (!(A.name && k === 0)) varNodes(tr, nodes); });
    nodes.sort((x, y) => y.s - x.s); let s = t;
    for (const n of nodes){ const v = env[n.n]; if (v === undefined || isNaN(v)) continue; const prev = s[n.s-1] || ' ', next = s[n.e] || ' ', u = units[n.n] || '';
      const txt = fmtVal(v) + (u ? ' ' + u : '');
      const wrap = v < 0 || /[0-9\p{L})]/u.test(prev) || /[0-9\p{L}(²³⁰-⁹^]/u.test(next) && (v < 0 || u); s = s.slice(0, n.s) + (wrap ? '(' + txt + ')' : txt) + s.slice(n.e); }
    return s;
  }
  // v1.25: ohne Exponent-Schreibweise („0,00001“ statt „1e-5“)
  const fmtVal = v => { const r = +(+v).toPrecision(10); return !isFinite(r) || Math.abs(r) >= 1e21 ? String(r).replace('.', ',') : r.toLocaleString('de-DE', {useGrouping:false, maximumFractionDigits:20}); };
  /* v1.25: Vorsilben umrechnen (p n µ/u m c k M G). „10 µF“ -> 0,00001 F.
     Umgerechnet wird nur bei bekannten Grundeinheiten. Meter (mm, cm, km) nur, wenn die Größe eine Längen-Einheit hat
     (l in m, d/r in mm) – so bleibt z. B. „mm²“ beim Querschnitt unangetastet. */
  const PFX = {p:-12, n:-9, 'µ':-6, 'μ':-6, u:-6, m:-3, c:-2, k:3, M:6, G:9};
  const PBASE = ['V','A','Ω','W','VA','var','Hz','F','H','s','Wh','J','N','S','m'];
  function unitParts(u){
    if (!u) return null; u = u.replace(/Ohm$/i, 'Ω');
    if (PBASE.includes(u)) return {p:0, b:u, u};
    const c = u[0], r = u.slice(1);
    if (c in PFX && PBASE.includes(r) && (c !== 'c' || r === 'm')) return {p:PFX[c], b:r, u};
    return null;
  }
  const SUPX = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻'};
  function value(str, defU){
    const s = split(str), out = {v:s.v, unit:s.unit, conv:null};
    if (!isFinite(s.v) || !s.unit) return out;
    // v3.29: „89 %“ als Wert (z. B. Wirkungsgrad η) = 0,89 – außer die Größe selbst wird in % angegeben (Δu)
    const pm = {'%': 100, '‰': 1000}[s.unit];
    if (pm){ if (defU === s.unit) return out; out.v = s.v / pm; out.unit = '';
      out.conv = {from: s.unit, to: '', e: 0, text: `${fmtVal(s.v)} ${s.unit} = ${fmtVal(s.v)} / ${pm} = ${fmtVal(out.v)}`}; return out; }
    const g = unitParts(s.unit); if (!g) return out;
    const d = unitParts(defU);
    const tgt = d && d.b === g.b ? d : (g.b === 'm' ? null : {p:0, b:g.b, u:g.b});
    if (!tgt || tgt.p === g.p) return out;
    const e = g.p - tgt.p, v = e < 0 ? s.v / Math.pow(10, -e) : s.v * Math.pow(10, e);
    out.v = v; out.unit = tgt.u;
    out.conv = {from: s.unit, to: tgt.u, e, text: `${fmtVal(s.v)} ${s.unit} = ${fmtVal(s.v)} · 10${String(e).replace(/./g, ch => SUPX[ch])} ${tgt.u} = ${fmtVal(v)} ${tgt.u}`};
    return out;
  }
  return {analyse, compute, substituted, fmt, num, split, fmtVal, value};
})();

// v1.24: Standard-Einheiten bekannter Größen. Wird nur eine Zahl eingetragen, erscheint diese Einheit im Rechenweg.
// „A“ als Größe ist immer die Fläche (Ampere steht nur als Einheit hinter einer Zahl). „K“ wird wie κ behandelt.
const DEF_UNITS = {U:'V', 'ΔU':'V', 'Δu':'%', I:'A', R:'Ω', Z:'Ω', X:'Ω', Xc:'Ω', 'Xₗ':'Ω', XL:'Ω', XC:'Ω', P:'W', S:'VA', Q:'var',
  f:'Hz', T:'s', t:'s', C:'F', L:'H', l:'m', A:'mm²', q:'mm²', r:'mm', d:'mm', 'κ':'m/(Ω·mm²)', K:'m/(Ω·mm²)', kappa:'m/(Ω·mm²)',
  'ρ':'Ω·mm²/m', rho:'Ω·mm²/m', 'φ':'°', 'cos φ':''};
// Formeln, in denen die Größen keine feste Einheit haben (Pythagoras, Platzhalter)
const NO_UNITS = ['c² = a² + b²', 'c = √(a² + b²)', '(Zähler)/(Nenner)', '√(x)'];
function defUnit(name, formula){
  if (!name || (formula && NO_UNITS.includes(formula.trim()))) return '';
  if (name in DEF_UNITS) return DEF_UNITS[name];
  const base = name.replace(/[_₀-ₜ0-9'′]+$/u, '');   // Uₙ, U₀, Iₐ, Zₛ, R1 -> U, I, Z, R
  return base !== name && base in DEF_UNITS ? DEF_UNITS[base] : '';
}
const CALC_ENV = {};
// Formeltext live ausrechnen. Ein früher angehängtes Ergebnis („… = 3,66 V“) wird erkannt und ersetzt.
function liveCalc(text){
  text = (text || '').split('\n')[0].trim(); if (!text) return null;
  if (/[→✓✗]/.test(text)) return null;   // v1.26: fertiger Rechenweg – nichts mehr zu rechnen (sonst Fehlermeldung „Zeichen → …“)
  let base = text, unit = '', hadRes = false, eqEnd = false;
  if (/=\s*$/.test(text)){ base = text.replace(/\s*=\s*$/, ''); eqEnd = true; if (!base) return null; }
  const m = text.match(/^(.*\S)\s*=\s*-?[\d.,]+\s*([^=\d()·*/+\-−^√≤≥<>]*)$/);
  if (m){ try { const B = CALC.analyse(m[1]); if (B.trees.some(t => t.t !== 'num' && t.t !== 'var')){ base = m[1]; unit = m[2].trim(); hadRes = true; } } catch(e){} }
  let A; try { A = CALC.analyse(base); } catch(e){ return {kind:'err', msg:e.message}; }
  if (!hadRes && !unit && A.name) unit = defUnit(A.name, base);   // v1.24: „ΔU = …“ bekommt automatisch V
  const target = A.trees[A.trees.length-1];
  if (!A.rels.some(r => r !== '=') && (target.t === 'num' || target.t === 'var')) return null;   // nichts zu rechnen
  const env = {}; A.vars.forEach(v => env[v] = CALC.value(CALC_ENV[v], defUnit(v, base)).v);   // v1.25: mit Vorsilben-Umrechnung
  const missing = A.vars.filter(v => isNaN(env[v]));
  const r = missing.length ? null : CALC.compute(A, env);
  const bad = r && r.res.find(x => x && x.err);
  return {A, base, unit, hadRes, missing, append: !!(A.name || eqEnd || hadRes), err: bad ? bad.err : null, check: r && r.check, value: r && !bad && !r.check ? [...r.res].reverse().find(x => x).v : null};
}
function applyLiveCalc(a){
  const L = liveCalc(a.text); if (!L || L.kind === 'err' || !L.append || L.value === null || L.value === undefined) return;
  const lines = a.text.split('\n'); lines[0] = L.base + ' = ' + CALC.fmt(L.value) + (L.unit ? ' ' + L.unit : '');
  a.text = lines.join('\n');
}
function updateCalcChip(){
  if (!editing || editing.cell) return; const a = pageById(editing.pid)?.annots[editing.i]; if (!a) return;
  let chip = editing.chip;
  if (!a.math){ if (chip){ chip.remove(); editing.chip = null; } return; }
  const L = liveCalc(editing.ta.value);
  if (!L){ if (chip) chip.style.display = 'none'; return; }
  if (!chip){ chip = editing.chip = document.createElement('div'); chip.className = 'calcChip'; pageEls.get(editing.pid).div.append(chip);
    chip.addEventListener('mousedown', e => { if (!e.target.matches('input')) e.preventDefault(); });
    chip.addEventListener('focusout', () => setTimeout(() => { if (editing && editing.chip === chip && !chip.contains(document.activeElement) && document.activeElement !== editing.ta) commitEdit(); }, 120)); }
  chip.style.display = '';
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  let head;
  if (L.kind === 'err') head = `<span class="mut">Rechner: ${esc(L.msg)}</span>`;
  else if (L.err) head = `<span class="no">${esc(L.err)}</span>`;
  else if (L.check) head = `${esc(L.check.text)} <span class="${L.check.ok ? 'ok' : 'no'}">${L.check.ok ? '✓ erfüllt' : '✗ nicht erfüllt'}</span>`;
  else if (L.value !== null && L.value !== undefined) head = `<span class="res">= ${esc(CALC.fmt(L.value) + (L.unit ? ' ' + L.unit : ''))}</span> <span class="mut">${L.append ? 'wird beim Fertigstellen angehängt' : 'mit „=“ am Ende wird es angehängt'}</span>`;
  else head = `<span class="mut">Werte eintragen, dann wird gerechnet:</span>`;
  // Felder nur neu bauen, wenn sich die Größen geändert haben (sonst verliert man beim Tippen den Fokus)
  const key = L.A ? L.A.vars.join('|') : '';
  if (chip.dataset.key !== key || !chip.querySelector('.head')){
    chip.dataset.key = key; chip.innerHTML = '<div class="head"></div>';
    if (L.A && L.A.vars.length){
      const box = document.createElement('div'); box.className = 'vars';
      for (const v of L.A.vars){ const lab = document.createElement('label'); lab.textContent = v + ' ='; const inp = document.createElement('input');
        const du = defUnit(v, L.base); inp.value = CALC_ENV[v] ?? ''; inp.placeholder = du ? 'Wert in ' + du : 'Wert';
        inp.oninput = () => { CALC_ENV[v] = inp.value; updateCalcChip(); };
        inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Tab' && !e.shiftKey){ e.preventDefault(); const all = [...box.querySelectorAll('input')], k = all.indexOf(inp); (all[k+1] || editing.ta).focus(); } if (e.key === 'Escape'){ e.preventDefault(); commitEdit(); } };
        lab.append(inp); box.append(lab); }
      chip.append(box);
    }
  }
  chip.querySelector('.head').innerHTML = head;
  const ta = editing.ta; chip.style.left = ta.style.left; chip.style.top = (parseFloat(ta.style.top) + ta.offsetHeight + 4) + 'px';
}
const FORMULAS = ['(Zähler)/(Nenner)', '√(x)', 'U = R · I', 'P = U · I', 'P = U · I · cos φ', 'P = √3 · U · I · cos φ', 'I = U / R', 'R = ρ · l / A',
  // v1.25: Spannungsfall getrennt nach Netzart. pre = Vorbelegung leerer Rechner-Felder.
  {name:'Spannungsfall DC/Wechselstrom', f:'ΔU = (2 · l · I · cos φ) / (κ · A)'},
  {name:'Spannungsfall Drehstrom', f:'ΔU = (√3 · l · I · cos φ) / (κ · A)'},
  {name:'Spannungsfall Drehstrom in %', f:'Δu = (√3 · l · I · cos φ) / (κ · A · Uₙ) · 100 %', pre:{'Uₙ':'400'}},
  {name:'Spannungsfall in %', f:'Δu = ΔU / Uₙ · 100 %'},'Zₛ ≤ U₀ / Iₐ', 'Rₐ · Iₐ ≤ 50 V', 'A = π · r²', 'A = π · d² / 4', 'c² = a² + b²', 'c = √(a² + b²)', 'Xc = 1 / (2π · f · C)', 'Xₗ = 2π · f · L', 'Z = √(R² + X²)', 'f = 1 / T'];
function insertText(str){
  const ta = editing && editing.ta;
  if (!ta){ msg('Bitte zuerst in ein Textfeld klicken (Text bearbeiten, Text hinzufügen oder Tabellenzelle), dann das Zeichen wählen.'); return false; }
  ta.focus(); ta.setRangeText(str, ta.selectionStart, ta.selectionEnd, 'end');
  ta.dispatchEvent(new Event('input')); return true;
}
function convertSel(map, unmap, label){
  const ta = editing && editing.ta; if (!ta){ msg(`${label}: Bitte zuerst in ein Textfeld klicken und Zeichen markieren.`); return; }
  let a = ta.selectionStart, b = ta.selectionEnd;
  if (a === b){ msg(`${label}: Zeichen markieren (z. B. die 2 in „mm2“), dann den Knopf drücken. Oder ^2 bzw. _2 tippen.`); return; }
  const src = ta.value.slice(a, b), chars = [...src];
  const allConverted = chars.every(c => unmap[c] || c === ' ');
  let missing = new Set();
  let out = chars.map(c => allConverted ? (unmap[c] || c) : (map[c] || (unmap[c] || UNSUP[c] || UNSUB[c] ? map[UNSUP[c] || UNSUB[c]] || c : (c === ' ' ? c : (missing.add(c), c))))).join('');
  // v1.27: Formelfeld – gibt es kein Unicode-Zeichen (z. B. „b“), dann Formel-Schreibweise U_b bzw. x^(ab): wird echt tief/hoch gesetzt
  if (missing.size && !allConverted){ const raw = chars.map(c => UNSUP[c] || UNSUB[c] || c).join(''), op = map === SUP ? '^' : '_';
    out = op + (/^[\p{L}\p{N}]+$/u.test(raw) ? raw : '(' + raw + ')'); missing = new Set(); }
  ta.setRangeText(out, a, b, 'select'); ta.dispatchEvent(new Event('input')); ta.focus();
  if (missing.size) msg(`${label}: Für „${[...missing].join(' ')}“ gibt es kein ${label === 'Hochstellen' ? 'hochgestelltes' : 'tiefgestelltes'} Zeichen, sie bleiben normal.`);
  else msg(allConverted ? `${label} aufgehoben.` : `${label}: fertig.`);
}
// v1.27: Hoch-/Tiefstellen als echte Formatierung (Text und Tabellenzellen). kind: 'p' = hoch, 'b' = tief.
// Mit Markierung: Markierung umschalten. Ohne Markierung: ab jetzt hoch/tief tippen (nochmal = aus).
function scriptSel(kind){
  const label = kind === 'p' ? 'Hochstellen' : 'Tiefstellen', ta = editing && editing.ta;
  if (!ta){ msg(`${label}: Bitte zuerst in ein Textfeld oder eine Tabellenzelle klicken und Zeichen markieren.`); return; }
  const a = pageById(editing.pid)?.annots[editing.i]; if (!a) return;
  if (!editing.cell && a.math) return convertSel(kind === 'p' ? SUP : SUB, kind === 'p' ? UNSUP : UNSUB, label);
  const s0 = ta.selectionStart, s1 = ta.selectionEnd;
  if (s0 === s1){
    editing.typeScr = editing.typeScr === kind ? null : kind; scrUi(); ta.focus();
    msg(editing.typeScr ? `${label} an: Was du jetzt tippst, wird ${kind === 'p' ? 'hochgestellt' : 'tiefgestellt'}. Nochmal klicken = wieder normal.` : `${label} aus: wieder normal tippen.`);
    return;
  }
  const old = ta.value, cur = editing.cell ? cellScr(a, editing.cell[0], editing.cell[1]) : a.scr;
  const A = Array.from({length: old.length}, (_, k) => (cur && cur[k]) || null);
  // Unicode-Hoch/Tiefzeichen (₁, ², ⁿ …) in der Markierung werden zu normalen Zeichen mit Formatierung
  let out = '', os = [];
  for (let k = s0; k < s1; k++){ const c = old[k];
    if (UNSUB[c]){ out += UNSUB[c]; os.push('b'); } else if (UNSUP[c]){ out += UNSUP[c]; os.push('p'); } else { out += c; os.push(A[k]); } }
  const all = os.every((s, k) => s === kind || /\s/.test(out[k])), nv = all ? null : kind;
  os = os.map((s, k) => out[k] === '\n' ? null : nv);
  ta.setRangeText(out, s0, s1, 'select');
  const ns = A.slice(0, s0).concat(os, A.slice(s1));
  if (editing.cell){ a.cells[editing.cell[0]][editing.cell[1]] = ta.value; setCellScr(a, editing.cell[0], editing.cell[1], ns); }
  else { a.text = ta.value; a.scr = normScr(ns, ta.value.length); if (!a.scr) delete a.scr; }
  ta.dispatchEvent(new Event('input')); ta.focus();   // Text ist schon übernommen -> nur neu zeichnen
  msg(all ? `${label} aufgehoben.` : `${label}: fertig (echte Formatierung, auch in der gespeicherten PDF).`);
}
function scrUi(){ const k = editing && editing.typeScr; $('#pSup').classList.toggle('on', k === 'p'); $('#pSub').classList.toggle('on', k === 'b'); }
// Formel-Kürzel beim Tippen (nur unmittelbar vor dem Cursor)
function autoFormula(ta){
  const pos = ta.selectionStart; if (pos !== ta.selectionEnd) return;
  const before = ta.value.slice(0, pos); let m, rep = null, len = 0;
  // v1.27: In Text und Tabellen setzen _x und ^x das Zeichen echt tief/hoch – für JEDEN Buchstaben und jede Ziffer (U_b → U mit tiefem b)
  if (ta._rich && (m = before.match(/(\S)([_^])([\p{L}\p{N}+\-−=()'*,.])$/u)) && (m[2] === '^' || /[\p{L}\p{N})\]]/u.test(m[1]))){
    ta.setRangeText(m[3], pos - 2, pos, 'end'); ta._mark = {at: pos - 2, s: m[2] === '^' ? 'p' : 'b'}; return; }
  if ((m = before.match(/\^([0-9+\-=()ni])$/))) { rep = SUP[m[1]]; len = 2; }
  else if ((m = before.match(/_([0-9+\-=()aeoxnkmpst])$/)) && /[A-Za-zΑ-ωµ0-9)₀-₉]_.$/.test(before)) { rep = SUB[m[1]]; len = 2; }
  else if ((m = before.match(/\\([A-Za-z]+)[ \u00a0(]$/)) && GREEK[m[1]]) { rep = GREEK[m[1]] + before.slice(-1); len = m[0].length; }
  else if (/<=$/.test(before)) { rep = '≤'; len = 2; }
  else if (/>=$/.test(before)) { rep = '≥'; len = 2; }
  else if (/!=$/.test(before)) { rep = '≠'; len = 2; }
  else if (/~=$/.test(before)) { rep = '≈'; len = 2; }
  else if (/\+-$/.test(before)) { rep = '±'; len = 2; }
  else if (/->$/.test(before)) { rep = '→'; len = 2; }
  else if (/=>$/.test(before)) { rep = '⇒'; len = 2; }
  else if ((m = before.match(/([0-9)²³]) ?\*$/))) { rep = (before.endsWith(' *') ? ' ' : '') + '·'; len = before.endsWith(' *') ? 2 : 1; }
  if (rep === null || rep === undefined) return;
  ta.setRangeText(rep, pos - len, pos, 'end');
}
function enhanceEditor(ta){
  ta.addEventListener('input', ev => { if (ev.isTrusted && ev.inputType && ev.inputType.startsWith('insert')) autoFormula(ta); });
  ta.addEventListener('keydown', ev => {
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && (ev.key === '+' || ev.key === '*' || ev.code === 'BracketRight' || ev.code === 'NumpadAdd')){ ev.preventDefault(); scriptSel('p'); }
    else if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && (ev.key === '#' || ev.key === '=')){ ev.preventDefault(); scriptSel('b'); }
  });
}
(function charPanel(){
  const tabs = $('#cpTabs'), body = $('#cpBody'); let cur = 'Elektro';
  const keep = b => b.addEventListener('mousedown', e => e.preventDefault());   // Fokus im Textfeld behalten
  function show(name){
    cur = name; tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.set === name));   // v3.0: dataset statt Beschriftung (wird übersetzt)
    body.innerHTML = '';
    const box = document.createElement('div'); box.className = 'grid'; body.append(box);
    for (const c of CHARSETS[name]){ const b = document.createElement('button'); b.textContent = c; b.title = `„${c}“ einfügen (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')})`; keep(b); b.onclick = () => insertChar(c); box.append(b); }
  }
  /* v2.0: Sonderzeichen auch in die Felder des Rechners (Formel, Werte, Einheit) und die Rechenfelder auf der Seite.
     Ziel = Feld mit dem Cursor; sonst das zuletzt benutzte Feld; sonst das Textfeld auf der Seite; sonst (Zeichenleiste im Rechner) die Formel. */
  let lastField = null;
  function isCharField(el){
    if (!el || !el.isConnected || !el.matches) return false;
    if (el.matches('textarea.editor')) return !!(editing && editing.ta === el);
    return el.matches('#formPanel .calc input, .calcChip input') && el.getClientRects().length > 0;   // nur sichtbare Felder
  }
  ['focusin', 'pointerdown', 'input', 'keyup'].forEach(t => document.addEventListener(t, e => { if (isCharField(e.target)) lastField = e.target; }, true));
  function insertInField(el, str){
    if (el.matches('textarea.editor')) return insertText(str);
    const len = el.value.length, s = Math.min(el.selectionStart ?? len, len), en = Math.min(el.selectionEnd ?? s, len);
    el.focus(); el.setRangeText(str, s, en, 'end'); el.dispatchEvent(new Event('input', {bubbles:true})); return true;
  }
  function insertChar(str, fallback){
    const act = document.activeElement;
    if (isCharField(act)) return insertInField(act, str);
    if (isCharField(lastField)) return insertInField(lastField, str);
    if (editing && editing.ta) return insertText(str);
    if (fallback && isCharField(fallback)) return insertInField(fallback, str);
    return insertText(str);   // zeigt den Hinweis „Bitte zuerst in ein Textfeld klicken …“
  }
  // Zeichenleiste im Formel-Fenster: häufige Zeichen + „mehr“ (alle Gruppen des Sonderzeichen-Fensters)
  (function fpChars(){
    const box = $('#fpChars'), quick = box.querySelector('.quick'), more = box.querySelector('.morebox'), mTabs = more.querySelector('.tabs'), mGrid = more.querySelector('.grid');
    const mk = (c, cls) => { const b = document.createElement('button'); b.textContent = c; if (cls) b.className = cls; keep(b); return b; };
    for (const c of 'Ω µ · × ÷ √ π ² ³ Δ φ κ ρ η ≤ ≥ ≈ ₀ ₙ °'.split(' ')){ const b = mk(c); b.title = `„${c}“ an der Cursorstelle einfügen`; b.onclick = () => insertChar(c, $('#cExpr')); quick.append(b); }
    const tog = mk('mehr ▾', 'more'); tog.title = 'Alle Sonderzeichen (Elektro, Hoch/Tief, Griechisch, Mathe, Pfeile) ein-/ausklappen'; quick.append(tog);
    let curSet = 'Elektro';
    const showSet = n => { curSet = n; mTabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.set === n)); mGrid.innerHTML = '';
      for (const c of CHARSETS[n]){ const b = mk(c); b.title = `„${c}“ einfügen`; b.onclick = () => insertChar(c, $('#cExpr')); mGrid.append(b); } };
    for (const n of Object.keys(CHARSETS)){ const b = mk(n); b.dataset.set = n; b.onclick = () => { showSet(n); try { localStorage.setItem('pw-fpchars-set', n); } catch(e){} }; mTabs.append(b); }
    const setOpen = o => { more.hidden = !o; tog.textContent = o ? 'weniger ▴' : 'mehr ▾'; try { localStorage.setItem('pw-fpchars', o ? '1' : '0'); } catch(e){} };
    tog.onclick = () => setOpen(more.hidden);
    try { const n = localStorage.getItem('pw-fpchars-set'); if (n && CHARSETS[n]) curSet = n; setOpen(localStorage.getItem('pw-fpchars') === '1'); } catch(e){ setOpen(false); }
    showSet(curSet);
  })();
  for (const n of Object.keys(CHARSETS)){ const b = document.createElement('button'); b.textContent = n; b.dataset.set = n; keep(b); b.onclick = () => show(n); tabs.append(b); }
  show(cur);
  keep($('#pChars')); keep($('#pSup')); keep($('#pSub')); keep($('#pList')); $('#pList').onclick = () => toggleList('dot'); keep($('#pNum')); $('#pNum').onclick = () => toggleList('num'); keep($('#pUnder')); keep($('#cpClose'));
  $('#pChars').onclick = () => { const o = $('#charPanel').classList.toggle('open'); $('#pChars').classList.toggle('on', o); };
  $('#cpClose').onclick = () => { $('#charPanel').classList.remove('open'); $('#pChars').classList.remove('on'); };
  $('#pSup').onclick = () => scriptSel('p');
  const fl = $('#fpList');
  for (const item of FORMULAS){ const f = typeof item === 'string' ? item : item.f, b = document.createElement('button'); b.textContent = f; keep(b);
    if (item.name){ const sm = document.createElement('small'); sm.textContent = item.name; b.prepend(sm); b.title = item.name + (item.pre ? ' – vorbelegt: ' + Object.entries(item.pre).map(([k, v]) => `${k} = ${v} ${defUnit(k, f)}`.trim()).join(', ') : ''); }
    b.onclick = () => {
      if (item.pre) for (const [k, v] of Object.entries(item.pre)) if (!String(calcEnv[k] ?? '').trim()) calcEnv[k] = v;
      cE.value = f; calcBuild();
      if (editing && !editing.cell){ insertText(f); return; }
      pendingFormula = f; fl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      if (tool !== 'formula') setTool('formula'); msg(`Formel „${f}“: jetzt auf die Seite klicken, wo sie hin soll.`); };
    fl.append(b); }
  // Rechner
  const calcEnv = CALC_ENV; let calcA = null, calcOut = null;
  const cE = $('#cExpr'), cV = $('#cVars'), cR = $('#cRes');
  const esc = t => t.replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  function calcBuild(){
    calcA = null; cV.innerHTML = '';
    const t = cE.value.trim(); if (!t){ calcShow(); return; }
    try { calcA = CALC.analyse(t); } catch(e){ cR.innerHTML = `<span class="err">${esc(e.message)}</span>`; calcOut = null; return; }
    for (const v of calcA.vars){
      const lab = document.createElement('label'); lab.textContent = v + ' ='; const inp = document.createElement('input');
      const du = defUnit(v, t), us = document.createElement('span'); us.className = 'du'; us.textContent = du;
      us.title = du ? `Standard-Einheit für ${v}. Nur die Zahl eintragen – „${du}“ wird im Rechenweg ergänzt. Andere Einheit? Einfach mit eintippen.` : '';
      const mark = () => { const p = CALC.value(inp.value, du);   // v1.25: umgerechneten Wert neben dem Feld zeigen
        us.textContent = p.conv ? '= ' + CALC.fmtVal(p.v) + ' ' + p.unit : du;
        us.title = p.conv ? `Vorsilbe umgerechnet: ${p.conv.text}. Gerechnet wird mit ${CALC.fmtVal(p.v)} ${p.unit}.` : (du ? `Standard-Einheit für ${v}. Nur die Zahl eintragen – „${du}“ wird im Rechenweg ergänzt. Andere Einheit oder Vorsilbe (z. B. µF, kΩ, mA)? Einfach mit eintippen.` : '');
        us.classList.toggle('off', !p.conv && !!(du && p.unit)); };
      inp.value = calcEnv[v] !== undefined ? calcEnv[v] : ''; inp.placeholder = du ? 'Wert in ' + du : 'Wert'; inp.dataset.v = v; mark();
      inp.oninput = () => { calcEnv[v] = inp.value; mark(); calcShow(); };
      inp.onkeydown = e => { if (e.key === 'Enter'){ const all = [...cV.querySelectorAll('input')], k = all.indexOf(inp); (all[k+1] || $('#cUnit')).focus(); } };
      lab.onclick = () => inp.focus(); cV.append(lab, inp, us);
    }
    // v1.24: Ergebnis-Einheit vorbelegen. Eine von Hand eingetragene Einheit bleibt, bis die Formel eine andere Größe ausrechnet.
    const cU = $('#cUnit'), nm = calcA.name || '';
    if (cU.dataset.for === '__keep__') cU.dataset.for = nm;   // eigene Formel mit gespeicherter Einheit
    if (!cU.value.trim() || cU.dataset.auto === '1' || cU.dataset.for !== nm){ cU.value = defUnit(calcA.name, t); cU.dataset.auto = '1'; }
    cU.dataset.for = nm;
    calcShow();
  }
  function calcShow(){
    calcOut = null; if (!calcA){ cR.innerHTML = '<span style="color:var(--mut);font-size:13px">Vorlage oben anklicken oder Formel eintippen, dann Werte eintragen.</span>'; return; }
    // v1.25: Vorsilben (µF, kΩ, mA …) werden umgerechnet; gerechnet wird mit dem umgerechneten Wert
    const env = {}, units = {}; calcA.vars.forEach(v => { const du = defUnit(v, calcA.text), p = CALC.value(calcEnv[v], du); env[v] = p.v; units[v] = p.unit || du; });
    // v3.29: keine „mit …“-Zeile mehr (Umrechnung steht nur noch neben dem Wertefeld und im Tooltip)
    const convHtml = '', convWay = '';
    const missing = calcA.vars.filter(v => isNaN(env[v]));
    if (missing.length){ cR.innerHTML = `<span class="err">Noch eintragen: ${esc(missing.join(', '))}</span>`; return; }
    const {res, check} = CALC.compute(calcA, env), unit = $('#cUnit').value.trim(), u = unit ? ' ' + unit : '';
    const bad = res.find(r => r && r.err); if (bad){ cR.innerHTML = `<span class="err">${esc(bad.err)}</span>`; return; }
    const last = [...res].reverse().find(r => r);
    const val = CALC.fmt(last.v);
    if (check){
      cR.innerHTML = `${esc(check.text)} → <span class="${check.ok ? 'ok' : 'no'}">${check.ok ? '✓ erfüllt' : '✗ nicht erfüllt'}</span>${convHtml}`;
      calcOut = {short: `${check.text} ${check.ok ? '✓' : '✗'}`, way: `${calcA.text} → ${CALC.substituted(calcA, env, units)} → ${check.text} ${check.ok ? '✓' : '✗'}${convWay}`, add: ` → ${check.text} ${check.ok ? '✓' : '✗'}`};
    } else {
      const first = calcA.toks.find(t => t.k === 'rel'), lhs = calcA.name || '', rhs = calcA.name ? calcA.text.slice(first.e).trim() : calcA.text;
      const sub = CALC.substituted(calcA, env, units), subR = calcA.name ? sub.slice(sub.search(/=/) + 1).trim() : sub;
      cR.innerHTML = `<b>${esc(lhs ? lhs + ' = ' : '')}${esc(val + u)}</b>${convHtml}`;
      calcOut = {short: (lhs ? lhs + ' = ' : '') + val + u, way: (lhs ? lhs + ' = ' : '') + rhs + (subR !== rhs ? ' = ' + subR : '') + ' = ' + val + u + convWay, add: ' = ' + val + u};
    }
  }
  cE.oninput = calcBuild; $('#cUnit').oninput = () => { $('#cUnit').dataset.auto = $('#cUnit').value.trim() ? '' : '1'; calcShow(); };
  const calcInsert = way => {
    if (!calcOut){ msg('Rechner: erst alle Werte eintragen.'); return; }
    if (editing && !editing.cell){ insertText(way ? ' = ' + calcOut.way.replace(/^.*?=\s*/, '') : calcOut.add); return; }
    pendingFormula = way ? calcOut.way : calcOut.short; $$('#fpList button').forEach(x => x.classList.remove('on'));
    if (tool !== 'formula') setTool('formula'); msg(`„${pendingFormula}“: jetzt auf die Seite klicken, wo es hin soll.`);
  };
  keep($('#cIns')); keep($('#cWay')); keep($('#cTake'));
  $('#cIns').onclick = () => calcInsert(false); $('#cWay').onclick = () => calcInsert(true);
  $('#cTake').onclick = () => {
    const t = editing && !editing.cell ? editing.ta.value : (selAnn && pageById(selAnn.pid)?.annots[selAnn.i]?.text);
    if (!t){ msg('Rechner: erst ein Formelfeld anklicken oder bearbeiten.'); return; }
    cE.value = t.split('\n')[0]; calcBuild();
  };
  // Eigene Formeln: Datenbank-Datei „eigene-formeln.json“ auf der Festplatte (File System Access API).
  // Der Browser-Speicher (localStorage) ist nur Zwischenspeicher. Alles bleibt auf diesem PC.
  const MINE_KEY = 'pdfwerkstatt.formeln', DB_NAME = 'eigene-formeln.json';
  let dbHandle = null, dbState = 'none';   // none | ok | locked | error
  const fsOK = !!(window.showSaveFilePicker && window.showOpenFilePicker && window.indexedDB);
  const loadMine = () => { try { const v = JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch(e){ return []; } };
  const cacheMine = list => { try { localStorage.setItem(MINE_KEY, JSON.stringify(list)); } catch(e){} };
  const clean = list => (Array.isArray(list) ? list : []).filter(m => m && typeof m.f === 'string' && m.f.trim()).map(m => ({f: m.f.trim(), unit: String(m.unit || ''), name: String(m.name || '')}));
  const merge = (a, b) => { const out = a.slice(); for (const m of b) if (!out.some(x => x.f === m.f)) out.push(m); return out; };
  // Datei-Handle im IndexedDB merken, damit die Datenbank beim nächsten Start wieder gefunden wird
  const idb = (mode, fn) => new Promise((res, rej) => { const r = indexedDB.open('pdfwerkstatt', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction('kv', mode), st = tx.objectStore('kv'), q = fn(st); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }; });
  const idbGet = k => idb('readonly', st => st.get(k)), idbSet = (k, v) => idb('readwrite', st => st.put(v, k));
  async function readDb(){
    const txt = await (await dbHandle.getFile()).text(); if (!txt.trim()) return [];
    const j = JSON.parse(txt); return clean(Array.isArray(j) ? j : j.formeln);
  }
  async function writeDb(list){
    const w = await dbHandle.createWritable();
    await w.write(JSON.stringify({programm:'PDF-Werkstatt', inhalt:'eigene Formeln', version:1, gespeichert:new Date().toISOString(), formeln:list}, null, 2));
    await w.close();
  }
  // Liste speichern: Zwischenspeicher + Datenbank-Datei
  async function storeMine(list){
    cacheMine(list);
    if (dbHandle && dbState === 'ok'){ try { await writeDb(list); } catch(e){ console.warn(e); dbState = 'error'; msg('Formel-Datenbank konnte nicht geschrieben werden – Formel ist vorerst nur im Browser gespeichert.'); } }
    renderMine();
  }
  async function useHandle(h, isNew){
    dbHandle = h; dbState = 'ok';
    let fromFile = [];
    if (!isNew){ try { fromFile = await readDb(); } catch(e){ dbState = 'error'; renderMine(); msg('Die gewählte Datei ist keine Formel-Datenbank (JSON).'); return; } }
    const list = merge(fromFile, loadMine());
    try { await idbSet('dbHandle', h); } catch(e){}
    await storeMine(list);
    msg(`Formel-Datenbank „${h.name}“ verbunden – ${list.length} eigene Formel${list.length === 1 ? '' : 'n'}.`);
  }
  async function dbCreate(){
    try { const h = await window.showSaveFilePicker({suggestedName: DB_NAME, startIn: 'documents', types:[{description:'Formel-Datenbank', accept:{'application/json':['.json']}}]}); await useHandle(h, true); } catch(e){ if (e.name !== 'AbortError') msg('Datenbank anlegen nicht möglich: ' + e.message); }
  }
  async function dbOpen(){
    try { const [h] = await window.showOpenFilePicker({startIn: 'documents', types:[{description:'Formel-Datenbank', accept:{'application/json':['.json']}}]}); await useHandle(h, false); } catch(e){ if (e.name !== 'AbortError') msg('Datenbank öffnen nicht möglich: ' + e.message); }
  }
  async function dbUnlock(){
    try { if (await dbHandle.requestPermission({mode:'readwrite'}) === 'granted') await useHandle(dbHandle, false); else msg('Ohne Freigabe kann die Formel-Datenbank nicht gelesen werden.'); } catch(e){ dbState = 'error'; renderMine(); }
  }
  // Ohne File System Access (z. B. Firefox): Datei herunterladen / hochladen
  function dbExport(){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({programm:'PDF-Werkstatt', inhalt:'eigene Formeln', version:1, formeln:loadMine()}, null, 2)], {type:'application/json'})); a.download = DB_NAME; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  function dbImport(){ const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => { try { const j = JSON.parse(await inp.files[0].text()); await storeMine(merge(loadMine(), clean(Array.isArray(j) ? j : j.formeln))); msg('Eigene Formeln eingelesen.'); } catch(e){ msg('Datei ist keine Formel-Datenbank.'); } }; inp.click(); }
  function renderMine(){
    const box = $('#fpMine'), list = loadMine(); box.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'dbbar';
    const btn = (t, title, fn) => { const b = document.createElement('button'); b.textContent = t; b.title = title; keep(b); b.onclick = fn; return b; };
    if (!fsOK){ bar.append('Eigene Formeln: nur Browser-Speicher. ', btn('⬇ Sichern', 'Eigene Formeln als Datei eigene-formeln.json herunterladen', dbExport), btn('⬆ Einlesen', 'eigene-formeln.json einlesen', dbImport)); }
    else if (dbHandle && dbState === 'ok'){ const s0 = document.createElement('span'); s0.innerHTML = `Datenbank: <b>✓ ${dbHandle.name.replace(/[&<>]/g, '')}</b>`; bar.append(s0, btn('Andere…', 'Andere Formel-Datenbank öffnen', dbOpen)); }
    else if (dbHandle && dbState === 'locked'){ const s0 = document.createElement('span'); s0.className = 'warn'; s0.textContent = `Datenbank „${dbHandle.name}“ wartet auf Freigabe`; bar.append(s0, btn('🔓 Freigeben', 'Der Browser fragt einmal, ob PDF-Werkstatt die Datei bearbeiten darf', dbUnlock)); }
    else { const s0 = document.createElement('span'); s0.className = 'warn'; s0.textContent = dbState === 'error' ? 'Datenbank nicht erreichbar.' : 'Noch keine Formel-Datenbank.'; bar.append(s0, btn('📁 Anlegen', 'Neue Datei eigene-formeln.json anlegen (am besten im PDF-Werkstatt-Ordner)', dbCreate), btn('📂 Öffnen', 'Vorhandene eigene-formeln.json öffnen', dbOpen)); }
    box.append(bar);
    if (!list.length) return;
    const h = document.createElement('h6'); h.textContent = 'Meine Formeln'; box.append(h);
    list.forEach((m, k) => {
      const row = document.createElement('div'); row.className = 'mine';
      const b = document.createElement('button'); b.className = 'use'; keep(b);
      b.textContent = m.f + (m.unit ? '  [' + m.unit + ']' : '');
      if (m.name && m.name !== m.f){ const sm = document.createElement('small'); sm.textContent = m.name; b.prepend(sm); }
      b.title = 'Eigene Formel: in den Rechner übernehmen und zum Einfügen auf die Seite klicken';
      b.onclick = () => {
        cE.value = m.f; $('#cUnit').value = m.unit || ''; $('#cUnit').dataset.auto = m.unit ? '' : '1'; if (m.unit) $('#cUnit').dataset.for = '__keep__'; calcBuild();
        if (editing && !editing.cell){ insertText(m.f); return; }
        pendingFormula = m.f; $$('#fpList button').forEach(x => x.classList.remove('on'));
        if (tool !== 'formula') setTool('formula'); msg(`Formel „${m.name || m.f}“: jetzt auf die Seite klicken – oder unten im Rechner Werte eintragen.`); };
      const d = document.createElement('button'); d.className = 'del'; d.textContent = '✕'; d.title = 'Diese eigene Formel löschen'; keep(d);
      d.onclick = async () => { if (!confirm(`Eigene Formel „${m.name || m.f}“ löschen?`)) return; const l = loadMine(); l.splice(k, 1); await storeMine(l); };
      row.append(b, d); box.append(row);
    });
  }
  keep($('#cSave'));
  $('#cSave').onclick = async () => {
    const f = cE.value.trim(); if (!f){ msg('Formel speichern: erst oben im Rechner eine Formel eintragen.'); return; }
    try { CALC.analyse(f); } catch(e){ msg('Formel speichern: ' + e.message); return; }
    const name = prompt('Name für deine Formel (z. B. „Spannungsfall in %“):', ''); if (name === null) return;
    const list = loadMine(), unit = $('#cUnit').value.trim(), i = list.findIndex(m => m.f === f);
    const item = {f, unit, name: name.trim()};
    if (i >= 0) list[i] = item; else list.push(item);
    await storeMine(list);
    msg(`Formel „${item.name || f}“ gespeichert` + (dbState === 'ok' ? ` in „${dbHandle.name}“.` : ' – nur im Browser. Tipp: oben bei „Meine Formeln“ eine Datenbank-Datei anlegen, dann ist sie dauerhaft gesichert.'));
    if (fsOK && !dbHandle && confirm('Formel gespeichert.\n\nSoll jetzt eine Datenbank-Datei „eigene-formeln.json“ angelegt werden? Dann bleiben deine Formeln auch erhalten, wenn Browserdaten gelöscht werden.\n\nTipp: im Ordner von PDF-Werkstatt speichern.')) dbCreate();
  };
  // Beim Start: gemerkte Datenbank wieder verbinden
  (async () => { if (!fsOK) return; try { const h = await idbGet('dbHandle'); if (!h) return; dbHandle = h;
    const perm = await h.queryPermission({mode:'readwrite'});
    if (perm === 'granted') await useHandle(h, false); else { dbState = 'locked'; renderMine(); } } catch(e){ console.warn('Formel-Datenbank', e); } })();
  window.__dbUnlockSoon = () => { if (dbHandle && dbState === 'locked') dbUnlock(); };
  renderMine();
  window.__calcSet = t => { cE.value = t; calcBuild(); };
  calcBuild();
  keep($('#fpClose')); $('#fpClose').onclick = () => $('#formPanel').classList.remove('open');
  keep($('#pMath'));
  $('#pMath').onclick = () => {
    const tgt = editing && !editing.cell ? {pid:editing.pid, i:editing.i} : selAnn; const a = tgt && pageById(tgt.pid)?.annots[tgt.i];
    if (!a || a.t !== 'text'){ msg('Bruchdarstellung: Erst einen Text auswählen (Auswahl-Werkzeug) oder bearbeiten.'); return; }
    if (!editing) snap(); a.math = !a.math; $('#pMath').classList.toggle('on', a.math);
    drawAnnots(tgt.pid); if (editing){ styleEditor(); editing.ta.focus(); }
    msg(a.math ? 'Formel-Darstellung an: a/b wird als Bruch, √(x) als Wurzel gezeigt.' : 'Formel-Darstellung aus: normaler Text.');
  };
  $('#pSub').onclick = () => scriptSel('b');
})();
/* ---------- v2.0: Fenster „Formeln“ und „Sonderzeichen“ an der Titelleiste verschieben ----------
   Platz wird im Browser gemerkt und beim Öffnen sowie bei Größenänderung im sichtbaren Bereich gehalten.
   Doppelklick auf die Titelleiste = zurück an den Standardplatz. */
(function floatingPanels(){
  const KEY = id => 'pw-win-' + id, panels = [$('#formPanel'), $('#charPanel')];
  const load = id => { try { const v = JSON.parse(localStorage.getItem(KEY(id)) || 'null'); return v && isFinite(v.x) && isFinite(v.y) ? v : null; } catch(e){ return null; } };
  // x/y: gewünschter Platz (beim Ziehen); sonst der gemerkte Platz – so springt das Fenster nach einem kleinen Fenster wieder zurück
  function clamp(pn, x, y){
    if (!pn.classList.contains('open') || !pn.style.left || !innerWidth) return;
    const w = pn.offsetWidth, natural = pn.scrollHeight, s = load(pn.id);
    if (x === undefined){ x = s ? s.x : parseFloat(pn.style.left) || 0; y = s ? s.y : parseFloat(pn.style.top) || 0; }
    x = Math.max(0, Math.min(x, innerWidth - w));
    y = Math.max(0, Math.min(y, innerHeight - Math.min(natural, 220)));
    pn.style.left = x + 'px'; pn.style.top = y + 'px'; pn.style.maxHeight = Math.max(120, innerHeight - y - 8) + 'px';
  }
  function place(pn){
    const s = load(pn.id);
    if (s){ pn.style.right = 'auto'; pn.style.left = s.x + 'px'; pn.style.top = s.y + 'px'; clamp(pn, s.x, s.y); }
    else pn.style.left = pn.style.top = pn.style.right = pn.style.maxHeight = '';
  }
  const front = pn => panels.forEach(q => { if (q.classList.contains('front') !== (q === pn)) q.classList.toggle('front', q === pn); });
  for (const pn of panels){
    const h = pn.querySelector('h4'); h.style.touchAction = 'none';
    pn._wasOpen = pn.classList.contains('open');
    new MutationObserver(() => { const o = pn.classList.contains('open'); if (o && !pn._wasOpen){ place(pn); front(pn); } pn._wasOpen = o; })
      .observe(pn, {attributes:true, attributeFilter:['class']});
    pn.addEventListener('pointerdown', () => front(pn), true);
    h.addEventListener('mousedown', e => { if (!e.target.closest('button')) e.preventDefault(); });   // Fokus im Textfeld auf der Seite behalten
    h.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const r = pn.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      pn.style.right = 'auto'; pn.style.left = r.left + 'px'; pn.style.top = r.top + 'px';
      try { h.setPointerCapture(e.pointerId); } catch(_){}
      pn.classList.add('dragging');
      const mv = m => { if (m.pointerId !== e.pointerId) return; clamp(pn, m.clientX - dx, m.clientY - dy); };
      const up = u => { if (u.pointerId !== e.pointerId) return; h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        pn.classList.remove('dragging');
        try { localStorage.setItem(KEY(pn.id), JSON.stringify({x: Math.round(parseFloat(pn.style.left)), y: Math.round(parseFloat(pn.style.top))})); } catch(_){} };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('dblclick', e => { if (e.target.closest('button')) return; try { localStorage.removeItem(KEY(pn.id)); } catch(_){} place(pn); msg('Fenster wieder am Standardplatz.'); });
  }
  let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => panels.forEach(clamp), 100); });
  window.__panels = {place, clamp};
})();

function startCellEdit(id, i, cell){
  if (editing) commitEdit();
  const p = pageById(id), a = p.annots[i], e = pageEls.get(id);
  snap();
  editing = {pid:id, i, cell}; selAnn = {pid:id, i}; drawAnnots(id); updateButtons(); syncPropsFrom(a);
  const ta = document.createElement('textarea'); ta.className = 'editor'; setSpell(ta, true); ta.value = a.cells[cell[0]][cell[1]] || '';
  editing.ta = ta; e.div.append(ta); styleCellEditor(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); enhanceEditor(ta);
  const t0 = Date.now(); setTimeout(() => { if (editing && editing.ta === ta) ta.focus(); }, 0);
  ta._rich = true; tblRef = {pid:id, i, cell};
  ta.addEventListener('input', () => { const old = a.cells[cell[0]][cell[1]] || '', sc = cellScr(a, cell[0], cell[1]);
    a.cells[cell[0]][cell[1]] = ta.value;
    if (sc || editing?.typeScr || ta._mark){ const ns = remapArr(sc, old, ta.value, editing?.typeScr); if (ta._mark){ ns[ta._mark.at] = ta._mark.s; ta._mark = null; } setCellScr(a, cell[0], cell[1], ns); }
    if (cell[0] === 0) syncRepHeads(a);
    // v3.10/v3.15: Zeile wächst und schrumpft beim Tippen mit; reicht sie über den unteren Rand, bricht die Tabelle auf die nächste Seite um
    cellChanged(p, a);
    if (editing && editing.ta === ta){ styleCellEditor(); fillEditBack(); } });
  setTimeout(fillEditBack, 0);
  ta.addEventListener('keydown', ev => {
    if (listKey(ev, ta)) return;   // v3.11: Aufzählung in der Zelle
    if (ev.key === 'Tab'){ ev.preventDefault(); let [r, c] = cell; const n = a.rows*a.cols; let k = (r*a.cols + c + (ev.shiftKey ? -1 : 1) + n) % n; commitEdit(); startCellEdit(id, i, [Math.floor(k/a.cols), k % a.cols]); return; }
    if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))){ ev.preventDefault(); commitEdit(); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's'){ ev.preventDefault(); commitEdit(); save(ev.shiftKey); }
    ev.stopPropagation();
  });
  ta.addEventListener('blur', () => setTimeout(() => {
    if (!editing || editing.ta !== ta || document.activeElement === ta) return;
    if (Date.now() - t0 < 600){ ta.focus(); return; }
    commitEdit(); }, 120));
}
function styleCellEditor(){
  const {pid, i, cell, ta} = editing; const a = pageById(pid).annots[i], e = pageEls.get(pid), T = tableGeom(a, e.vp, zoom), fs = a.size*zoom;
  Object.assign(ta.style, {left:(T.xs[cell[1]]+1)+'px', top:(T.ys[cell[0]]+1)+'px', width:(T.xs[cell[1]+1]-T.xs[cell[1]]-2)+'px', minHeight:(T.ys[cell[0]+1]-T.ys[cell[0]]-2)+'px',
    height:(T.ys[cell[0]+1]-T.ys[cell[0]]-2)+'px', fontSize:fs+'px', fontFamily:famOf(a), fontWeight: a.head && cell[0]===0 ? 'bold':'normal', fontStyle:'normal',
    color:a.color, background: a.head && cell[0]===0 ? '#e9ecef' : '#ffffff', padding:`${Math.max(0, cellTextTop(T, cell[0]) - T.ys[cell[0]] - 1 - (LH-1)*fs/2)}px ${T.pad-1}px 0`, whiteSpace:'pre-wrap', overflow:'hidden', minWidth:'0'});
}
// Magnet: Richtung rastet in Winkelschritten ein (in Ansichtskoordinaten, also so wie man es sieht)
function snapAngle(o, pt, force, bases){
  const stepDeg = +$('#mSnap').value || (force ? 45 : 0); if (!stepDeg) return pt;
  const dx = pt[0]-o[0], dy = pt[1]-o[1], len = Math.hypot(dx, dy); if (len < 2) return pt;
  const ang = Math.atan2(dy, dx), step = stepDeg*Math.PI/180, tol = force ? Math.PI : 5*Math.PI/180;
  let best = null, bd = 1e9;
  for (const b of [0, ...(bases||[])]){ const c = b + Math.round((ang - b)/step)*step; const d = Math.abs(ang - c); if (d < bd){ bd = d; best = c; } }
  return bd <= tol ? [o[0] + len*Math.cos(best), o[1] + len*Math.sin(best)] : pt;
}
