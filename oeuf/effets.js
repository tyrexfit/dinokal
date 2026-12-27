/* Ce qui n'est pas l'œuf : la couleur du fond, la lave, la météorite, le ciel, et la gueule géante. */
const Fx = (() => {
  const W = 390, M = 60, PI2 = Math.PI * 2, e = { H: 844, T: 0, base: V.bg, nappes: [], jet: null, ciel: null, meteore: null, point: 0, gueule: null };
  const lerp = (a, b, k) => a + (b - a) * k, rond = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, PI2); };
  /* le fond passe d'une couleur à l'autre, d'un bloc */
  function teinte(c, d = .3) { e.nappes.push({ c, d, t: 0 }); }
  function fond(c, dt) {
    c.fillStyle = e.base; c.fillRect(-M, -M, W + 2 * M, e.H + 2 * M);
for (const n of [...e.nappes]) { n.t += dt; const k = Math.min(1, n.t / n.d); c.globalAlpha = k * k * (3 - 2 * k); c.fillStyle = n.c; c.fillRect(-M, -M, W + 2 * M, e.H + 2 * M); c.globalAlpha = 1; if (k >= 1) { e.base = n.c; e.nappes.splice(0, e.nappes.indexOf(n) + 1); } }
    if (e.ciel) ciel(c, e.ciel);
  }
  /* le ciel du Big Bang : tout part d'un seul point, très vite, puis dérive presque sans bouger */
  const etoiles = () => Array.from({ length: 150 }, () => ({ a: Math.random() * PI2, d: Math.random() ** .6, r: .7 + 2.1 * Math.random() ** 4, o: .35 + .65 * Math.random(), v: Math.random() * 6 }));
  function ciel(c, s) { const R = Math.hypot(W / 2, e.H / 2) + 20, u = e.T - s.t0, k = 1 - Math.exp(-3.4 * u); for (const q of s.l) { const D = R * q.d * k * (1 + .012 * u), x = W / 2 + D * Math.cos(q.a), y = s.y + D * Math.sin(q.a), file = R * q.d * .16 * Math.exp(-3.4 * u); c.globalAlpha = q.o * s.k * (.75 + .25 * Math.sin(u * 1.7 + q.v)); c.strokeStyle = '#FFF6E2'; c.lineWidth = q.r * 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - file * Math.cos(q.a), y - file * Math.sin(q.a) + .01); c.stroke(); } c.globalAlpha = 1; }
  /* le jet : une colonne épaisse, arrondie en haut, qui retombe */
  function jet(c, j) { const h = j.h * j.k; ['#D9301F', '#FF6A1F', '#FFC23C'].forEach((q, i) => { const w = (46 - 15 * i) * (.55 + .45 * j.k), y1 = j.y - h; c.fillStyle = q; c.beginPath(); for (let y = j.y; y >= y1; y -= 12) { const u = (j.y - y) / Math.max(1, h); c.lineTo(j.x - w * (1 - .28 * Math.sin(Math.PI * u)) + 5 * Math.sin(y / 46 + e.T * 15 + i), y); } c.arc(j.x + 5 * Math.sin(y1 / 46 + e.T * 15 + i), y1, w, Math.PI, 0); for (let y = y1; y <= j.y; y += 12) { const u = (j.y - y) / Math.max(1, h); c.lineTo(j.x + w * (1 - .28 * Math.sin(Math.PI * u)) + 5 * Math.sin(y / 46 + e.T * 15 + i), y); } c.fill(); }); }
  /* ---------- la lumière ----------
     Une lampe est cachée dans l'œuf. On dessine d'abord la forme exacte de ce qui est ouvert (les trous faits par les coups, les fissures), puis on l'étire vers l'extérieur depuis la lampe : chaque rayon garde la forme du trou ou de la fissure d'où il sort, et s'éteint en s'éloignant.
     Quand l'œuf éclate, la lampe apparaît et ce sont les morceaux en l'air qui coupent la lumière. Plus c'est rare, plus les rayons vont loin. Aucun pour Caillou.
     Première liste : les couleurs tant que l'œuf est là. Deuxième : celles de son ouverture. */
  const COULEURS = [[], [['#FFC85A', '#FFE7A8'], ['#FFF3CF', '#FFD98A']], [['#FFC53A', '#FFF0B8'], ['#FFF6D8', '#FFD56A']], [['#7FB4FF', '#C9E4FF', '#6FE0F2'], ['#FFFFFF', '#9CC4FF', '#A8F0F5']], [['#C79BFF', '#FFB3EA', '#9DB4FF'], ['#FFFFFF', '#CDB0FF', '#FFC2EE']],
    [['#FF8A3D', '#FFC94F', '#FF5A36'], ['#FFF3CF', '#FFA44F', '#FFD25A']], [['#FF9A3A', '#FFDF85', '#FF6A48'], ['#FFD98A', '#FFFFFF', '#9DF0E6']], [['#FF6FB0', '#8E7BFF', '#4FD6FF', '#FFDB78'], ['#FF8FC4', '#6FDBFF', '#FFE08A', '#A996FF']], [['#FF4A26', '#FF9A4A', '#E0203A'], ['#FF5A36', '#FFB070', '#E8304A']]];
  const LOIN = [1, 2.5, 3, 3.6, 4.2, 4.8, 5.5, 6.2, 7], FORT = [0, .8, .86, .9, .93, .95, .97, .98, 1];
  /* les couleurs se mélangent par la teinte, comme sur un arc-en-ciel : jamais de gris entre deux */
  const tsl = c => { const [r, v, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, v, b), m = Math.min(r, v, b), d = M - m, l = (M + m) / 2; return [d ? 60 * (M == r ? ((v - b) / d + 6) % 6 : M == v ? (b - r) / d + 2 : (r - v) / d + 4) : -1, d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0, l * 100]; };
  const melange = (a, b, k) => { const h = a[0] < 0 ? b[0] : b[0] < 0 ? a[0] : (a[0] + (((b[0] - a[0]) % 360 + 540) % 360 - 180) * k + 360) % 360; return [h, a[0] < 0 && b[0] >= 0 ? b[1] : b[0] < 0 ? a[1] : lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };
  const PALETTES = COULEURS.map(n => n.map(l => l.map(tsl))), R = { n: 0, fin: 0, y: 420, loin: 1, fort: 0, coup: 0, eteint: 1, t: 0, p: null, ici: 0 };
  /* n = la rareté, fin = 1 quand l'œuf est ouvert */
  function rayons(n, fin = 0) { Object.assign(R, { n, fin, eteint: 0, coup: 1, t: 0, p: null, ici: 0 }); }
  /* quand le personnage est là, la lumière prend les couleurs de son skin */
  const couleurs = l => { R.p = l.map(tsl); }, eclair = (k = 1) => { R.coup = 1.4; e.flash = k; };
  const lampe = y => { R.y = y; };      // la lampe change de place d'un coup
  const eteins = (v = 6) => { R.eteint = v; };
  function avanceRayons(dt, y, colle) { const vers = (a, b, v) => a + (b - a) * (1 - Math.exp(-dt * v)); R.t += dt; R.y = colle ? y : vers(R.y, y, 9); R.loin = vers(R.loin, R.eteint ? 1 : LOIN[R.n] * (R.fin ? 1.25 : 1), R.eteint || (R.fin ? 12 : 7)); R.fort = vers(R.fort, R.eteint ? 0 : FORT[R.n], R.eteint || (R.fin ? 20 : 9)); R.coup = vers(R.coup, 0, 3.4); R.ici = vers(R.ici, R.p ? 1 : 0, 4); if (R.eteint && R.fort < .004) R.fort = 0; }
  /* trois petits calques : la forme, puis la forme étirée (deux qui se passent le relais). L'étirement double à chaque passage : six passages valent soixante-quatre copies */
  const PETIT = .5, calque = () => { const t = document.createElement('canvas'); return { t, k: t.getContext('2d') }; }; let A = calque(), B = calque(); const C = calque();
  const vierge = () => { const w = W * PETIT, h = Math.ceil(e.H * PETIT); for (const q of [A, B, C]) if (q.t.width != w || q.t.height != h) { q.t.width = w; q.t.height = h; } const k = A.k; k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, w, h); k.setTransform(PETIT, 0, 0, PETIT, 0, 0); return k; };
  function etire(x, y, zoom, bout) { x *= PETIT; y *= PETIT; for (let i = 5; i >= 0; i--) { const u = 2 ** i / 63, z = zoom ** u, k = B.k; k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'copy'; k.drawImage(A.t, 0, 0); k.globalCompositeOperation = 'lighter'; k.globalAlpha = bout ** u; k.setTransform(z, 0, 0, z, x * (1 - z), y * (1 - z)); k.drawImage(A.t, 0, 0); [A, B] = [B, A]; } }
  /* l'air n'est pas partout pareil : des rayons plus forts, d'autres plus faibles, qui glissent très lentement */
  const cone = !!C.k.createConicGradient, air = [31, 47].map(n => { const t = document.createElement('canvas'), k = t.getContext('2d'); t.width = t.height = 512; if (cone) { const l = Array.from({ length: n }, () => Math.min(1, .5 + .75 * Math.random())), g = k.createConicGradient(0, 256, 256); for (let i = 0; i <= n; i++) g.addColorStop(i / n, `rgba(255,255,255,${l[i % n].toFixed(3)})`); k.fillStyle = g; } else k.fillStyle = '#fff'; k.fillRect(0, 0, 512, 512); return t; });
  /* la couleur : elle tourne lentement autour de la lampe, et tout près elle est blanche de chaleur */
  function teins(x, y, blanc, bout, sol = 0, fois = 1) {
    const k = C.k, w = C.t.width, h = C.t.height, T = e.T, P = R.p || PALETTES[R.n][R.fin]; x *= PETIT; y *= PETIT; k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'copy'; k.drawImage(A.t, 0, 0); k.globalCompositeOperation = 'source-in';
    const ton = u => { u = (u % 1 + 1) % 1 * P.length; const i = Math.floor(u), f = u - i, [t, s, l] = melange(P[i], P[(i + 1) % P.length], f * f * (3 - 2 * f)); return `hsl(${Math.max(0, t).toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%)`; };
    if (cone) { const g = k.createConicGradient(0, x, y); for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, ton(i / 24 * 2 + T * .06)); k.fillStyle = g; } else k.fillStyle = ton(T * .06); k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = 'source-atop'; const g = k.createRadialGradient(x, y, 0, x, y, blanc * PETIT); [[0, 1], [.35, .85], [.7, .3], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,254,248,${a})`)); k.fillStyle = g; k.fillRect(0, 0, w, h);
    if (cone) { k.globalCompositeOperation = 'destination-in'; const L = 2.1 * Math.max(w, h); air.forEach((t, i) => { for (let j = 0; j < fois; j++) { k.setTransform(1, 0, 0, 1, x, y); k.rotate((i ? -T * .045 : T * .06) + 1.9 * j); k.drawImage(t, -L / 2, -L / 2, L, L); } }); }
    /* les rayons se fondent dans l'air, ils ne s'arrêtent pas d'un coup */
    k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'destination-in'; const f = k.createRadialGradient(x, y, 0, x, y, bout * PETIT); [[0, 1], [.24, 1], [.42, .78], [.6, .46], [.8, .16], [1, 0]].forEach(([p, a]) => f.addColorStop(p, `rgba(0,0,0,${a})`)); k.fillStyle = f; k.fillRect(0, 0, w, h);
    /* par terre, il ne reste qu'une lueur : la lumière ne traverse pas le sol */
    if (sol) { k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'destination-out'; const a = (sol - 26) * PETIT, g = k.createLinearGradient(0, a, 0, a + 120 * PETIT); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.35, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,.86)'); k.fillStyle = g; k.fillRect(0, a, w, h - a); }
  }
  const pose = (c, o) => { c.save(); c.imageSmoothingQuality = 'medium'; c.globalAlpha = Math.min(1, o); c.drawImage(C.t, 0, 0, W, C.t.height / PETIT); c.restore(); };
  /* l'œuf est ouvert : la lampe est à nu, les morceaux en l'air la cachent par endroits */
  function rais(c) {
    /* ici = le personnage est là : la lampe est derrière lui, plus grande, et les rayons vont jusqu'aux bords de l'écran */
    if (R.fort < .004 || !R.fin) return; const k = vierge(), v = R.ici, r = lerp(104 * (1 - .42 * Math.min(1, R.t / .5)), 118, v) * (1 + .25 * R.coup), x = W / 2, y = R.y, g = k.createRadialGradient(x, y, 0, x, y, r); [[0, .6], [.6, .5], [.85, .3], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); k.fillStyle = g; rond(k, x, y, r); k.fill();
    k.globalCompositeOperation = 'destination-out'; k.fillStyle = '#000'; Oeuf.silhouettes(k); etire(x, y, R.loin * lerp(1.7, 1.5, v), .04); teins(x, y, 150 * (1 + .6 * R.coup), lerp(150 * R.loin, 620, v) * (1 + .2 * R.coup), 0, 2); pose(c, R.fort * (1 + .2 * R.coup));
    if (!R.eteint) { const r = 74 * (1 + .9 * R.coup), g = c.createRadialGradient(x, y, 0, x, y, r); [[0, 1], [.28, .95], [.5, .5], [.75, .14], [1, 0]].forEach(([p, o]) => g.addColorStop(p, `rgba(255,253,244,${o})`)); c.fillStyle = g; rond(c, x, y, r); c.fill(); }
  }
  /* l'œuf est encore là : la lumière sort par les trous et les fissures. En deux temps : dans l'air (tour = 0, avant de dessiner l'œuf), puis sur la coquille (tour = 1), où elle passe comme une brume légère pour qu'on voie toujours l'œuf dessous. o = l'œuf, sol = la hauteur du sol */
  let lieu = null;
  function sort(c, o, tour, sol) {
    if (R.fort < .004) { lieu = null; return; } const T = e.T;
    if (!tour) {
      const k = vierge(), m = lieu = new DOMMatrix().translate(o.x + (o.trem ? o.trem * Math.sin(o.t * 91) : 0), o.y).rotate(o.a * 180 / Math.PI).scale(o.e * (1 + o.s * .55), o.e * (1 - o.s));
      /* la lampe se balance doucement dans l'œuf : tous les rayons bougent avec elle */
      const l = m.transformPoint(new DOMPoint(13 * Math.sin(T * .55) + 5 * Math.sin(T * 1.3 + 1), -104 + 11 * Math.sin(T * .42 + 2))); k.transform(m.a, m.b, m.c, m.d, m.e, m.f); k.globalAlpha = .5; Oeuf.ouvertures(k, o); k.globalAlpha = 1;
      etire(l.x, l.y, R.loin * (1 + .3 * R.coup), .05); teins(l.x, l.y, 105 * o.e * (1 + .5 * R.coup), 112 * o.e * R.loin * (1 + .2 * R.coup), sol); pose(c, R.fort * (1 + .3 * R.coup)); return;
    }
    if (!lieu) return; const p = new Path2D(); p.addPath(Oeuf.CONTOUR, lieu); c.save(); c.clip(p); const g = 112 * o.e, x = Math.max(0, Math.floor((o.x - g) / 2) * 2), y = Math.max(0, Math.floor((o.y - 262 * o.e) / 2) * 2), z = [x, y, Math.min(W, Math.ceil(o.x + g)) - x, Math.min(e.H, Math.ceil(o.y + 22 * o.e)) - y]; c.globalAlpha = R.fort * (.27 + .35 * R.coup); if (z[2] > 0 && z[3] > 0) c.drawImage(C.t, ...z.map(v => v * PETIT), ...z); c.restore();
  }
  /* la météorite : l'œuf de pierre en feu, et sa traîne */
  function meteore(c, m, pierre) { c.save(); c.translate(m.x, m.y); c.save(); c.rotate(m.a); [['#E8402A', 1, 1.12], ['#FF8A24', .72, .84], ['#FFE08A', .44, .56]].forEach(([q, l, w], j) => { const L = 470 * l * m.e, r = 100 * w * m.e; c.fillStyle = q; c.beginPath(); c.moveTo(0, -r); for (let i = 1; i <= 14; i++) { const u = i / 14; c.lineTo(L * u, -r * (1 - u) ** .8 + r * .16 * u * Math.sin(u * 9 - e.T * 26 + j)); } for (let i = 13; i >= 0; i--) { const u = i / 14; c.lineTo(L * u, r * (1 - u) ** .8 + r * .16 * u * Math.sin(u * 9 - e.T * 26 + j + 2)); } c.arc(0, 0, r, Math.PI / 2, -Math.PI / 2); c.fill(); }); c.restore(); pierre(c, m); c.restore(); }
  /* la gueule géante : on est dedans */
  function gueule(g, c) {
    const H = e.H, mi = H / 2, yT = mi - g.o, yB = mi + g.o, l = W / 7, d = 46, X0 = -M, X1 = W + M, D = g.dents ?? 1; c.save(); if (g.noir) { c.globalAlpha = g.noir; c.fillStyle = g.c; c.fillRect(X0, -M, X1 - X0, H + 2 * M); c.globalAlpha = 1; }
    const rang = (y, s) => { c.globalAlpha = D; c.fillStyle = g.ivoire; c.beginPath(); for (let x = X0 - (s > 0 ? 0 : l / 2) - l + (M % l ? l - M % l : 0); x < X1 + l; x += l) { c.moveTo(x, y - 2 * s); c.lineTo(x + l, y - 2 * s); c.lineTo(x + l / 2, y + d * s); } c.fill(); c.globalAlpha = 1; };
    rang(yB, -1); c.fillStyle = g.c; c.fillRect(X0, yB, X1 - X0, H + 2 * M); rang(yT, 1); c.fillStyle = g.c; c.fillRect(X0, yT - H - 2 * M, X1 - X0, H + 2 * M);
    /* la braise de l'œil : elle s'ouvre, elle regarde de côté */
    const k = 1 - g.cligne; if (k > .02) { c.translate(140 + 62 * (Math.cos(g.regard) - 1) / 2 * -1, yT - 176); c.scale(1, k); const bat = 1 + .05 * Math.sin(e.T * 5); c.fillStyle = '#FF5A1F'; rond(c, 0, 0, 40 * bat); c.fill(); c.fillStyle = '#FFD27A'; rond(c, 6 * -Math.cos(g.regard) * -1, 0, 19 * bat); c.fill(); } c.restore();
  }
  /* derrière les cartes, puis devant */
  function derriere(c, dt) { fond(c, dt); }
  function devant(c, dt, pierre) { if (e.flash > .01) { c.fillStyle = `rgba(255,253,244,${(.85 * e.flash).toFixed(3)})`; c.fillRect(-M, -M, W + 2 * M, e.H + 2 * M); e.flash *= Math.exp(-dt * 9); } if (e.meteore) meteore(c, e.meteore, pierre); if (e.point > .1) { c.fillStyle = '#FFF6E2'; rond(c, W / 2, e.pointY, e.point); c.fill(); } if (e.gueule) gueule(e.gueule, c); }
  const vide = () => { Object.assign(R, { n: 0, fin: 0, loin: 1, fort: 0, coup: 0, eteint: 1, p: null }); Object.assign(e, { flash: 0, nappes: [], jet: null, ciel: null, meteore: null, point: 0, gueule: null }); };
  return { e, get ouvert() { return R.fin; }, rayons, couleurs, eclair, lampe, eteins, avanceRayons, rais, sort, teinte, etoiles, derriere, devant, jet, vide, calme: matchMedia('(prefers-reduced-motion:reduce)').matches };
})();
