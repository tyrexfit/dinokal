/* ---------- QR code ----------
   Dessiné sur le téléphone, sans site ni bibliothèque : le lien d'invitation (prénom et code d'ami) ne passe par personne.
   Norme ISO 18004, texte en octets, correction M (15 %), tailles 1 à 10 : jusqu'à 213 caractères. Vérifié dans tests/qr.test.js. */
const QR = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const brut = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return r; };
  const place = v => Math.floor(brut(v) / 8) - ECC[v] * BLOCS[v]; // octets utiles
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  const diviseur = n => { const r = Array(n - 1).fill(0).concat(1); let k = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], k); if (j + 1 < n) r[j] ^= r[j + 1]; } k = mul(k, 2); } return r; };
  const reste = (D, G) => { const r = G.map(() => 0); for (const b of D) { const f = b ^ r.shift(); r.push(0); G.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
  function octets(texte) {
    const T = [...new TextEncoder().encode(texte)]; let v = 1; while (v <= 10 && T.length + (v > 9 ? 3 : 2) > place(v)) v++; if (v > 10) return null;
    const bits = [], mets = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, N = place(v) * 8;
    mets(4, 4); mets(T.length, v > 9 ? 16 : 8); T.forEach(b => mets(b, 8)); mets(0, Math.min(4, N - bits.length)); mets(0, (8 - bits.length % 8) % 8);
    for (let p = 0xec; bits.length < N; p ^= 0xec ^ 0x11) mets(p, 8);
    const D = []; bits.forEach((b, i) => { D[i >>> 3] = (D[i >>> 3] || 0) | b << (7 - (i & 7)); });
    const tout = Math.floor(brut(v) / 8), nb = BLOCS[v], courts = nb - tout % nb, L = Math.floor(tout / nb), G = diviseur(ECC[v]), B = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = D.slice(k, k += L - ECC[v] + (i < courts ? 0 : 1)); B.push({ d, e: reste(d, G) }); }
    const O = []; for (let i = 0; i <= L - ECC[v]; i++) B.forEach(b => { if (i < b.d.length) O.push(b.d[i]); }); for (let i = 0; i < ECC[v]; i++) B.forEach(b => O.push(b.e[i]));
    return { v, O };
  }
  /* Le carré de points : [ligne][colonne], vrai = noir. null si le texte est trop long. */
  function points(texte) {
    const c = octets(texte); if (!c) return null;
    const { v, O } = c, n = v * 4 + 17, M = Array.from({ length: n }, () => Array(n).fill(false)), F = Array.from({ length: n }, () => Array(n).fill(false)), pose = (x, y, b) => { M[y][x] = !!b; F[y][x] = true; };
    for (let i = 0; i < n; i++) { pose(6, i, i % 2 === 0); pose(i, 6, i % 2 === 0); }
    const coin = (x, y) => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const d = Math.max(Math.abs(a), Math.abs(b)), X = x + b, Y = y + a; if (X >= 0 && X < n && Y >= 0 && Y < n) pose(X, Y, d !== 2 && d !== 4); } };
    coin(3, 3); coin(n - 4, 3); coin(3, n - 4);
    const A = []; if (v > 1) { const k = Math.floor(v / 7) + 2, pas = Math.floor((v * 8 + k * 3 + 5) / (k * 4 - 4)) * 2; A.push(6); for (let p = n - 7; A.length < k; p -= pas) A.splice(1, 0, p); }
    A.forEach((y, i) => A.forEach((x, j) => { const z = A.length - 1; if ((!i && !j) || (!i && j === z) || (i === z && !j)) return; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) pose(x + b, y + a, Math.max(Math.abs(a), Math.abs(b)) !== 1); }));
    const format = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (m << 10 | r) ^ 0x5412, g = i => (b >>> i) & 1;
      for (let i = 0; i <= 5; i++) pose(8, i, g(i)); pose(8, 7, g(6)); pose(8, 8, g(7)); pose(7, 8, g(8)); for (let i = 9; i < 15; i++) pose(14 - i, 8, g(i));
      for (let i = 0; i < 8; i++) pose(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) pose(8, n - 15 + i, g(i)); pose(8, n - 8, 1); };
    format(0);
    if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3, y = Math.floor(i / 3), q = (b >>> i) & 1; pose(x, y, q); pose(y, x, q); } }
    let i = 0; for (let d = n - 1; d >= 1; d -= 2) { if (d === 6) d = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = d - j, y = (d + 1) & 2 ? k : n - 1 - k; if (!F[y][x] && i < O.length * 8) { M[y][x] = !!((O[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
    const MASQUES = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const masque = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && !MASQUES[m](x, y)) M[y][x] = !M[y][x]; };
    const defauts = () => { // plus c'est bas, plus un téléphone le lit facilement
      let s = 0, noirs = 0; const lignes = [...M, ...M.map((_, x) => M.map(l => l[x]))];
      for (const l of lignes) { let k = 1; for (let x = 1; x <= n; x++) { if (l[x] === l[x - 1]) k++; else { if (k > 4) s += k - 2; k = 1; } } const t = l.map(b => b ? 1 : 0).join(''); s += 40 * ((t.match(/(?=10111010000)/g) || []).length + (t.match(/(?=00001011101)/g) || []).length); }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (M[y][x]) noirs++; if (y && x && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) s += 3; }
      return s + 10 * Math.floor(Math.abs(noirs * 20 - n * n * 10) / (n * n));
    };
    let mieux = null; for (let m = 0; m < 8; m++) { format(m); masque(m); const s = defauts(); if (!mieux || s < mieux.s) mieux = { m, s }; masque(m); }
    format(mieux.m); masque(mieux.m); return M;
  }
  const svg = (texte, nom) => { const M = points(texte); if (!M) return ''; const n = M.length + 8; return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${nom}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#16092b" d="${M.map((l, y) => l.map((b, x) => b ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('')}"/></svg>`; };
  return { points, svg };
})();
if (typeof module !== 'undefined') module.exports = QR;
