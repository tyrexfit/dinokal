/* Les décors : ce qui arrive autour de l'œuf, et qui reste là pendant qu'on découvre. Un par rareté, de Caillou à Météorite (le Big Bang a son ciel et Extinction sa gueule, dans effets.js).
   Des formes à plat, comme Rex. Trois passages par image : derriere (avant l'œuf), milieu (juste après lui), devant (par-dessus tout, sauf les boutons).
   jeu.js pose un décor, puis fait avancer ses réglages (k, haut…) ; « part » le range vers le bas à la fin. */
const Decor = (() => {
  const W = 390, M = 60, PI2 = Math.PI * 2, e = Fx.e, NOIR = '#16092B';
  const lerp = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), h = (a, b) => a + Math.random() * (b - a), au = l => l[Math.floor(Math.random() * l.length)];
  /* arrive vite, dépasse un peu, se pose */
  const ressort = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.5 * k) * Math.cos(8 * k) * (1 - k ** 4), sort = k => 1 - (1 - borne(k)) ** 4;
  let d = null, objets = [];      // d = le décor ; objets = ce qui vole, rebondit, puis reste par terre
  const vie = () => Fx.calme ? 0 : e.T;      // ce qui bouge sans fin : vagues, reflets. À l'arrêt si le téléphone demande moins de mouvement

  /* ---------- les formes ---------- */
  const rond = (c, x, y, r, q) => { c.fillStyle = q; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, PI2); c.fill(); };
  const ovale = (c, x, y, a, b, q, t = 0) => { c.fillStyle = q; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), t, 0, PI2); c.fill(); };
  const poly = (c, l, q) => { c.fillStyle = c.strokeStyle = q; c.lineWidth = .7; c.lineJoin = 'round'; c.beginPath(); l.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); c.stroke(); };
  /* une forme ronde un peu irrégulière, dessinée une fois pour toutes */
  const molle = (a, b, jeu = .07, n = 9, plat = 0) => { const t0 = h(0, 6), l = Array.from({ length: n }, (_, i) => { const t = t0 + i * PI2 / n, r = 1 + h(-jeu, jeu), y = b * r * Math.sin(t); return [a * r * Math.cos(t), plat && y > b * plat ? b * plat + (y - b * plat) * .3 : y]; }), p = new Path2D(), m = i => { const u = l[i % n], v = l[(i + 1) % n]; return [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; }; p.moveTo(...m(0)); for (let i = 1; i <= n; i++) p.quadraticCurveTo(...l[i % n], ...m(i)); p.closePath(); return p; };
  /* un galet : sa couleur, la lumière en haut à gauche, quelques points */
  const GRIS = [['#A3B5AC', '#C4D1CA', '#8A9E94'], ['#8FA39A', '#AFC0B8', '#788D83'], ['#B9C7C0', '#D8E2DD', '#9FB1A8'], ['#74897F', '#96A99F', '#60756B']];
  function galet(a, b) { const f = molle(a, b, .06, 9, .72), q = au(GRIS), pts = Array.from({ length: 3 }, () => [h(-.55, .6) * a, h(-.1, .5) * b, h(.045, .085) * a]); return c => { c.save(); c.fillStyle = q[2]; c.fill(f); c.clip(f); c.translate(-a * .08, -b * .17); c.fillStyle = q[0]; c.fill(f); ovale(c, -a * .36, -b * .46, a * .36, b * .17, q[1], -.22); for (const [x, y, r] of pts) rond(c, x, y, r, q[2]); c.restore(); }; }
  /* un os de dessin animé ; trait : son contour, quand le fond est clair */
  function os(l, g, trait = 0) { const f = new Path2D(), r = g * .98, y = g * .62; f.rect(-l, -g * .5, 2 * l, g); for (const s of [-1, 1]) for (const t of [-1, 1]) { f.moveTo(s * l + r, t * y); f.arc(s * l, t * y, r, 0, PI2); } return c => { if (trait) { c.strokeStyle = NOIR; c.lineWidth = trait; c.stroke(f); } c.save(); c.fillStyle = '#DDD2BC'; c.fill(f); c.clip(f); c.translate(-g * .1, -g * .34); c.fillStyle = '#FFFBF0'; c.fill(f); c.restore(); }; }
  /* un éclat à facettes : deux ou trois tons, comme une pierre taillée */
  function eclat(r, tons) { const n = 5 + Math.floor(h(0, 3)), t0 = h(0, 6), l = Array.from({ length: n }, (_, i) => { const t = t0 + (i + h(-.25, .25)) * PI2 / n, R = r * h(.7, 1.1); return [R * Math.cos(t), R * Math.sin(t)]; }), m = [h(-.2, .2) * r, h(-.3, .1) * r], q = l.map(() => au(tons)); return c => l.forEach((p, i) => poly(c, [m, p, l[(i + 1) % n]], q[i])); }
  const vague = (c, y, a, f, p, bas, q) => { c.fillStyle = q; c.beginPath(); c.moveTo(-M, bas); for (let x = -M; x <= W + M; x += 10) c.lineTo(x, y + a * Math.sin(x * f + p) + a * .4 * Math.sin(x * f * 2.3 + p * 1.7)); c.lineTo(W + M, bas); c.fill(); };

  /* ---------- ce qui vole : { x, y, vx, vy, g, th, vth, sol, rebond, devant, libre } ; il tombe, rebondit, se couche et reste ---------- */
  function lance(dessin, o) { const p = { x: 195, y: 400, vx: 0, vy: 0, g: 1700, th: 0, vth: 0, e: 1, sol: 1e4, rebond: .36, couche: 0, t: 0, attente: 0, pose: 0, large: 20, ...o, dessin }; objets.push(p); return p; }
  function avance(dt) {
    for (const p of objets) {
      if (p.attente > 0) { p.attente -= dt; continue; } p.t += dt; if (p.suit) { p.suit(p, dt); continue; } if (p.pose) { p.th += (p.couche - p.th) * (1 - Math.exp(-dt * 16)); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.th += p.vth * dt;
      if (p.y > p.sol && p.vy > 0) { p.y = p.sol; if (p.bruit) p.bruit(p); if (p.vy > 210) { p.vy *= -p.rebond; p.vx *= .55; p.vth *= .5; } else { p.pose = 1; p.couche = p.plat ? Math.round(p.th / Math.PI) * Math.PI + p.plat : p.th; } }
    }
    objets = objets.filter(p => p.y < e.H + 240 && !p.mort);
  }
  function vols(c, devant) { for (const p of objets) { if (!!p.devant != devant || p.attente > 0) continue; if (p.ombre && p.sol < 9e3) { const u = borne((p.sol - p.y) / 260); c.globalAlpha = .14 * (1 - u); ovale(c, p.x, p.sol + p.ombre, p.large * p.e * (1 + .3 * u), 4.5, NOIR); c.globalAlpha = 1; } c.save(); c.translate(p.x, p.y); c.rotate(p.th); c.scale(p.e, p.e); p.dessin(c, p); c.restore(); } }

  /* ---------- 1. Caillou : un éboulis de galets, et la poussière qui se lève ---------- */
  function eboulis(o) {
    const S = o.sol, R = [[-150, 0, 33, 22], [-88, 0, 38, 26], [-14, 0, 41, 28], [66, 0, 37, 25], [138, 0, 34, 23], [-112, 1, 25, 17], [-48, 1, 31, 21], [30, 1, 30, 21], [96, 1, 24, 16], [-8, 2, 23, 16]].slice(0, o.petit ? 9 : 10);
    /* chacun a sa place dans le tas : il y tombe, rebondit une fois, et ne bouge plus */
    R.forEach(([x, r, a, b], i) => { const X = 195 + x + h(-5, 5), Y = S - b * .74 - [0, 33, 62][r] + h(-2, 2), x0 = 195 + x * .3 + h(-20, 20), y0 = o.y + h(-70, 40), t1 = .3 + .07 * r + h(0, .05), tour = h(-2.4, 2.4), incl = h(-.1, .1); lance(galet(a, b), { x: x0, y: y0, attente: .03 + i * .016 + r * .05, suit: (p, dt) => { const u = p.t / t1, v = (p.t - t1) / .2; p.x = lerp(x0, X, borne(p.t / (t1 + .2))); p.th = incl + tour * (1 - borne(p.t / (t1 + .14))); p.y = u < 1 ? lerp(y0, Y, u * u) : v < 1 ? Y - 15 * 4 * v * (1 - v) : Y; if (u >= 1 && !p.tape) { p.tape = 1; o.bruit?.(p.x, r); } } }); });
    d.bouffees = Array.from({ length: 11 }, (_, i) => ({ x: 195 + (i - 5) * 34 + h(-12, 12), y: S - h(0, 16), r: h(20, 36), t: h(0, .1), dx: (i - 5) * h(5, 9), dy: h(-26, -8) }));
  }
  /* des ronds qui gonflent et se vident : la poussière d'un dessin animé */
  function poussiere(c) { if (!d.bouffees) return; const q = V.nuit ? '#1F4F3E' : '#E9FAF0'; for (const b of d.bouffees) { const u = (e.T - d.t0 - d.retard - b.t) / .62; if (u <= 0 || u >= 1) continue; const s = sort(u * 1.5), x = b.x + b.dx * s, y = b.y + b.dy * s, r = b.r * s; c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, PI2); if (u > .35) { const k = sort((u - .35) / .65); c.moveTo(x + r * k * 1.02, y); c.arc(x + r * .1 * (1 - k), y - r * .1 * (1 - k), r * k * 1.02, 0, PI2, true); } c.fill('evenodd'); } }

  /* ---------- 2. Squelette : la moitié basse reste un bol, les os sautent ---------- */
  function osselets(o) { const l = [[-1, 31, 10], [1, 28, 9.5], [-1, 21, 7.5], [1, 33, 10.5], [-1, 17, 6.5], [1, 19, 7], [-1, 26, 9], [1, 15, 6]]; l.forEach(([s, a, g], i) => { const loin = [104, 92, 72, 122, 128, 74, 138, 142][i]; lance(os(a, g), { x: 195 + s * h(4, 26), y: o.y, vx: s * loin / h(.86, .98), vy: h(-820, -600), th: h(0, 6), vth: s * h(6, 12), sol: o.sol - g * 1.1 + (i % 3) * 9 - 8, rebond: .34, plat: s * h(.06, .3), e: 1, devant: i % 2 == 0, ombre: g * 1.2, large: a * 1.25, attente: .02 * i, bruit: o.bruit }); }); }
  /* un double : sa carte éclate en n os, qui retombent tout autour de Rex */
  function butin(o) { for (let i = 0; i < o.n; i++) { const s = i % 2 ? 1 : -1, a = h(12, 21), g = a * h(.31, .36); lance(os(a, g, 4), { x: o.x + s * h(0, 44), y: o.y + h(-70, 50), vx: s * h(12, 140), vy: h(-560, -160), th: h(0, 6), vth: s * h(4, 12), g: 1900, sol: o.sol + h(-6, 22) - g, rebond: .38, plat: s * h(.04, .3), devant: i % 3 > 0, ombre: g * 1.3, large: a * 1.2, attente: h(0, .06), bruit: o.bruit }); } }

  /* ---------- 3. Ambre : la résine coule d'en haut, prend tout ce qui vole, puis casse ---------- */
  const RESINE = ['#9C4E0C', '#DB7F14', '#F7A524'];
  const gouttes = () => [[[6, 34, 196], [72, 27, 104], [132, 30, 84], [206, 26, 50], [268, 33, 92], [330, 27, 128], [394, 34, 214]], [[-6, 30, 132], [42, 22, 58], [100, 25, 62], [166, 21, 32], [232, 24, 52], [300, 22, 48], [360, 27, 104]]].map(l => l.map(([x, w, L]) => ({ x, w, L, r: h(0, .16), p: h(0, 6) })));
  function coulure(c, l, y0, q, q2, k, sors) { const T = vie(); c.fillStyle = q; c.beginPath(); c.moveTo(-M, -M - 200); c.lineTo(-M, y0); l.forEach((g, i) => { const L = g.L * ressort(borne((k * 1.16 - g.r) / 1)) * (1 + .035 * Math.sin(T * .9 + g.p)) - 260 * sors, a = g.x - g.w, b = g.x + g.w, w = g.w * .74, y = Math.max(y0 - 20, y0 + L); c.quadraticCurveTo(a - 3, y0, a + (g.w - w) * .55, y0 + (y - y0) * .28); c.lineTo(g.x - w, y - w); c.arc(g.x, y - w, w, Math.PI, 0, true); c.lineTo(b - (g.w - w) * .55, y0 + (y - y0) * .28); const n = l[i + 1]; c.quadraticCurveTo(b + 3, y0, n ? (b + n.x - n.w) / 2 : W + M, y0 - 3); }); c.lineTo(W + M, -M - 200); c.fill(); if (!q2) return; for (const g of l) { const L = g.L * ressort(borne((k * 1.16 - g.r) / 1)) - 260 * sors; if (L < 24) continue; c.strokeStyle = q2; c.lineWidth = 5.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(g.x - g.w * .36, y0 + L * .34); c.lineTo(g.x - g.w * .36, y0 + L - g.w * .95); c.stroke(); } }
  /* en bas, elle fait une flaque */
  function flaque(c) { const k = ressort(borne(d.k * 1.3 - .3)), y = d.sol - 26 + (1 - k) * 150 + d.sors * 260; vague(c, y, 5, .019, .6 + vie() * .35, e.H + M, RESINE[0]); vague(c, y + 22, 5, .022, 2.4 - vie() * .3, e.H + M, RESINE[1]); }
  /* la goutte qui enferme tout : on voit au travers, avec ses bulles et un moustique */
  function goutte(c) {
    const g = d.goutte; if (!g || g.k <= 0) return; const { x, y } = g, k = ressort(g.k), a = g.a * k, b = g.b * k, f = new Path2D(), T = vie(); for (let i = 0; i <= 40; i++) { const t = i * PI2 / 40, s = Math.sin(t), co = Math.cos(t), r = 1 + .018 * Math.sin(3 * t + T * 2.2) * (1 - g.dur) + (s < 0 ? .05 * (-s) ** 4 : 0); f.lineTo(x + a * r * Math.sign(co) * Math.abs(co) ** .78, y + b * r * Math.sign(s) * Math.abs(s) ** .84); } f.closePath();
    c.save(); c.globalAlpha = .86; c.fillStyle = '#FFAE1F'; c.fill(f); c.clip(f); c.globalAlpha = .6; c.strokeStyle = '#D9720C'; c.lineWidth = 26; c.stroke(f); c.globalAlpha = .9; c.strokeStyle = '#FFE7A6'; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.ellipse(x, y, a * .8, b * .84, 0, Math.PI * 1.06, Math.PI * 1.36); c.stroke(); c.beginPath(); c.ellipse(x, y, a * .8, b * .84, 0, Math.PI * 1.41, Math.PI * 1.45); c.stroke();
    c.globalAlpha = .75; for (const [u, v, r] of [[.62, .5, 9], [.45, .68, 6], [.72, .3, 5], [-.62, .56, 7], [-.4, .76, 4.5], [.3, -.78, 6]]) { c.strokeStyle = '#FFE7A6'; c.lineWidth = 3; c.beginPath(); c.arc(x + u * a, y + v * b, r * k, 0, PI2); c.stroke(); } c.globalAlpha = 1; c.save(); c.translate(x + a * .62, y - b * .62); c.rotate(.5); c.scale(k, k); moustique(c, 0); c.restore();
    if (g.fend > 0) { c.strokeStyle = '#FFF6DC'; c.lineWidth = 4; c.lineJoin = 'round'; for (const l of g.fentes) { c.beginPath(); const n = Math.max(1, (l.length - 1) * g.fend); for (let i = 0; i <= Math.ceil(n); i++) { const u = l[Math.min(i, l.length - 1)], v = l[Math.max(0, i - 1)], q = Math.min(1, n - i + 1); c.lineTo(x + a * lerp(v[0], u[0], q), y + b * lerp(v[1], u[1], q)); } c.stroke(); } } c.restore();
  }
  function moustique(c, vole) { const b = vole ? Math.abs(Math.sin(e.T * 60)) : 1; c.strokeStyle = NOIR; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round'; for (const [x, s] of [[-5, -1], [1, -1], [6, 1], [-2, 1]]) { c.beginPath(); c.moveTo(x, 1); c.lineTo(x + s * 5, 10); c.lineTo(x + s * 9, 17); c.stroke(); } c.beginPath(); c.moveTo(13, 1); c.lineTo(24, 8); c.stroke(); ovale(c, -7, 2, 12, 4, NOIR, -.12); rond(c, 5, -2, 6, NOIR); rond(c, 12, 0, 4.2, NOIR); ovale(c, -6, -10 * b, 13, 4.6, '#FFF3CF', .55); ovale(c, 0, -13 * b, 13, 4.6, '#FFE7A6', 1.05); }
  function casseGoutte(bruit) {
    const g = d.goutte, tons = ['#FFB21F', '#FFCF66', '#EE9216', '#FFE3A0']; for (let i = 0; i < 22; i++) { const t = i * PI2 / 22 + h(-.1, .1), r = h(.5, .98), co = Math.cos(t), s = Math.sin(t); lance(eclat(h(12, 27), tons), { x: g.x + g.a * r * co, y: g.y + g.b * r * s, vx: co * h(240, 560), vy: s * h(220, 480) - 260, vth: h(-8, 8), devant: i % 3 != 0, g: 1800, ...(i % 3 ? {} : { sol: d.sol - h(20, 34), rebond: .25 }) }); }
    const x0 = g.x + g.a * .62, y0 = g.y - g.b * .62; lance((c, p) => moustique(c, 1), { x: x0, y: y0, devant: true, suit: p => { const t = p.t; p.x = x0 + 70 * t + 26 * Math.sin(t * 7); p.y = y0 - 190 * t * t - 30 * Math.sin(t * 9); p.th = .2 * Math.sin(t * 9); if (p.y < -60) p.mort = 1; } }); d.goutte = null; bruit?.();
  }

  /* ---------- 4. Fossile : la terre monte, couche après couche, et recouvre l'œuf ; puis elle s'ouvre ---------- */
  const TERRE = ['#7FB0FF', '#5B97F5', '#3F78DE', '#2B5CC0', '#1D4497'];
  function ammonite(c, r) { c.lineCap = 'round'; c.lineWidth = r * .3; c.beginPath(); for (let a = 0; a < 15; a += .25) { const R = r * (.05 + .063 * a); c.lineTo(R * Math.cos(a), R * Math.sin(a)); } c.stroke(); c.lineWidth = r * .1; for (let a = 9.4; a < 15; a += .52) { const R = r * (.05 + .063 * a); c.beginPath(); c.moveTo(R * .98 * Math.cos(a), R * .98 * Math.sin(a)); c.lineTo(R * 1.26 * Math.cos(a), R * 1.26 * Math.sin(a)); c.stroke(); } }
  function arete(c, r) { c.lineCap = c.lineJoin = 'round'; c.lineWidth = r * .13; c.beginPath(); c.moveTo(-r * .5, 0); c.lineTo(r * .85, 0); for (let i = 0; i < 5; i++) { const x = -r * .28 + i * r * .23, k = r * (.42 - .055 * i); c.moveTo(x, -k); c.lineTo(x + r * .1, 0); c.lineTo(x, k); } c.moveTo(r * 1.2, -r * .34); c.lineTo(r * .85, 0); c.lineTo(r * 1.2, r * .34); c.stroke(); c.beginPath(); c.moveTo(-r * 1.25, r * .06); c.quadraticCurveTo(-r * .95, -r * .5, -r * .46, -r * .4); c.lineTo(-r * .46, r * .4); c.quadraticCurveTo(-r * .95, r * .46, -r * 1.25, r * .06); c.moveTo(-r * .72, -r * .08); c.arc(-r * .82, -r * .08, r * .1, 0, PI2, true); c.fill(); }
  function fougere(c, r) { c.lineCap = 'round'; c.lineWidth = r * .1; c.beginPath(); c.moveTo(-r, r * .1); c.quadraticCurveTo(0, -r * .22, r, 0); c.stroke(); for (let i = 0; i < 6; i++) { const u = -.8 + i * .3, y = r * (.03 - .1 * (1 - u * u)), k = r * (.42 - .05 * i); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(u * r + k * .28, y + s * k * .48, k * .56, k * .17, s * 1.05, 0, PI2); c.fill(); } } }
  function patte(c, r) { for (const a of [-.55, 0, .55]) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-r * .17, 0); c.quadraticCurveTo(-r * .24, -r * .62, 0, -r); c.quadraticCurveTo(r * .24, -r * .62, r * .17, 0); c.fill(); c.restore(); } c.beginPath(); c.ellipse(0, r * .06, r * .32, r * .26, 0, 0, PI2); c.fill(); }
  const EMPREINTES = [ammonite, arete, fougere, patte];
  /* couvre : les couches de devant, qui montent jusqu'en haut ; sol : celles qui restent sous ses pieds */
  const couches = () => TERRE.map((_, i) => ({ q: TERRE[4 - i], i, p: h(0, 6), a: h(6, 10), f: h(.014, .02) }));
  const trace = (c, q, l, y) => { c.fillStyle = c.strokeStyle = q; for (const [n, x, dy, r, a] of l) { c.save(); c.translate(x, y + dy); c.rotate(a); EMPREINTES[n](c, r); c.restore(); } };
  const RESTES = [[[0, 304, 96, 40, .3], [3, 84, 100, 34, .35]], [[1, 116, 98, 46, -.12], [2, 306, 104, 48, .2]], [[0, 196, 100, 48, 1.2], [3, 336, 92, 32, -.4], [3, 58, 116, 28, .5]], [[2, 92, 98, 50, -.2], [1, 288, 100, 44, .16]], [[3, 120, 172, 34, .2], [0, 300, 164, 36, 2]]];
  function terre(c) { const n = d.l.length, H = e.H; [...d.l].reverse().forEach(l => { const { i } = l; const v = borne(d.monte * (n + .6) - i, 0, 1.6), k = ressort(borne(v / 1.6)), tombe = borne(d.tombe * 1.5 - (n - 1 - i) * .1) ** 2, y = lerp(H + 40, H * (.79 - i * .225), k) + tombe * H * 1.5; if (v <= 0 || y > H + 30) return; vague(c, y, l.a, l.f, l.p, H + M + 40, l.q); trace(c, i < 4 ? TERRE[3 - i] : '#A8CAFF', RESTES[i], y); }); }
  function solTerre(c) { const y0 = d.sol, k = d.pose; if (k <= 0) return; const s = d.sors * 260, H = e.H; [[-16, 0, .2], [26, 1, 1.6], [66, 2, 3.4]].forEach(([dy, q, p], i) => { const y = y0 + dy + (1 - ressort(borne(k * 1.3 - i * .12))) * 190 + s; vague(c, y, 5, .017, p, H + M, TERRE[q]); if (i == 0) trace(c, '#A8CAFF', [[0, 356, 36, 17, .4], [3, 30, 38, 17, .5]], y); }); }

  /* ---------- 5. Cristal : de grands cristaux poussent des bords ---------- */
  const VIOLET = [['#EBDDFF', '#C9A8FF', '#8A5AE8', '#6B3BCB'], ['#D9C2FF', '#A77BF5', '#7441D6', '#5529B4'], ['#F4ECFF', '#B690FA', '#7D4DE0', '#6033BE']];
  function prisme(c, x, y, a, L, l, t, eclat = 0) { if (L < 3) return; c.save(); c.translate(x, y); c.rotate(a); const p = Math.min(L, l * 1.7), A = [-l, -(L - p * .82)], B = [-l * .3, -(L - p)], C = [l * .42, -(L - p * .9)], D = [l, -(L - p * .7)], P = [-l * .12, -L], z = 34; poly(c, [[-l * .82, z], A, B, [-l * .26, z]], t[1]); poly(c, [[-l * .26, z], B, C, [l * .36, z]], t[2]); poly(c, [[l * .36, z], C, D, [l * .82, z]], t[3]); poly(c, [A, P, B], t[0]); poly(c, [B, P, C], t[1]); poly(c, [C, P, D], t[2]); if (eclat > .01) { c.globalAlpha = eclat; poly(c, [[-l * .82, z], A, P, B, [-l * .26, z]], '#fff'); c.globalAlpha = 1; } c.restore(); }
  /* [x, y (0 = en haut, 1 = en bas), angle, longueur, demi-largeur, ton, retard] */
  const CRISTAUX = [[8, 1, .24, 250, 27, 1, .1], [-8, 1, .62, 200, 24, 0, .22], [70, 1, .1, 138, 23, 2, .3], [30, 1, .42, 128, 20, 0, 0], [106, 1, -.16, 64, 15, 1, .34], [384, 1, -.22, 268, 28, 0, .06], [402, 1, -.6, 196, 24, 2, .2], [322, 1, -.12, 150, 23, 1, .26], [362, 1, -.42, 134, 20, 2, 0], [286, 1, .16, 70, 15, 0, .32], [-6, 0, 2.5, 128, 20, 2, .3], [28, 0, 2.86, 78, 15, 1, .4], [396, 0, -2.5, 138, 20, 1, .28], [360, 0, -2.88, 84, 15, 0, .38]];
  function cristaux(c) { const T = vie(), H = e.H; for (const [x, b, a, L, l, t, r] of CRISTAUX) { const k = ressort(borne((d.k * 1.4 - r) / 1)), z = lerp(1, b ? .74 : .72, d.recule) * lerp(1, .84, d.petit ? 1 : 0), f = Math.max(0, 1 - Math.abs((((T * .42 + x * .0021 + b * .4) % 1.6) - .5) * 9)); prisme(c, x, (b ? H + 6 : -6) + (b ? 1 : -1) * d.sors * 300, a, L * k * z, l * (.45 + .55 * k) * lerp(1, .9, d.recule), VIOLET[t], .55 * f); } }

  /* ---------- 6. Volcan : la lave déborde, remplit l'écran, puis redescend ---------- */
  const LAVE = ['#C22A18', '#F0561C', '#FFA726', '#FFD460'];
  const bulles = () => Array.from({ length: 24 }, () => ({ x: h(-10, 400), v: h(60, 150), r: h(1.8, 5), p: h(0, 6), t: h(0, 8), q: au(LAVE.slice(1)) }));
  /* haut : la hauteur de la lave, de 0 (tout en bas) à 1 (tout l'écran) */
  function mer(c, y, tons, a, v) { const T = e.T * (Fx.calme ? .15 : 1); tons.forEach((q, i) => vague(c, y + i * 17, a * (1 - .14 * i), .021 - .003 * i, (i % 2 ? -1 : 1) * T * v + i * 2.1, e.H + M, q)); }
  function deborde(c, y) { mer(c, y, LAVE.slice(0, 3), 13, 3.2); const T = e.T; for (let i = 0; i < 8; i++) { const Y = y + 118 + i * 112; if (Y < e.H + 30 && Y > -150) { vague(c, Y, 15, .017, (i % 2 ? -1 : 1) * T * 2.6 + i * 1.7, Y + 74, i % 2 ? '#F98A1E' : '#FFC043'); vague(c, Y + 32, 13, .021, (i % 2 ? 1 : -1) * T * 2.2 + i * 2.9, Y + 170, LAVE[2]); } } }
  function braises(c) { if (!(d.feu > 0)) return; const H = e.H, T = e.T; for (const b of d.b) { const u = ((T * b.v / H + b.t) % 1), y = lerp(d.sol + 30, -20, u), x = b.x + 16 * Math.sin(T * 1.7 + b.p), r = b.r * d.feu * Math.min(1, (1 - u) * 2.2) * (1 - d.sors); if (r > .3) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = b.q; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); } } }
  /* le rocher sur lequel il se tient */
  function rocher(c) { const k = ressort(d.roc); if (k <= 0) return; const y = d.sol - 14 + (1 - k) * 200 + d.sors * 260, x = 195; c.save(); c.translate(x, y); const A = [-172, 6], B = [-128, -8], C = [-20, -2], D = [86, -9], E = [160, 4], F = [186, 34], G = [134, 92], I = [-10, 104], J = [-146, 88], K = [-196, 36]; poly(c, [A, B, C, D, E, F, K], '#523245'); poly(c, [K, A, [-96, 40], J], '#3A2230'); poly(c, [A, [-96, 40], [-8, 32], C, B], '#5E3C50'); poly(c, [J, [-96, 40], [-8, 32], I], '#2C1824'); poly(c, [[-8, 32], [92, 42], G, I], '#3A2230'); poly(c, [[92, 42], F, G], '#2C1824'); c.restore(); }

  /* ---------- 7. Météorite : l'ombre grandit, tout se déchire, le cratère reste et le ciel tombe ---------- */
  const PIERRE = ['#8478A3', '#655A80', '#54496E', '#463C5E', '#352C4B'];
  const pluie = () => Array.from({ length: 7 }, (_, i) => ({ x: 60 + i * 74 + h(-26, 26), y: h(-.2, 1), v: h(.34, .62), r: h(5, 13), t: i / 7 + h(0, .1) }));
  function averse(c) { if (!(d.ciel > 0)) return; const H = e.H, T = e.T * (Fx.calme ? .2 : 1), dx = -.62; for (const m of d.m) { const u = (T * m.v + m.t) % 1.35, y = lerp(-90, H * .9, u), x = m.x + 150 + (y + 90) * dx * .7, r = m.r * d.ciel * (1 - d.sors); if (u > 1.05 || r < .5) continue; c.save(); c.translate(x, y); c.rotate(Math.atan2(-1, .434)); [['#EE4A2A', 1, 1.25], ['#FF9A2C', .68, .9], ['#FFE39A', .38, .55]].forEach(([q, l, w]) => { c.fillStyle = q; c.beginPath(); c.arc(0, 0, r * w, Math.PI / 2, -Math.PI / 2); c.lineTo(r * 8.5 * l, 0); c.fill(); }); rond(c, 0, 0, r * .92, PIERRE[2]); rond(c, -r * .26, r * .2, r * .3, PIERRE[1]); c.restore(); } }
  function etoiles(c) { if (!(d.nuit > 0)) return; for (const [x, y, r, p] of d.e) { c.globalAlpha = d.nuit * (.65 + .35 * Math.sin(vie() * 2 + p)); rond(c, x, y * e.H, r, '#FFF6E2'); } c.globalAlpha = 1; }
  function cratere(c) {
    const k = d.sol0; if (k <= 0) return; const y = d.sol + (1 - sort(k)) * 170 + d.sors * 280, u = ressort(d.trou); c.fillStyle = PIERRE[3]; c.beginPath(); c.moveTo(-M, e.H + M); c.lineTo(-M, y - 16); c.lineTo(-20, y - 18); c.lineTo(22, y - 14 - 26 * u); c.lineTo(48, y - 12 - 18 * u); c.lineTo(74, y - 12 + 10 * u); c.lineTo(316, y - 12 + 10 * u); c.lineTo(340, y - 12 - 22 * u); c.lineTo(370, y - 14 - 30 * u); c.lineTo(408, y - 18); c.lineTo(W + M, y - 16); c.lineTo(W + M, e.H + M); c.fill();
    if (u > 0) { poly(c, [[-20, y - 18], [22, y - 14 - 26 * u], [48, y - 12 - 18 * u], [30, y + 16], [-24, y + 12]], PIERRE[2]); poly(c, [[340, y - 12 - 22 * u], [370, y - 14 - 30 * u], [408, y - 18], [412, y + 14], [356, y + 18]], PIERRE[4]); c.strokeStyle = '#FF8A24'; c.lineWidth = 4.5 * u; c.lineCap = c.lineJoin = 'round'; for (const l of [[[74, 20], [48, 36], [52, 54], [20, 72]], [[150, 30], [138, 50], [152, 66]], [[262, 26], [284, 44], [276, 60], [300, 78]], [[322, 14], [348, 34], [344, 48], [382, 62]]]) { c.beginPath(); l.forEach(([a, b]) => c.lineTo(lerp(195, a, .4 + .6 * u), y + b)); c.stroke(); } }
    if (d.ombre > 0) { c.globalAlpha = .55 * d.ombre; ovale(c, 195, y - 6, 26 + 118 * d.ombre, 5 + 13 * d.ombre, '#05020F'); c.globalAlpha = 1; }
  }
  /* les ondes du choc : des anneaux francs qui s'ouvrent */
  function ondes(c) { for (const o of d.ondes) { const u = (e.T - o.t) / o.d; if (u <= 0 || u >= 1) continue; const r = lerp(40, o.r, sort(u)); c.strokeStyle = o.q; c.lineWidth = o.w * (1 - u) ** 1.4; c.beginPath(); c.ellipse(195, o.y, r, r * o.p, 0, 0, PI2); c.stroke(); } }
  function choc(y, sol) { d.ondes.push({ t: e.T, d: .62, r: 430, y, p: 1, w: 34, q: '#FFE08A' }, { t: e.T + .06, d: .66, r: 400, y, p: 1, w: 20, q: '#FF8A24' }, { t: e.T, d: .7, r: 380, y: sol, p: .15, w: 22, q: '#FFF3CF' }); for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; lance(eclat(h(6, 17), PIERRE), { x: 195 + s * h(20, 130), y: sol - 6, vx: s * h(60, 340), vy: h(-980, -420), vth: h(-9, 9), devant: i % 3 == 0, g: 2000 }); } }
  /* des traits de vitesse, quand la pierre part ou revient */
  function vitesse(c) { const v = d.file; if (!v || v.k <= 0) return; c.strokeStyle = v.q; c.lineCap = 'round'; c.globalAlpha = v.k; for (const [x, y, l, w] of d.traits) { const Y = ((y + e.T * v.v) % 1.4 + 1.4) % 1.4 * e.H - e.H * .2; c.lineWidth = w; c.beginPath(); c.moveTo(x, Y); c.lineTo(x, Y + l); c.stroke(); } c.globalAlpha = 1; }

  /* ---------- tout ce qui précède, au bon moment ---------- */
  const NEUF = [
    () => ({ retard: .1 }), () => ({}), () => ({ k: 0, g: gouttes(), goutte: null, encre: NOIR }), () => ({ l: couches(), monte: 0, tombe: 0, pose: 0, encre: NOIR }), () => ({ k: 0, recule: 0 }),
    () => ({ mer: 0, devant: 0, roc: 0, feu: 0, b: bulles(), encre: '#FFFAF0' }),
    () => ({ m: pluie(), ciel: 0, nuit: 0, sol0: 0, trou: 0, ombre: 0, ondes: [], file: null, traits: Array.from({ length: 14 }, () => [h(-10, 400), h(0, 1.4), h(60, 190), h(2, 5)]), e: Array.from({ length: 46 }, () => [h(0, W), h(0, .8), h(.8, 2.3), h(0, 6)]), encre: '#FFFAF0' })
  ];
  /* n = la rareté, sol = la hauteur du sol, petit = un petit écran */
  function pose(n, o = {}) { objets = []; return d = NEUF[n] ? { n, t0: e.T, sors: 0, ...NEUF[n](), ...o } : null; }
  function derriere(c, dt) { avance(dt); if (!d) return; const { n } = d; if (n == 2) { coulure(c, d.g[0], 20, RESINE[0], '', d.k, d.sors); coulure(c, d.g[1], 14, RESINE[1], RESINE[2], d.k, d.sors); flaque(c); } if (n == 3) solTerre(c); if (n == 5) { if (d.mer > 0) mer(c, lerp(e.H + 60, d.sol - 44, d.mer) + d.sors * 280, LAVE, 9, 1.5); braises(c); rocher(c); } if (n == 6) { etoiles(c); averse(c); vitesse(c); cratere(c); } }
  function milieu(c) { if (d) { if (d.n == 0) poussiere(c); if (d.n == 4) cristaux(c); } vols(c, false); }
  function devant(c) { vols(c, true); if (!d) return; const { n } = d; if (n == 2) goutte(c); if (n == 3 && d.monte > 0 && d.tombe < 1) terre(c); if (n == 5 && d.devant > 0) deborde(c, lerp(e.H + 60, -90, d.devant) + d.sors * 280); if (n == 6) ondes(c); }
  /* tout se range vers le bas, avec les objets restés par terre */
  function range(k) { if (d) d.sors = k; }
  function part() { for (const p of objets) { const v = 200 * Math.random(); Object.assign(p, { suit: null, pose: 0, sol: 1e4, ombre: 0, vy: -120 - v, vx: (p.x - 195) * .6, vth: h(-4, 4), g: 2600, attente: 0, bruit: null }); } }
  const vide = () => { d = null; objets = []; };
  return { pose, derriere, milieu, devant, range, part, vide, eboulis, osselets, butin, casseGoutte, choc, get d() { return d; } };
})();
