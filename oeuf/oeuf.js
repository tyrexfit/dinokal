/* L'œuf : une coquille verte faite de vrais morceaux. Les fissures partent de l'endroit touché et suivent le bord des morceaux ; quand il s'ouvre, ce sont ces mêmes morceaux qui tombent.
   Repère de l'œuf : le bas en (0, 0), 200 de large, 236 de haut. */
const Oeuf = (() => {
  const VERT = '#2FB98A', FONCE = '#27A47A', OMBRE = '#1F8F6A', CLAIR = '#8FE3C4', DEDANS = '#CDF2E1', TRANCHE = '#E9FBF3', NOIR = '#0C3B2C', PI2 = Math.PI * 2, HAUT = 236;
  const lerp = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), h = (a, b) => a + Math.random() * (b - a);
  /* le contour, en 88 points */
  const bez = (a, b, c, d) => Array.from({ length: 22 }, (_, i) => { const t = i / 22, u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
  const BORD = [...bez([0, 0], [58, 0], [100, -40], [100, -98]), ...bez([100, -98], [100, -166], [56, -236], [0, -236]), ...bez([0, -236], [-56, -236], [-100, -166], [-100, -98]), ...bez([-100, -98], [-100, -40], [-58, 0], [0, 0])];
  const CONTOUR = new Path2D('M0 0C58 0 100 -40 100 -98C100 -166 56 -236 0 -236C-56 -236 -100 -166 -100 -98C-100 -40 -58 0 0 0z');
  const dedans = (x, y, m = 1) => { let r = false; for (let i = 0, j = BORD.length - 1; i < BORD.length; j = i++) { const [xi, yi] = BORD[i], [xj, yj] = BORD[j], X = x / m, Y = (y + 118) / m - 118; if ((yi > Y) != (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) r = !r; } return r; };

  /* ---------- la peau de l'œuf : un bel objet verni, éclairé point par point ----------
     L'œuf est rond en vrai : pour chaque point on calcule vers où la coquille est tournée, la lumière qu'elle reçoit, et ce qui se reflète dans le vernis : une grande lampe allongée à gauche (le reflet en arc), une petite dessous (le point), et le sol clair en bas.
     peau = l'œuf vert. plate = sans lumière, pour les morceaux tombés. nuit et jour = la même lumière toute seule, posée sur les œufs de cristal, de lave, de pierre. */
  let peau = null, plate = null, nuit = null, jour = null, net = 0; const volumes = {}, SOMBRE = { 4: '#2E0F86', 5: '#16030A', 6: '#160E2C', 7: '#080230', 8: '#030108' };
  function volume(m) { if (volumes[m]) return volumes[m]; const t = document.createElement('canvas'), c = t.getContext('2d'); t.width = nuit.width; t.height = nuit.height; c.drawImage(nuit, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = SOMBRE[m]; c.fillRect(0, 0, t.width, t.height); c.globalCompositeOperation = 'source-over'; c.drawImage(jour, 0, 0); return volumes[m] = t; }
  const TACHES = [[-58, -150, 24], [-22, -206, 12], [30, -176, 19], [-79, -60, 13], [-18, -112, 11], [44, -112, 27], [-36, -44, 21], [22, -40, 13], [76, -62, 14], [74, -150, 10], [2, -152, 7], [-6, -74, 7]];
  /* la demi-largeur de l'œuf à chaque hauteur, et sa pente, adoucies pour que la lumière glisse sans cassure */
  const LARGEUR = (() => { const d = BORD.slice(0, 45), l = []; for (let y = 0; y <= HAUT; y++) { let i = 1; while (i < 44 && -d[i][1] < y) i++; const a = d[i - 1], b = d[i], k = (y + a[1]) / Math.max(1e-6, a[1] - b[1]); l.push(Math.max(0, lerp(a[0], b[0], borne(k)))); } return l; })();
  const large = y => { const v = borne(-y, 0, HAUT), i = Math.min(HAUT - 1, Math.floor(v)); return lerp(LARGEUR[i], LARGEUR[i + 1], v - i); };
  const PENTE = Array.from({ length: HAUT + 1 }, (_, y) => { let s = 0, n = 0; for (let k = -9; k <= 9; k++) { const a = y + k; if (a < 1 || a > HAUT - 1) continue; const u = 10 - Math.abs(k); s += u * (LARGEUR[a - 1] - LARGEUR[a + 1]) / 2; n += u; } return n ? s / n : 0; });      // vers le bas : positif quand ça s'élargit
  function peindre(q) {
    if (peau && net == q) return; net = q; const lx = Math.ceil(208 * q), ly = Math.ceil(244 * q), toile = () => { const t = document.createElement('canvas'); t.width = lx; t.height = ly; return t; };
    let g = 7; const al = (a = 0, b = 1) => { g = (g * 16807) % 2147483647; return a + (b - a) * g / 2147483647; };
    /* les taches : des ronds un peu irréguliers, qui s'écrasent en tournant vers le bord comme sur une vraie coquille ; et de tout petits points */
    const t = toile(), c = t.getContext('2d', { willReadFrequently: true }); c.scale(q, q); c.translate(104, 240); c.fillStyle = '#000'; c.fillRect(-110, -250, 230, 260);
    const tache = (x, y, r) => { const L = large(y) || 1, u = borne(x / L, -.98, .98), kx = Math.sqrt(1 - u * u), p = PENTE[Math.round(borne(-y, 0, HAUT))], ky = 1 / Math.sqrt(1 + p * p); c.beginPath(); c.ellipse(x, y, r * Math.max(.34, kx), r * Math.max(.5, ky), 0, 0, PI2); c.fillStyle = '#f00'; c.fill(); rondes.push([x, y, r * Math.max(.34, kx), r * Math.max(.5, ky)]); }, rondes = []; for (const t of TACHES) tache(...t);
    const T = c.getImageData(0, 0, lx, ly).data, P = new ImageData(lx, ly), V = new ImageData(lx, ly), J = new ImageData(lx, ly), Q = new ImageData(lx, ly);
    const unit = v => { const l = Math.hypot(...v); return v.map(k => k / l); }, L = unit([-.5, -.62, .6]), doux = (a, b, v) => { const k = borne((v - a) / (b - a)); return k * k * (3 - 2 * k); };
    /* les verts : du plus sombre au plus clair, toujours francs, jamais gris */
    const rampe = [[0, 12, 104, 82], [.2, 20, 132, 101], [.44, 37, 168, 126], [.66, 47, 187, 140], [.84, 62, 203, 154], [1, 104, 226, 182]], tr = [[0, 7, 82, 68], [.2, 12, 106, 83], [.44, 25, 139, 105], [.66, 33, 156, 116], [.84, 42, 169, 127], [1, 70, 194, 150]];
    const teinte = (R, d, o) => { let i = 1; while (i < R.length - 1 && d > R[i][0]) i++; const a = R[i - 1], b = R[i], k = borne((d - a[0]) / (b[0] - a[0])); o[0] = lerp(a[1], b[1], k); o[1] = lerp(a[2], b[2], k); o[2] = lerp(a[3], b[3], k); }, o = [0, 0, 0], o2 = [0, 0, 0];
    /* une lampe : un rectangle aux coins ronds, dans la direction (az, el) ; bord = la netteté de son reflet */
    const lampe = (az, el, a0, e0, la, le, r, bord) => { const x = Math.abs(az - a0) - la + r, y = Math.abs(el - e0) - le + r, d = Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - r; return 1 - doux(-bord, bord, d); };
    /* le creux d'un rond : la coquille s'y enfonce à peine, sur deux petits millimètres de bord */
    const creux = (x, y, o) => { o[0] = o[1] = 0; for (const [a, b, rx, ry] of rondes) { const X = (x - a) / rx, Y = (y - b) / ry; if (Math.abs(X) > 1.3 || Math.abs(Y) > 1.3) continue; const k = Math.hypot(X, Y), m = Math.min(rx, ry), d = (k - 1) * m, e = 1.9; if (d > e * .4 || d < -e * 1.6 || !k) continue; const t = (d + e * .6) / e, f = (1 - t * t) ** 2 * CREUX, l = Math.hypot(X / rx, Y / ry) || 1; o[0] = -X / rx / l * f; o[1] = -Y / ry / l * f; return; } }, CREUX = .3, cr = [0, 0];
    for (let py = 0; py < ly; py++) {
      const y0 = (py + .5) / q - 240; if (y0 < -HAUT - 2 / q || y0 > 2 / q) continue; const y = borne(y0, -HAUT + .3, -.3), R = Math.max(1, large(y)), v = -y, i0 = Math.min(HAUT - 1, Math.floor(v)), pe = lerp(PENTE[i0], PENTE[i0 + 1], v - i0), nn = 1 / Math.sqrt(1 + pe * pe);
      for (let px = Math.max(0, Math.floor((104 - R) * q) - 4), fin = Math.min(lx, Math.ceil((104 + R) * q) + 4); px < fin; px++) {
        const x = (px + .5) / q - 104, u = borne(x / R, -1, 1), z = Math.sqrt(1 - u * u), I = 4 * (py * lx + px); creux(x, y, cr); const Nx = u * nn, Ny = -pe * nn, Nz = z * nn; let nx = Nx + cr[0], ny = Ny + cr[1], nz = Nz; if (cr[0] || cr[1]) { const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l; }
        /* la lumière douce de la pièce : claire en haut à gauche, un croissant d'ombre à droite, et le sol qui renvoie de la lumière chaude sous l'œuf */
        const cl = nx * L[0] + ny * L[1] + nz * L[2], d = borne((cl + .42) / 1.42), sol = Math.max(0, ny) ** 1.5, bord = (1 - nz) ** 2.6, pied = .5 * Math.exp(-v / 7), droite = doux(.35, 1, nx * .9 + ny * .3) * bord;
        const w = borne((d ** 1.15 + .1 * sol + .24 * droite) * (1 - pied)), tc = T[I] / 255; teinte(rampe, w, o); teinte(tr, w, o2);
        let r = lerp(o[0], o2[0], tc), ve = lerp(o[1], o2[1], tc), bl = lerp(o[2], o2[2], tc);
        const ch = (.22 * sol + .42 * droite) * (1 - pied * 1.4); r = lerp(r, 158, ch); ve = lerp(ve, 236, ch); bl = lerp(bl, 158, ch);
        /* le vernis : ce que voit l'œil quand il se reflète dessus. Il est lisse, il passe par-dessus les ronds */
        const rx = 2 * Nz * Nx, ry = 2 * Nz * Ny, rz = 2 * Nz * Nz - 1, az = Math.atan2(rx, rz), el = Math.asin(borne(-ry, -1, 1)), fr = .05 + .95 * (1 - Nz) ** 5;
        const G = lampe(az, el, -1.68, .56, .15, .46, .15, .014) * lerp(.5, .92, doux(.05, 1, el)), P1 = lampe(az, el, -1.7, -.09, .13, .085, .085, .014) * .5, ciel = .14 * doux(.2, 1.3, el) * (1 - nz * .5), S = borne(Math.max(G, P1) + ciel + .1 * Math.max(0, cl) ** 10 + .1 * fr);
        const dt = al(-.5, .5); P.data[I] = lerp(r, 240, S) + dt; P.data[I + 1] = lerp(ve, 255, S) + dt; P.data[I + 2] = lerp(bl, 247, S) + dt; P.data[I + 3] = 255;
        Q.data[I] = lerp(47, 31, tc) + dt; Q.data[I + 1] = lerp(185, 152, tc) + dt; Q.data[I + 2] = lerp(139, 113, tc) + dt; Q.data[I + 3] = 255;
        const w0 = cr[0] || cr[1] ? borne((borne((Nx * L[0] + Ny * L[1] + Nz * L[2] + .42) / 1.42) ** 1.15 + .1 * sol + .24 * droite) * (1 - pied)) : w, k = w0 / .62; if (k < 1) V.data[I + 3] = 255 * borne((1 - k) * .86); J.data[I] = J.data[I + 1] = J.data[I + 2] = 255; J.data[I + 3] = 255 * borne((k - 1) * .22 + S * .9);
      }
    }
    /* le bord est découpé net par le contour, pas par les points */
    const net_ = D => { const a = toile(), b = toile(), x = a.getContext('2d'); x.putImageData(D, 0, 0); const y = b.getContext('2d'); y.scale(q, q); y.translate(104, 240); y.clip(CONTOUR); y.setTransform(1, 0, 0, 1, 0, 0); y.drawImage(a, 0, 0); return b; }; peau = net_(P); plate = net_(Q); nuit = net_(V); jour = net_(J); for (const m in volumes) delete volumes[m];
  }
  /* l'ombre au sol : douce et large, très sombre juste sous l'œuf, avec un peu du vert de la coquille */
  function ombre(c, x, y, e, k, large = 1) { if (k < .01) return; const nappe = (dx, dy, rx, ry, coul, o) => { c.save(); c.translate(x + dx * e, y + dy * e); c.scale(rx * e * large, ry * e); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); [[0, 1], [.35, .8], [.6, .42], [.82, .12], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(${coul},${(a * o * k).toFixed(3)})`)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, PI2); c.fill(); c.restore(); }; nappe(10, 2, 132, 18, '6,60,42', V.nuit ? .5 : .24); nappe(3, 1, 82, 11, '8,50,38', V.nuit ? .55 : .3); nappe(0, -1, 46, 6, '10,24,26', .5); }

  /* ---------- les morceaux : chaque œuf est découpé autrement ---------- */
  let cases = [], bords = [], noeuds = [];
  function decoupe(n = 21, ici = null) {      // ici = l'endroit du premier coup : un morceau est taillé juste sous le doigt
    const g = ici ? [ici] : []; while (g.length < n) { let b = null; for (let i = 0; i < 14; i++) { const p = [h(-96, 96), h(-232, -4)]; if (!dedans(...p, .93)) continue; const d = Math.min(400, ...g.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (!b || d > b.d) b = { p, d }; } if (b) g.push(b.p); }
    noeuds = []; const traits = new Map(), noeud = p => { let i = noeuds.findIndex(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .6); if (i < 0) i = noeuds.push(p) - 1; return i; };
    cases = g.map((s, a) => {
      let l = BORD.map(p => ({ p, v: -1 }));      // v = le voisin de l'autre côté du bord qui part de ce point
      g.forEach((q, b) => { if (b == a) return; const mx = (s[0] + q[0]) / 2, my = (s[1] + q[1]) / 2, dx = s[0] - q[0], dy = s[1] - q[1], d = p => (p[0] - mx) * dx + (p[1] - my) * dy, o = []; l.forEach((u, i) => { const w = l[(i + 1) % l.length], x = d(u.p), y = d(w.p), k = x / (x - y), t = [lerp(u.p[0], w.p[0], k), lerp(u.p[1], w.p[1], k)]; if (x >= 0) { o.push(u); if (y < 0) o.push({ p: t, v: b }); } else if (y >= 0) o.push({ p: t, v: u.v }); }); l = o; });
      const pts = []; l.forEach((u, i) => { const w = l[(i + 1) % l.length]; pts.push(u.p); if (u.v < 0 || Math.hypot(w.p[0] - u.p[0], w.p[1] - u.p[1]) < .6) return; const cle = Math.min(a, u.v) + '-' + Math.max(a, u.v); let t = traits.get(cle);
        if (!t) { const [p, q] = [u.p, w.p], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L, ny = (q[0] - p[0]) / L, z = Math.min(6, L * .13), m = L > 16 ? (L > 34 ? [.13, .27, .4, .56, .71, .86] : [.28, .52, .77]).map((k0, j) => { const k = k0 + h(-.035, .035), e = h(-1, 1) * z * (L > 34 ? 1 : 1.2); return [lerp(p[0], q[0], k) + nx * e, lerp(p[1], q[1], k) + ny * e]; }) : []; t = { a: noeud(p), b: noeud(q), l: [p, ...m, q], L }; traits.set(cle, t); }
        const m = t.l.slice(1, -1); pts.push(...(Math.hypot(t.l[0][0] - u.p[0], t.l[0][1] - u.p[1]) < .6 ? m : m.reverse())); });
      const x = pts.reduce((k, p) => k + p[0], 0) / pts.length, y = pts.reduce((k, p) => k + p[1], 0) / pts.length, ch = new Path2D(); pts.forEach(p => ch.lineTo(...p)); ch.closePath(); return { x, y, pts, ch, R: Math.sqrt(pts.reduce((k, p) => k + (p[0] - x) ** 2 + (p[1] - y) ** 2, 0) / pts.length), la: 1, mat: 0, t: Math.random() };
    });
    bords = [...traits.values()];
  }
  /* la distance de chaque croisement jusqu'à l'endroit touché, en suivant les fissures */
  function part(x, y) {
    const d = noeuds.map(() => 1e9); let o = 0; noeuds.forEach((p, i) => { const q = k => Math.hypot(noeuds[k][0] - x, noeuds[k][1] - y); if (dedans(...p, .97) && q(i) < q(o)) o = i; }); d[o] = 0;
    for (let i = 0; i < noeuds.length; i++) { let ch = false; for (const t of bords) { if (d[t.a] + t.L < d[t.b]) { d[t.b] = d[t.a] + t.L; ch = true; } if (d[t.b] + t.L < d[t.a]) { d[t.a] = d[t.b] + t.L; ch = true; } } if (!ch) break; }
    return { d, r: 0, o: noeuds[o] };
  }

  /* ---------- les matières des œufs les plus rares : chaque morceau est taillé en facettes ---------- */
  const MATIERES = [null, null, null, null, ['#A77BF5', '#8A5AE8', '#C9A8FF', '#7441D6', '#EBDDFF'], ['#3A2230', '#2C1824', '#452A3A', '#23121D', '#523245'], ['#655A80', '#54496E', '#766A93', '#463C5E', '#8478A3'], ['#2A1A78', '#1B1057', '#4326A8', '#120A3E', '#6A4BE0'], ['#150D20', '#0C0714', '#1B1229', '#08040F', '#221733']];
  function facettes(c, q, m) { const P = MATIERES[m], n = q.pts.length, pas = Math.max(2, Math.round(n / 5)); c.lineWidth = .8; for (let i = 0, k = 0; i < n; i += pas, k++) { const f = Math.min(n, i + pas); c.fillStyle = c.strokeStyle = P[(k + Math.floor(q.t * 5)) % (m == 7 ? 5 : m == 4 ? 5 : 4)]; c.beginPath(); c.moveTo(q.x, q.y); for (let j = i; j <= f; j++) c.lineTo(...q.pts[j % n]); c.closePath(); c.fill(); c.stroke(); } }
  /* un morceau tel qu'il est maintenant : sa peau verte, ou sa matière qui l'a gagné */
  function morceau(c, q, eclat = 0) { if (q.mat && q.k >= 1) facettes(c, q, q.mat); else { if (q.mat && q.av) facettes(c, q, q.av); else { c.save(); c.clip(q.ch); c.drawImage(peau, -104, -240, 208, 244); c.restore(); } if (q.mat) { c.save(); c.clip(q.ch); c.beginPath(); c.arc(q.x, q.y, 70 * q.k, 0, PI2); c.clip(); facettes(c, q, q.mat); c.restore(); } } if (eclat > .01) { c.fillStyle = `rgba(255,255,255,${eclat.toFixed(3)})`; c.fill(q.ch); } }

  /* la lumière sur un œuf de matière. Les morceaux encore verts l'ont déjà : on n'éclaire que les autres */
  function eclaire(c) { const p = new Path2D(); let m = 0; for (const q of cases) if (q.la && q.mat && q.k >= .5) { p.addPath(q.ch); m = q.mat; } if (!m) return; c.save(); c.clip(p); c.drawImage(volume(m), -104, -240, 208, 244); c.restore(); }

  /* la lueur est dessinée toute petite puis agrandie : c'est ce qui la rend vraiment floue */
  const FLOU = .25, halo = document.createElement('canvas'); halo.width = 208 * FLOU; halo.height = 244 * FLOU;

  /* ---------- l'œuf entier ---------- */
  /* les fissures telles qu'elles sont maintenant : [les points, la largeur de 0 à 1] */
  function fissures(o) { const l = []; for (const t of bords) { let A = 0, B = 0, w = 0; for (const s of o.sources) { A = Math.max(A, (s.r - s.d[t.a]) / t.L); B = Math.max(B, (s.r - s.d[t.b]) / t.L); w = Math.max(w, 1 - Math.min(s.d[t.a], s.d[t.b]) / Math.max(1, s.r)); } if (A <= 0 && B <= 0) continue; if (A + B >= 1) l.push([t.l, w]); else { if (A > 0) l.push([coupe(t.l, A), w]); if (B > 0) l.push([coupe([...t.l].reverse(), B), w]); } } return l; }
  /* tout ce par quoi la lumière peut passer, en blanc : les trous, et les fissures. C'est la forme exacte des rayons */
  function ouvertures(c, o) { c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; for (const q of cases) if (!q.la) c.fill(q.ch); for (const [p, w] of fissures(o)) { c.lineWidth = 1 + 3 * w; c.beginPath(); p.forEach(q => c.lineTo(...q)); c.stroke(); } }
  /* la forme des morceaux en l'air : ils cachent la lumière */
  function silhouettes(c) { for (const p of vols) { if (p.petit || p.mort >= 1) continue; const co = Math.cos(p.ph), sy = lerp(Math.abs(co) < .07 ? .07 : Math.abs(co), .42, p.plat), k = p.e * p.z; c.save(); c.translate(p.x, p.y); c.scale(k, k * sy); c.rotate(p.th); c.translate(-p.q.x, -p.q.y); c.fill(p.q.ch); c.restore(); } }
  function dessine(c, o) {
    c.save(); c.translate(o.x, o.y); c.rotate(o.a); c.scale(o.e * (1 + o.s * .55), o.e * (1 - o.s)); if (o.trem) c.translate(o.trem * Math.sin(o.t * 91), 0);
    if (!o.mue) c.drawImage(peau, -104, -240, 208, 244); else { for (const q of cases) if (q.la) morceau(c, q, o.mue == 4 ? .5 * Math.max(0, 1 - Math.abs((q.x + q.y * .6 + 400 - (o.t * 420) % 1100)) / 34) : 0); eclaire(c); }
    const lum = o.lum, coul = o.lueur || NOIR;
    /* les fissures : chacune avance le long des morceaux ; un liseré clair d'un côté, et la lumière qui passe quand il y en a */
    c.lineCap = c.lineJoin = 'round'; const l = fissures(o);
    const trace = (k, base, dx = 0, dy = 0) => { for (const [p, w] of l) { c.lineWidth = base + k * w; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x + dx, y + dy)); c.stroke(); } };
    c.save(); c.clip(CONTOUR); if (lum < 1) { c.strokeStyle = 'rgba(4,34,26,.2)'; trace(5.5, 3.4, -.5, -.7); if (!o.mue) { c.strokeStyle = 'rgba(190,247,224,.85)'; trace(1.5, .9, .8, 1.2); } c.strokeStyle = o.mue ? '#0B0614' : '#08281F'; trace(2.3, .9); }
    const P = 1 + .08 * Math.sin(o.t * 5) + 1.1 * (o.pouls || 0); if (lum > .01) { const p = new Path2D(); for (const [t] of l) { p.moveTo(...t[0]); for (let i = 1; i < t.length; i++) p.lineTo(...t[i]); } const g = halo.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, halo.width, halo.height); g.setTransform(FLOU, 0, 0, FLOU, 104 * FLOU, 240 * FLOU); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = coul; g.globalAlpha = .13; for (const w of [24, 19, 14.5, 10.5, 7.5, 5]) { g.lineWidth = w * (.75 + .25 * P); g.stroke(p); } c.globalCompositeOperation = 'screen'; c.globalAlpha = lum; c.drawImage(halo, -104, -240, 208, 244); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } c.restore();
    /* les trous : l'épaisseur de la coquille, puis le dedans */
    for (const q of cases) { if (q.la) continue; c.save(); c.clip(q.ch); if (o.mue) c.fillStyle = MATIERES[o.mue][2]; else { const g = c.createLinearGradient(-90, -200, 80, -20); g.addColorStop(0, '#F4FFFA'); g.addColorStop(.6, '#D3F1E4'); g.addColorStop(1, '#9ED2BE'); c.fillStyle = g; } c.fillRect(-120, -260, 240, 280); c.translate(0, -7); if (o.mue) c.fillStyle = '#0B0614'; else { const g = c.createRadialGradient(20, -90, 10, 10, -105, 125); g.addColorStop(0, '#17624B'); g.addColorStop(.55, '#0D3F30'); g.addColorStop(1, '#041811'); c.fillStyle = g; } c.fill(q.ch); if (lum > .01) { c.globalAlpha = lum; c.fillStyle = coul; c.fill(q.ch); c.globalAlpha = lum * lum; const g = c.createRadialGradient(0, -110, 6, 0, -110, 130); g.addColorStop(0, '#fff'); g.addColorStop(.35, o.coeur || '#fff'); g.addColorStop(1, coul); c.fillStyle = g; c.fill(q.ch); } c.restore(); }
    if (lum > .01) { c.save(); c.clip(CONTOUR); c.globalAlpha = lum; c.strokeStyle = coul; trace(2.5 * P, 1.3); c.strokeStyle = o.coeur || '#fff'; trace(1.7, .5); c.restore(); } c.restore();
  }
  /* ce qui reste de coquille, redessiné par-dessus ce qui sort de l'œuf */
  const reste = m => { const p = new Path2D(); for (const q of cases) if (q.la) p.addPath(q.ch, m); return p; };
  function levre(c, o) { const m = new DOMMatrix().translate(o.x, o.y).rotate(o.a * 180 / Math.PI).scale(o.e * (1 + o.s * .55), o.e * (1 - o.s)).translate(o.trem ? o.trem * Math.sin(o.t * 91) : 0, 0); c.save(); c.clip(reste(m)); dessine(c, o); c.restore(); }
  /* l'œuf ouvert en deux : le fond du bol, derrière ce qui en sort (la coquille qui reste est redessinée devant, avec levre) */
  const DENTELE = Array.from({ length: 13 }, (_, i) => (i % 2 ? -1 : 1) * (5 + 3 * Math.sin(i * 2.3)));
  function bol(c, o, y) { c.save(); c.translate(o.x, o.y); c.rotate(o.a); c.scale(o.e * (1 + o.s * .55), o.e * (1 - o.s)); c.clip(CONTOUR); const g = c.createLinearGradient(0, y - 12, 0, -10); const L = o.mue ? ['#3A2230', '#FFC23C', '#FF5A1F'] : ['#E9FBF3', o.coeur || '#CDF2E1', '#5FBF9A']; L.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.beginPath(); DENTELE.forEach((d, i) => c.lineTo(-104 + i * 208 / 12, y + 4 + d)); c.lineTo(110, 10); c.lineTo(-110, 10); c.fill(); c.restore(); }
  function coupe(p, k) { let r = 0; const d = p.slice(1).map((q, i) => { const v = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); r += v; return v; }), o = [p[0]]; let reste = r * k; for (let i = 0; i < d.length; i++) { if (reste >= d[i]) { o.push(p[i + 1]); reste -= d[i]; continue; } const u = reste / d[i]; o.push([lerp(p[i][0], p[i + 1][0], u), lerp(p[i][1], p[i + 1][1], u)]); break; } return o; }

  /* ---------- les morceaux en l'air : ils tournent sur eux-mêmes, montrent leur dos, rebondissent, se couchent par terre ---------- */
  const vols = [];
  function lache(q, o, v) {      // q = un morceau, o = l'œuf, v = { vx, vy, …}
    const cs = Math.cos(o.a), sn = Math.sin(o.a), X = q.x * o.e, Y = q.y * o.e; const p = { q, mat: q.mat && q.k >= .5 ? q.mat : 0, x: o.x + X * cs - Y * sn, y: o.y + X * sn + Y * cs, e: o.e, th: o.a, vth: h(-3, 3), ph: 0, vph: h(-6, 6), vx: 0, vy: 0, g: 1900, z: 1, vz: 0, plat: 0, t: 0, sol: o.y + h(-8, 34), reste: h(1.1, 2), mort: 0, devant: Math.random() < .62, ...v }; q.la = 0; vols.push(p); return p;
  }
  /* les petits bouts : des écailles irrégulières, et des miettes */
  function eclat(x, y, o, n = 4, f = 1) {
    const vol = (r, m) => { const N = m ? 5 : 5 + Math.floor(h(0, 3)), t0 = h(0, 6), l = Array.from({ length: N }, (_, k) => { const a = t0 + (k + h(-.28, .28)) * PI2 / N, R = r * h(.55, 1.15); return [R * Math.cos(a), R * .8 * Math.sin(a)]; }), ch = new Path2D(); l.forEach(p => ch.lineTo(...p)); ch.closePath(); const d = h(-Math.PI, 0) * .84 - .25, v = h(110, m ? 460 : 340) * f; vols.push({ petit: 1, r, ch, c: o.mue ? MATIERES[o.mue][Math.floor(h(0, 4))] : h(0, 1) < (m ? .45 : .75) ? VERT : FONCE, clair: !o.mue && m && h(0, 1) < .5, x, y, e: o.e, th: h(0, 6), vth: h(-9, 9), ph: h(0, 3), vph: h(-14, 14), vx: v * Math.cos(d), vy: v * Math.sin(d) - 60, g: 1900, z: 1, vz: 0, plat: 0, t: 0, sol: o.y + h(-6, 30), reste: h(.5, 1.3), mort: 0, devant: true, libre: o.vu ? 0 : 1300 }); };
    for (let i = 0; i < n; i++) vol(h(3.6, 8), 0); for (let i = 0; i < n * 3; i++) vol(h(.8, 2.1), 1);
  }
  /* un gros morceau qui tape le sol perd des miettes */
  const effrite = p => { for (let i = 0; i < 4; i++) { const r = h(.8, 2.4), ch = new Path2D(); for (let k = 0; k < 5; k++) { const a = k * PI2 / 5 + h(-.3, .3), R = r * h(.6, 1.1); ch.lineTo(R * Math.cos(a), R * .8 * Math.sin(a)); } ch.closePath(); vols.push({ petit: 1, r, ch, c: p.mat ? MATIERES[p.mat][i] : i % 2 ? VERT : FONCE, clair: !p.mat && i > 1, x: p.x + h(-.7, .7) * p.q.R * p.e, y: p.sol - 1, e: p.e, th: h(0, 6), vth: h(-9, 9), ph: 0, vph: h(-12, 12), vx: h(-130, 130), vy: h(-170, -60), g: 1900, z: 1, vz: 0, plat: 0, t: 0, sol: p.sol + h(-5, 9), reste: h(.5, 1.2), mort: 0, devant: p.devant }); } };
  function avance(dt) {
    for (const p of [...vols]) {
      p.t += dt; if (p.attente > 0) { p.attente -= dt; continue; } if (p.suit) { p.suit(p, dt); p.th += p.vth * dt; p.ph += p.vph * dt; continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.th += p.vth * dt; p.ph += p.vph * dt; p.z += p.vz * dt;
      if (p.y > p.sol && p.vy > 0 && !p.libre) { p.y = p.sol; if (!p.petit && !p.tape && p.vy > 300) { p.tape = 1; effrite(p); } if (p.vy > 170) { p.vy *= -.3; p.vx *= .55; p.vth *= .5; p.vph *= .55; if (p.vy < -90 && !p.petit && p.bruit) p.bruit(p); } else { p.vy = p.vx = p.g = 0; p.vth = p.vph = 0; p.pose = 1; } }
      if (p.pose) { p.plat = Math.min(1, p.plat + dt * 7); if ((p.reste -= dt) < 0) p.mort += dt * 3.4; } if (p.mort >= 1 || p.z > 9 || p.libre && (p.y > p.libre || p.y < -400)) vols.splice(vols.indexOf(p), 1);
    }
  }
  /* leurs ombres : plus le morceau est près du sol, plus elle est petite et sombre */
  let tampon = null;
  function ombres(c) { if (!tampon) { tampon = document.createElement('canvas'); tampon.width = 96; tampon.height = 32; const t = tampon.getContext('2d'), g = t.createRadialGradient(0, 0, 0, 0, 0, 1); [[0, .5], [.4, .38], [.7, .14], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(20,10,38,${a})`)); t.translate(48, 16); t.scale(48, 16); t.fillStyle = g; t.fillRect(-1, -1, 2, 2); } for (const p of vols) { if (p.libre || p.suit || p.attente > 0) continue; const u = Math.max(0, p.sol - p.y) / 150; if (u >= 1) continue; const r = (p.petit ? p.r : p.q.R) * p.e * p.z * (1.45 + u), a = (1 - u) ** 1.6 * (1 - p.mort); if (a < .02) continue; c.globalAlpha = a; c.drawImage(tampon, p.x - r + r * .14, p.sol - r * .2 + r * .16, 2 * r, r * .5); } c.globalAlpha = 1; }
  /* la lumière sur un morceau : elle vient toujours d'en haut à gauche, même quand il tourne. creux = on voit le dedans, la lumière tombe de l'autre côté */
  function relief(c, x, y, R, th, sy, creux, f = 1) { const s = Math.sign(sy) || 1, vx = -.6, vy = -.8 * s, a = -th, dx = (vx * Math.cos(a) - vy * Math.sin(a)) * R * 1.25, dy = (vx * Math.sin(a) + vy * Math.cos(a)) * R * 1.25, m = creux ? -1 : 1, g = c.createLinearGradient(x + m * dx, y + m * dy, x - m * dx, y - m * dy); g.addColorStop(0, `rgba(255,255,255,${(creux ? .55 : .46) * f})`); g.addColorStop(.42, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(3,40,30,0)'); g.addColorStop(1, `rgba(3,40,30,${(creux ? .4 : .42) * f})`); return g; }
  function volent(c, devant) {
    if (!devant) ombres(c);
    for (const p of vols) {
      if (p.devant != devant) continue; const co = Math.cos(p.ph), sy = lerp(Math.abs(co) < .07 ? .07 * (co < 0 ? -1 : 1) : co, (co < 0 ? -1 : 1) * .42, p.plat), k = p.e * p.z; if (p.mort >= 1) continue; c.save(); c.globalAlpha = 1 - p.mort; c.translate(p.x, p.y); c.scale(k, k * sy); c.rotate(p.th);
      /* l'épaisseur : empilée sous le morceau, toujours vers le bas de l'écran */
      const S = Math.sign(sy), bas = -p.th, ux = Math.sin(bas) * S / Math.max(.3, Math.abs(sy)), uy = Math.cos(bas) * S / Math.max(.3, Math.abs(sy)), tranche = (ch, ep, coul, n) => { for (let i = n; i > 0; i--) { c.save(); c.translate(ux * ep * i / n, uy * ep * i / n); c.fillStyle = coul[Math.min(coul.length - 1, i - 1)]; c.fill(ch); c.restore(); } };
      if (p.petit) { const dos = co < 0 || p.clair; if (p.r > 3) tranche(p.ch, 1.5, ['#CBE9DB', '#93C7B1'], 2); c.fillStyle = dos ? '#D8F2E6' : p.c; c.fill(p.ch); if (p.r > 3) { c.fillStyle = relief(c, 0, 0, p.r, p.th, sy, dos, .9); c.fill(p.ch); } c.restore(); continue; }
      const q = p.q, dos = co < 0 && !p.mat; c.translate(-q.x, -q.y); tranche(q.ch, 2.6, p.mat ? [MATIERES[p.mat][0], MATIERES[p.mat][3]] : ['#DFF4EA', '#C3E3D5', '#8FC2AD'], 3);
      if (dos) { c.fillStyle = '#C9EADB'; c.fill(q.ch); } else if (p.mat) facettes(c, q, p.mat); else { c.save(); c.clip(q.ch); c.drawImage(plate, -104, -240, 208, 244); const f = 1 - p.t / .3; if (f > 0) { c.globalAlpha = f; c.drawImage(peau, -104, -240, 208, 244); } c.restore(); }
      c.fillStyle = relief(c, q.x, q.y, q.R, p.th, sy, dos, dos ? 1 : borne(p.t / .3)); c.fill(q.ch); const eclat = p.mat == 4 ? .75 * Math.max(0, 1 - Math.abs(Math.sin(p.ph * 1.5 + q.t * 6)) * 5) : 0; if (eclat > .01) { c.fillStyle = `rgba(255,255,255,${eclat.toFixed(3)})`; c.fill(q.ch); }
      /* la cassure : un filet clair tout autour, comme une vraie coquille cassée */
      c.lineWidth = 1; c.lineJoin = 'round'; c.strokeStyle = p.mat ? 'rgba(255,255,255,.28)' : dos ? 'rgba(255,255,255,.8)' : 'rgba(228,250,240,.75)'; c.stroke(q.ch); c.restore();
    }
  }
  return { HAUT, MATIERES, ombre, volume, peindre, decoupe, part, dessine, ouvertures, silhouettes, reste, levre, bol, dedans, lache, eclat, avance, volent, facettes, vols, get cases() { return cases; }, CONTOUR };
})();
