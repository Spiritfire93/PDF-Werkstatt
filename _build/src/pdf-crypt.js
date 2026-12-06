// ===== Verschlüsselte PDFs entschlüsseln (PDFCrypt) =====
/* ---------- Verschlüsselte PDFs entschlüsseln (für das Speichern mit pdf-lib) ---------- */
// pdf.js kann verschlüsselte PDFs anzeigen, pdf-lib aber nicht entschlüsseln. Ohne diesen Teil
// wären gespeicherte Seiten aus geschützten PDFs (z. B. gekaufte Normen mit Rechte-Passwort) leer.
const PDFCrypt = (() => {
  const md5 = (() => {
    const K = new Int32Array(64), S = [7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
    for (let i=0;i<64;i++) K[i] = Math.floor(Math.abs(Math.sin(i+1)) * 4294967296) | 0;
    return bytes => {
      const n = bytes.length, len = ((n + 8) >> 6) + 1 << 6, m = new Uint8Array(len); m.set(bytes); m[n] = 0x80;
      const bits = n * 8; for (let i=0;i<8;i++) m[len-8+i] = i < 4 ? (bits >>> (8*i)) & 255 : Math.floor(bits / 2**(8*i)) & 255;
      const W = new Int32Array(16); let a0 = 0x67452301, b0 = 0xefcdab89|0, c0 = 0x98badcfe|0, d0 = 0x10325476;
      for (let o=0;o<len;o+=64){
        for (let i=0;i<16;i++) W[i] = m[o+4*i] | m[o+4*i+1]<<8 | m[o+4*i+2]<<16 | m[o+4*i+3]<<24;
        let a=a0, b=b0, c=c0, d=d0;
        for (let i=0;i<64;i++){
          let f, g; const r = i>>4;
          if (r===0){ f = (b & c) | (~b & d); g = i; } else if (r===1){ f = (d & b) | (~d & c); g = (5*i+1) & 15; }
          else if (r===2){ f = b ^ c ^ d; g = (3*i+5) & 15; } else { f = c ^ (b | ~d); g = (7*i) & 15; }
          const t = d; d = c; c = b; const x = (a + f + K[i] + W[g]) | 0, s = S[r*4 + (i&3)];
          b = (b + (x << s | x >>> (32-s))) | 0; a = t;
        }
        a0 = (a0+a)|0; b0 = (b0+b)|0; c0 = (c0+c)|0; d0 = (d0+d)|0;
      }
      const out = new Uint8Array(16); [a0,b0,c0,d0].forEach((v,k) => { for (let i=0;i<4;i++) out[4*k+i] = (v >>> (8*i)) & 255; }); return out;
    };
  })();
  function rc4(key, data){
    const s = new Uint8Array(256); for (let i=0;i<256;i++) s[i] = i;
    for (let i=0, j=0; i<256; i++){ j = (j + s[i] + key[i % key.length]) & 255; const t = s[i]; s[i] = s[j]; s[j] = t; }
    const out = new Uint8Array(data.length);
    for (let k=0, i=0, j=0; k<data.length; k++){ i = (i+1) & 255; j = (j + s[i]) & 255; const t = s[i]; s[i] = s[j]; s[j] = t; out[k] = data[k] ^ s[(s[i] + s[j]) & 255]; }
    return out;
  }
  // AES (nur Entschlüsseln, CBC), 128 und 256 Bit
  const SB = new Uint8Array(256), ISB = new Uint8Array(256);
  (() => { let p = 1, q = 1; do { p = p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0); p &= 255; q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 0x80) q ^= 0x09;
      const x = q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4); SB[p] = (x ^ 0x63) & 255; } while (p !== 1);
    SB[0] = 0x63; for (let i=0;i<256;i++) ISB[SB[i]] = i; })();
  const xt = b => ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 255;
  const mul = (a, b) => { let r = 0; while (b){ if (b & 1) r ^= a; a = xt(a); b >>= 1; } return r; };
  const M9 = new Uint8Array(256), M11 = new Uint8Array(256), M13 = new Uint8Array(256), M14 = new Uint8Array(256);
  for (let i=0;i<256;i++){ M9[i] = mul(i,9); M11[i] = mul(i,11); M13[i] = mul(i,13); M14[i] = mul(i,14); }
  function expandKey(key){
    const nk = key.length/4, nr = nk + 6, w = new Uint8Array(16*(nr+1)); w.set(key); let rc = 1;
    for (let i=nk; i<4*(nr+1); i++){
      let t = w.slice(4*(i-1), 4*i);
      if (i % nk === 0){ t = new Uint8Array([SB[t[1]] ^ rc, SB[t[2]], SB[t[3]], SB[t[0]]]); rc = xt(rc); }
      else if (nk > 6 && i % nk === 4) t = t.map(b => SB[b]);
      for (let k=0;k<4;k++) w[4*i+k] = w[4*(i-nk)+k] ^ t[k];
    }
    return {w, nr};
  }
  function decBlock(K, inp, o, out, oo){
    const s = new Uint8Array(16), {w, nr} = K;
    for (let i=0;i<16;i++) s[i] = inp[o+i] ^ w[16*nr+i];
    for (let r=nr-1; r>=0; r--){
      // InvShiftRows + InvSubBytes
      const t = new Uint8Array(16);
      for (let c=0;c<4;c++) for (let rr=0; rr<4; rr++) t[4*((c+rr)&3)+rr] = ISB[s[4*c+rr]];
      for (let i=0;i<16;i++) t[i] ^= w[16*r+i];
      if (r > 0) for (let c=0;c<4;c++){ const a0=t[4*c], a1=t[4*c+1], a2=t[4*c+2], a3=t[4*c+3];
        s[4*c] = M14[a0]^M11[a1]^M13[a2]^M9[a3]; s[4*c+1] = M9[a0]^M14[a1]^M11[a2]^M13[a3];
        s[4*c+2] = M13[a0]^M9[a1]^M14[a2]^M11[a3]; s[4*c+3] = M11[a0]^M13[a1]^M9[a2]^M14[a3]; }
      else s.set(t);
    }
    out.set(s, oo);
  }
  function aesCbcDec(key, data, iv, unpad = true){
    const K = expandKey(key); let prev = iv, n = data.length - data.length % 16; const out = new Uint8Array(n);
    for (let o=0; o<n; o+=16){ decBlock(K, data, o, out, o); for (let i=0;i<16;i++) out[o+i] ^= prev[i]; prev = data.subarray(o, o+16); }
    if (unpad && n){ const p = out[n-1]; if (p >= 1 && p <= 16) return out.subarray(0, n-p); }
    return out;
  }
  const PAD = new Uint8Array([0x28,0xBF,0x4E,0x5E,0x4E,0x75,0x8A,0x41,0x64,0x00,0x4E,0x56,0xFF,0xFA,0x01,0x08,0x2E,0x2E,0x00,0xB6,0xD0,0x68,0x3E,0x80,0x2F,0x0C,0xA9,0xFE,0x64,0x53,0x69,0x7A]);
  const cat = (...a) => { const n = a.reduce((s,x)=>s+x.length,0), o = new Uint8Array(n); let k=0; for (const x of a){ o.set(x,k); k+=x.length; } return o; };
  const eq = (a, b, n) => { for (let i=0;i<n;i++) if (a[i] !== b[i]) return false; return true; };
  const padPw = pw => { const b = new TextEncoder().encode(pw).subarray(0, 32), o = new Uint8Array(32); o.set(b); o.set(PAD.subarray(0, 32-b.length), b.length); return o; };
  const sha = async (alg, d) => new Uint8Array(await crypto.subtle.digest(alg, d));
  async function hash2B(pw, salt, udata, R){
    let K = await sha('SHA-256', cat(pw, salt, udata)); if (R < 6) return K;
    for (let i=0; ; i++){
      const K1 = cat(pw, K, udata), rep = new Uint8Array(K1.length*64); for (let j=0;j<64;j++) rep.set(K1, j*K1.length);
      const ck = await crypto.subtle.importKey('raw', K.slice(0,16), 'AES-CBC', false, ['encrypt']);
      const E = new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC', iv:K.slice(16,32)}, ck, rep)).subarray(0, rep.length);
      let m = 0; for (let j=0;j<16;j++) m += E[j]; m %= 3;
      K = await sha(m === 0 ? 'SHA-256' : m === 1 ? 'SHA-384' : 'SHA-512', E);
      if (i >= 63 && E[E.length-1] <= i - 32) break;
    }
    return K.subarray(0, 32);
  }
  async function makeCtx(L, doc, password){
    const {PDFName, PDFDict, PDFArray, PDFString, PDFHexString, PDFRawStream, PDFNumber, PDFBool} = L;
    const ti = doc.context.trailerInfo, encRef = ti.Encrypt, E = doc.context.lookup(encRef);
    if (!(E instanceof PDFDict)) throw Error('Verschlüsselungsangaben fehlen');
    const num = k => { const v = E.lookup(PDFName.of(k)); return v instanceof PDFNumber ? v.asNumber() : undefined; };
    const bytesOf = v => v instanceof PDFString || v instanceof PDFHexString ? v.asBytes() : new Uint8Array(0);
    const filter = E.lookup(PDFName.of('Filter')); if (filter && filter !== PDFName.of('Standard')) throw Error('Unbekanntes Verschlüsselungsverfahren (' + filter + ')');
    const V = num('V') || 0, R = num('R') || 2, P = num('P') | 0, O = bytesOf(E.lookup(PDFName.of('O'))), U = bytesOf(E.lookup(PDFName.of('U')));
    const em = E.lookup(PDFName.of('EncryptMetadata')), encMeta = !(em instanceof PDFBool && em.asBoolean() === false);
    let idArr = ti.ID; if (idArr && !(idArr instanceof PDFArray)) idArr = doc.context.lookup(idArr);
    const id0 = idArr instanceof PDFArray ? bytesOf(idArr.lookup(0)) : new Uint8Array(0);
    // Verfahren für Streams und Strings
    let stm = V >= 4 ? 'Identity' : 'RC4', str = stm;
    if (V >= 4){
      const cf = E.lookup(PDFName.of('CF')), meth = n => { if (!n || n === PDFName.of('Identity')) return 'Identity'; const d = cf instanceof PDFDict ? cf.lookup(n) : null; const m = d instanceof PDFDict ? d.lookup(PDFName.of('CFM')) : null;
        return m === PDFName.of('AESV2') ? 'AESV2' : m === PDFName.of('AESV3') ? 'AESV3' : m === PDFName.of('V2') ? 'RC4' : 'Identity'; };
      stm = meth(E.lookup(PDFName.of('StmF'))); str = meth(E.lookup(PDFName.of('StrF')));
    }
    let key = null; const pw = new TextEncoder().encode(password || '').subarray(0, 127);
    if (R >= 5){
      if (eq(await hash2B(pw, U.subarray(32,40), new Uint8Array(0), R), U, 32)){
        const ik = await hash2B(pw, U.subarray(40,48), new Uint8Array(0), R); key = aesCbcDec(ik, bytesOf(E.lookup(PDFName.of('UE'))), new Uint8Array(16), false);
      } else if (eq(await hash2B(pw, O.subarray(32,40), U.subarray(0,48), R), O, 32)){
        const ik = await hash2B(pw, O.subarray(40,48), U.subarray(0,48), R); key = aesCbcDec(ik, bytesOf(E.lookup(PDFName.of('OE'))), new Uint8Array(16), false);
      }
    } else {
      const n = R === 2 ? 5 : (num('Length') || 40) / 8;
      const fileKey = upw => {
        const pb = new Uint8Array([P & 255, (P >> 8) & 255, (P >> 16) & 255, (P >>> 24) & 255]);
        let h = md5(cat(upw, O.subarray(0,32), pb, id0, R >= 4 && !encMeta ? new Uint8Array([255,255,255,255]) : new Uint8Array(0)));
        if (R >= 3) for (let i=0;i<50;i++) h = md5(h.subarray(0, n));
        return h.subarray(0, n);
      };
      const checkU = k => { if (R === 2) return eq(rc4(k, PAD), U, 32);
        let x = rc4(k, md5(cat(PAD, id0))); for (let i=1;i<=19;i++) x = rc4(k.map(b => b ^ i), x); return eq(x, U, 16); };
      let k = fileKey(padPw(password || ''));
      if (checkU(k)) key = k;
      else { // vielleicht wurde das Besitzer-Passwort eingegeben
        let h = md5(padPw(password || '')); if (R >= 3) for (let i=0;i<50;i++) h = md5(h); const ok = h.subarray(0, n);
        let u = O.subarray(0,32); if (R === 2) u = rc4(ok, u); else for (let i=19;i>=0;i--) u = rc4(ok.map(b => b ^ i), u);
        k = fileKey(u); if (checkU(k)) key = k;
      }
    }
    if (!key) throw Error('Das Passwort dieser PDF wird zum Speichern benötigt. Bitte die Datei erneut öffnen und das Passwort eingeben.');
    const objKey = (ref, aes) => { if (R >= 5) return key;
      const k = cat(key, new Uint8Array([ref.objectNumber & 255, (ref.objectNumber >> 8) & 255, (ref.objectNumber >> 16) & 255, ref.generationNumber & 255, (ref.generationNumber >> 8) & 255]), aes ? new Uint8Array([0x73,0x41,0x6C,0x54]) : new Uint8Array(0));
      return md5(k).subarray(0, Math.min(16, key.length + 5)); };
    const dec = (meth, ref, data) => {
      if (meth === 'Identity') return data;
      if (meth === 'RC4') return rc4(objKey(ref, false), data);
      if (data.length < 16) return new Uint8Array(0);
      return aesCbcDec(objKey(ref, true), data.subarray(16), data.subarray(0, 16));
    };
    const fix = (o, ref) => {
      if (o instanceof PDFString || o instanceof PDFHexString) return PDFHexString.of([...dec(str, ref, o.asBytes())].map(b => b.toString(16).padStart(2,'0')).join(''));
      if (o instanceof PDFArray){ for (let i=0;i<o.size();i++){ const v = o.get(i), nv = fix(v, ref); if (nv !== v) o.set(i, nv); } return o; }
      if (o instanceof PDFDict){
        if (o.get(PDFName.of('Type')) === PDFName.of('Sig')) return o;   // Signaturinhalte sind nicht verschlüsselt
        for (const [k, v] of o.entries()){ const nv = fix(v, ref); if (nv !== v) o.set(k, nv); } return o; }
      return o;
    };
    return {
      encRef,
      decryptObject(o, ref){
        if (encRef && ref.objectNumber === encRef.objectNumber && ref.generationNumber === encRef.generationNumber) return o;
        if (o instanceof PDFRawStream){
          const type = o.dict.get(PDFName.of('Type'));
          if (type === PDFName.of('XRef')) return o;
          fix(o.dict, ref);
          if (type === PDFName.of('Metadata') && !encMeta) return o;
          const d = dec(stm, ref, o.contents); o.dict.set(PDFName.of('Length'), PDFNumber.of(d.length));
          return PDFRawStream.of(o.dict, d);
        }
        return fix(o, ref);
      }
    };
  }
  let active = null, patched = false;
  function patch(L){
    if (patched) return; patched = true;
    const proto = L.PDFParser.prototype, orig = proto.parseIndirectObject, ENDOBJ = [...'endobj'].map(c => c.charCodeAt(0));
    proto.parseIndirectObject = async function(){
      if (!active) return orig.call(this);
      const ref = this.parseIndirectObjectHeader(); this.skipWhitespaceAndComments();
      let object = this.parseObject(); this.skipWhitespaceAndComments(); this.matchKeyword(ENDOBJ);
      object = active.decryptObject(object, ref);
      const type = object instanceof L.PDFRawStream ? object.dict.lookup(L.PDFName.of('Type')) : null;
      if (type === L.PDFName.of('ObjStm')) await L.PDFObjectStreamParser.forStream(object, this.shouldWaitForTick).parseIntoContext();
      else if (type === L.PDFName.of('XRef')) L.PDFXRefStreamParser.forStream(object).parseIntoContext();
      else this.context.assign(ref, object);
      return ref;
    };
  }
  // Lädt die PDF mit pdf-lib; verschlüsselte Dateien werden dabei entschlüsselt.
  async function load(L, bytes, password){
    const first = await L.PDFDocument.load(bytes, {ignoreEncryption:true, updateMetadata:false});
    if (!first.isEncrypted) return first;
    const ctx = await makeCtx(L, first, password); patch(L);
    active = ctx;
    let doc; try { doc = await L.PDFDocument.load(bytes, {ignoreEncryption:true, updateMetadata:false}); } finally { active = null; }
    delete doc.context.trailerInfo.Encrypt; if (ctx.encRef) doc.context.delete(ctx.encRef);
    doc.isEncrypted = false; doc.wasDecrypted = true;
    return doc;
  }
  return {load, _test:{md5, rc4, aesCbcDec}};
})();
