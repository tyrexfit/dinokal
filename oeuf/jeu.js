/* Le jeu : un œuf vert au milieu. On tape dessus, il se fissure là où on touche. Quand il s'ouvre, une carte en sort ; à partir de Fossile, c'est le personnage lui-même qui en sort, en grand, et sa carte vient après. L'ouverture et le décor (decors.js) changent avec la rareté. */
if (pont) {
  const $ = i => document.getElementById(i), W = 390, tel = $('tel'), scene = $('scene'), e = Fx.e;
  const lerp = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), hasard = (a, b) => a + Math.random() * (b - a);
  const sort = k => 1 - (1 - k) ** 4, entre = k => k * k * k, doux = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2, vif = k => 1 - (1 - k) ** 5;
  let H = 844, K = 1, SOL = 560, E0 = 1.15, M0 = 0, M1 = 0;      // M0, M1 : la place de l'encoche en haut et de la barre en bas
  const tete = () => Math.max(H * .075, M0 + 16);      // la hauteur des grands mots

  /* ---------- le temps : tout avance avec lui, il peut ralentir ou se figer un instant ---------- */
  let T = 0, vitesse = 1, gel = 0; const taches = new Set();
  const va = (d, f, l = k => k) => new Promise(ok => { taches.add({ e: 0, d, f, l, ok }); f(l(0), 0); }), attends = d => va(d, () => { });
  let touchee = null; const touche = () => new Promise(ok => { touchee = ok; });
  const ralenti = async (v, d) => { if (Fx.calme) return; vitesse = v; await attends(d * v); await va(.3, k => { vitesse = lerp(v, 1, k * k); }); vitesse = 1; };
  const vibre = m => pont.vibre(m);

  /* met un dessin à jour sans tout refaire */
  const gabarit = document.createElement('template');
  function change(ou, html) { gabarit.innerHTML = `<svg>${html}</svg>`; accorde(ou, gabarit.content.firstChild); }
  function accorde(a, b) {
    let x = a.firstChild;
    for (const y of b.childNodes) {
      if (x && x.nodeName == y.nodeName) {
        if (y.nodeType == 1) { for (const { name, value } of y.attributes) if (x.getAttribute(name) !== value) x.setAttribute(name, value); if (x.attributes.length > y.attributes.length) for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name); accorde(x, y); }
        else if (x.data !== y.data) x.data = y.data;
        x = x.nextSibling;
      } else { const c = document.importNode(y, true); if (x) { x.replaceWith(c); x = c.nextSibling; } else a.append(c); }
    }
    while (x) { const n = x.nextSibling; x.remove(); x = n; }
  }

  /* ---------- la caméra : un petit coup vers l'avant, puis elle revient ---------- */
  const cam = { z: 0, v: 0 }, coupCam = f => { if (!Fx.calme) cam.v += f; };

  /* ---------- l'œuf ---------- */
  const oeuf = {}, milieu = () => oeuf.y - 108 * oeuf.e; let foyer = 0;      // foyer = la hauteur d'où partent les faisceaux une fois l'œuf ouvert
  function neuf() { Oeuf.decoupe(); Object.assign(oeuf, { x: 195, y: SOL, a: 0, va: 0, e: E0, s: 0, vs: 0, t: 0, trem: 0, lum: 0, lueur: null, coeur: '#fff', sources: [], mue: 0, vu: 1, ombre: 1, coups: 0, pouls: 0, bol: 0 }); niveau = 0; }
  const LUMIERES = [null, ['#FFE3A8', '#FFFDF4'], ['#FFAE17', '#FFF3CF'], ['#3F7FE8', '#E3EEFF'], ['#B98CFF', '#FFFFFF'], ['#FF5A1F', '#FFE08A'], ['#FF8A24', '#FFE9B0'], ['#FF5FA0', '#FFFFFF'], ['#FF3A1A', '#FFB08A']];
  /* le fond aussi change à chaque cran : une seule couleur, assez profonde pour que la lumière se voie vraiment */
  const TEINTES = [null, '#0E5B43', '#C66A17', '#2450B8', '#5A31B0', '#9C2618', '#1B1057', '#120A3E', '#0B0614'];
  /* combien de crans : trois coups de fissures, puis la lumière monte, deux raretés à la fois ; huit coups au plus */
  const crans = n => { const l = []; for (let i = n; i > 0; i -= 2) l.unshift(i); return l; };
  let main = null, dernierCoup = 0, niveau = 0, chapeau = null;      // main = la carte de cet œuf ; chapeau = le haut de la coquille, quand il s'ouvre d'un bloc (Squelette)
  const enFile = [], der = () => main;      // enFile : deux tapes très rapprochées, la seconde attend son tour, elle n'est jamais perdue
  /* ce qu'on entend : d'abord la coquille qui craque, puis, plus c'est rare, plus ça craque, plus c'est long et plus c'est lourd */
  const craque = (n, L) => Son.craque(L ? { n: 4 + 2 * L, d: .1 + .055 * L, r: 1.1 - .055 * L, v: .72 + .035 * L, gros: L < 2 ? 0 : .14 + .1 * L, poids: L < 3 ? 0 : .08 + .1 * L } : { n: 1 + n, d: .025 + .03 * n, r: 1.22 - .05 * n, v: .5 + .08 * n });
  const casse = L => { Fx.rayons(der().n, 1); Son.epique(der().n, 1); Son.craque({ n: 8 + 2 * L, d: .16 + .045 * L, r: 1 - .045 * L, v: 1, gros: .35 + .08 * L, poids: .3 + .09 * L }); Son.joue('pluie', .28 + .05 * L, 1.15 - .05 * L, .09); vibre([30, 25, 40 + 20 * L]); coupCam(.3 + .1 * L); };
  /* un coup : l'œuf s'écrase, penche du côté opposé, et se fissure sous le doigt ; les fissures avancent par à-coups, sur chaque craquement qu'on entend */
  function coup(px, py) {
    if (T - dernierCoup < .07) { if (enFile.length < 3) enFile.push([px, py]); return; } dernierCoup = T; if (!oeuf.coups) { oeuf.coups = .5; main = tirage(pont.force()); if (!pont.ouvert([main.id], main.double || 0)) { main = null; oeuf.coups = 0; pont.ferme(); return; } montre(); }
    let x = (px - oeuf.x) / oeuf.e, y = (py - oeuf.y) / oeuf.e; for (let i = 0; i < 40 && !Oeuf.dedans(x, y, .86); i++) { x *= .93; y = lerp(y, -112, .07); }
    if (oeuf.coups < 1) Oeuf.decoupe(21, [x, y]);
    const n = oeuf.coups = Math.floor(oeuf.coups + 1), l = crans(der().n), L = l[n - 4] || 0; oeuf.va -= x / 100 * 1.5 + hasard(-.25, .25); oeuf.vs += 2.3 + .35 * Math.min(n, 6); coupCam(.12 + .035 * n); vibre(12 + 5 * n);
    const X = oeuf.x + x * oeuf.e, Y = oeuf.y + y * oeuf.e; Oeuf.eclat(X, Y, oeuf, n < 3 ? 2 : 3, .8 + .06 * n); if (n > l.length + 3) { ouvre(); return; }
    const instants = craque(n, L), fin = instants[instants.length - 1] + .05, but = [62, 112, 175, 460], sources = oeuf.sources; if (sources.length < 5) sources.push(Oeuf.part(x, y));
    sources.forEach((f, i) => { const r0 = f.r, r1 = Math.max(r0, but[Math.min(3, n - 1 - i)]); va(fin, k => { f.r = lerp(r0, r1, instants.reduce((a, t) => a + sort(borne((k * fin - t) / .045)), 0) / instants.length); }); });
    if (n > 1 && n < 8) { const q = Oeuf.cases.filter(q => q.la && Math.hypot(q.x, (q.y + 118) * .8) < 84).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (q) Oeuf.lache(q, oeuf, { vx: (n % 2 ? 1 : -1) * hasard(130, 215), vy: hasard(-430, -300), vz: -.12, devant: true, bruit: tinte, reste: hasard(1.8, 3) }); }
    if (L) monte(L, x, y, instants);
  }
  const tinte = () => Son.joue('c' + (1 + Math.floor(Math.random() * 8)), .2, hasard(1, 1.4));
  /* la rareté monte : la lumière change de couleur ; à partir de Cristal, c'est la coquille elle-même qui se transforme, un morceau par craquement */
  function monte(n, x, y, instants) {
    const avant = niveau; niveau = n;
    const [c, b] = LUMIERES[n]; Object.assign(oeuf, { lueur: c, coeur: b }); const l0 = oeuf.lum; va(.12, k => { oeuf.lum = lerp(l0, 1, k); }, sort); va(.42, k => { if (niveau == n) oeuf.pouls = 1 - k; }, sort); Fx.teinte(TEINTES[n], .13); Fx.rayons(n, 0); Son.epique(n);
    if (n > 2) gel = .03 + .008 * n; const sombre = !avant; if (sombre) dis(); attends(sombre ? .16 : 0).then(() => { if (niveau == n && etat == 'pret') dis(tx(NIVEAUX[n].nom), CREME); });
    if (n > 3) { oeuf.mue = n; const l = Oeuf.cases.map(q => [Math.hypot(q.x - x, q.y - y), q]).sort((a, b) => a[0] - b[0]); l.forEach(([, q], i) => { q.av = q.k >= .5 ? q.mat : 0; q.mat = n; q.k = 0; attends(instants[Math.floor(i / l.length * instants.length)]).then(() => { if (q.mat == n) va(.2, k => { if (q.mat == n) q.k = k; }, sort); }); }); coupCam(.12); }
  }

  /* ---------- les cartes ---------- */
  const cartes = new Set(), souris = { x: 0, y: 0 };
  class Carte {
    constructor(s, o = {}) { Object.assign(this, { s, x: 195, y: H / 2, e: 1, rx: 0, ry: 0, rz: 0, libre: 0, z: 5 }, o); const d = this.el = document.createElement('div'); d.className = 'carte'; d.innerHTML = `<div class="face"><div class="dessin"></div></div><div class="dos">${DOS_CARTE()}</div>`; $('cartes').append(d); cartes.add(this); this.montre(this.cache); this.place(); }
    montre(cache) { this.el.querySelector('.dessin').innerHTML = face(this.s, cache); if (!cache && this.s.nom) { this.el.setAttribute('role', 'img'); this.el.setAttribute('aria-label', this.s.nom); } this.cache = cache; this.perso = this.el.querySelector('.perso'); this.uid = 'v' + nCarte; this.vie = null; }
    place() {
      const l = Fx.calme ? 0 : this.libre, s = this.el.style, tour = this.ry + l * (4 * Math.sin(T * .9) + souris.x * 14); s.zIndex = this.z; s.transform = `translate(${this.x.toFixed(2)}px,${(this.y + l * 4 * Math.sin(T * 1.5)).toFixed(2)}px) perspective(1100px) rotateZ(${(this.rz + l * .8 * Math.sin(T * 1.1)).toFixed(2)}deg) rotateX(${(this.rx + l * (2.5 * Math.sin(T * 1.4) - souris.y * 11)).toFixed(2)}deg) rotateY(${tour.toFixed(2)}deg) scale(${this.e.toFixed(4)})`;
      const dos = Math.cos(tour * Math.PI / 180) < 0; if (dos !== this.dos) { this.dos = dos; this.el.firstChild.style.visibility = dos ? 'hidden' : ''; this.el.lastChild.style.visibility = dos ? '' : 'hidden'; } // un seul côté affiché, quel que soit le navigateur
    }
    /* à partir de Fossile, ce qu'il y a sur la carte bouge tout seul ; à partir de Cristal, le T-rex sort du cadre */
    remue(dt) {
      if (this.cache || this.s.n < 3 || !this.perso) return; const v = this.vie; if (!v) { if (this.ry < 90 && (image.n + nCarte) % 2) change(this.perso, perso(this.s, { ...poseDe(this.s, T), brille: T }, this.uid)); return; }
      v.t += dt; const k = lerp(1, 1.28, vif(Math.min(1, v.t / .55))), [x, y, l] = LARGE, q = P.l / l;
      if (this.perso.parentNode.classList.contains('dedans')) this.el.querySelector('.dehors').append(this.perso); this.perso.setAttribute('transform', `translate(${(128 + 4 * (k - 1)).toFixed(2)} ${P.y + P.h - 2}) scale(${(q * k).toFixed(4)}) translate(${-(x + l / 2)} -884)`); change(this.perso, perso(this.s, { ...poseDe(this.s, v.t), brille: T }, this.uid));
    }
    async ote(d = .22) { const e = this.e; await va(d, k => { this.e = e * (1 - k); }, entre); this.jette(); }
    jette() { this.el.remove(); cartes.delete(this); }
  }
  /* où poser la grande carte : sous le mot et sa chance, sans rien toucher en bas, même sur un petit écran */
  const loge = (mot, bas, y, max = 1) => { const h = mot + 118, e = borne((H - bas - h) / 360, .55, max); foyer = Math.max(y, h + 180 * e); return [foyer, e]; };
  /* la carte monte de l'œuf, de dos, et s'arrête au milieu */
  async function monteCarte(cy, e1, y0 = milieu(), d = .46) { const c = new Carte(main, { x: 195, y: y0, e: .06, ry: 180, z: 7 }); Son.joue('carte', .7, .9); await va(d, k => { c.y = lerp(y0, cy, k); c.e = lerp(.06, e1, k); c.rz = -7 * Math.sin(Math.PI * k); }, vif); return c; }
  /* la dernière se retourne une seule fois, avec du poids */
  async function retourne(c, d = .44) { const { e: e1, y } = c; Son.joue('carte', .8, .8); Son.decouvre(der().n, d * .5); await va(d, (k, q) => { c.ry = 180 * (1 - k); c.e = e1 * (1 + .1 * Math.sin(Math.PI * q)); c.y = y - 14 * Math.sin(Math.PI * q); }, doux); c.ry = 0; c.e = e1; c.y = y; Son.joue('poids', .2); va(.6, k => { c.libre = k; }); }

  /* ---------- à partir de Fossile : le personnage sort de l'œuf, tout près de nous, puis recule et se pose, en entier ----------
     y0 = d'où il sort, g = la gueule d'Extinction, noir = on ne voit d'abord que sa silhouette */
  const clair = c => { const [r, v, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return .3 * r + .59 * v + .11 * b > 118; };
  async function geant({ y0 = milieu(), g = null, noir = false, chutes = null } = {}) {
    const s = der(), N = NIVEAUX[s.n], marge = g ? H * .06 : 0, bas = (g ? marge + 62 : H < 720 ? 76 : 104) + M1, mot0 = g ? Math.max(marge + 50, M0 + 16) : tete(), sol = H - bas, haut = mot0 + 96, encre = clair(s.fond) ? NUIT : CREME, y1 = haut + (sol - haut) * .46;
    dino = dinoAvec(pont.dino(), s.s, s.v); const q = cadre(), grand = borne((sol - haut) / 900, .3, Math.min(.5, 364 / q.l)), sx1 = 195 + q.c * grand; ++saute; Object.assign(rex, { vu: 1, y: 0, mode: look().geste ? 'geste' : 'repos', t: 0, noir, vue: { fx: 546, fy: 470, sx: 195, sy: y0, o: 0 } }); rex.e = .04; const v = rex.vue; if (!g) dis(); Fx.teinte(s.fond, .3); Fx.couleurs([s.rond, '#FFFFFF', clair(s.fond) ? '#FFFDF4' : s.rond]); foyer = y1; $('suite').style.color = encre;
    /* tout près : il naît tout petit dans la lumière, il fonce vers nous, et sa tête remplit l'écran pile sur le coup */
    const pres = Math.min(.84, grand * 1.68), coup = f => { coupCam(f); vibre([40, 30, 80]); Fx.eclair(noir ? 1 : .4); }; if (!noir) Son.revele(s.n, s.id, .42);
    await va(.42, k => { rex.e = lerp(.04, pres * 1.05, k); v.fx = lerp(546, 690, k); v.fy = lerp(470, 235, k); v.sy = lerp(y0, H * .47, k); if (g) g.o = lerp(14, H * .47, k); }, noir ? sort : k => k ** 2.1);
    if (noir) { dis('???', encre); Son.revele(s.n, s.id, .75); await va(.75, k => { rex.e = pres * (1.05 + .03 * k); }); rex.noir = false; }
    coup(.35 + .05 * (s.n - 3)); const e1 = rex.e / pres; await va(.42, k => { rex.e = pres * (1.02 + (e1 - 1.02) * Math.exp(-9 * k) + .02 * k); });
    /* il recule et se pose */
    const e0 = rex.e, { fx, fy, sy } = v; if (chutes) attends(.18).then(chutes); await va(.5, k => { rex.e = lerp(e0, grand, k); v.fx = lerp(fx, 546, k); v.fy = lerp(fy, 880, k); v.sx = lerp(195, sx1, k); v.sy = lerp(sy, sol, k); v.o = k; if (g) g.o = lerp(H * .47, H / 2 - marge, k); }, doux);
    Son.pose('rex', .8); Son.nomme(s.n); coupCam(.3); vibre(30); dis(s.nom, encre, N, mot0); await attends(.35);
  }

  /* ---------- les mots : les lettres montent derrière une ligne ---------- */
  const mot = $('mot'); let leMot = 0;
  function dis(t, couleur, rare, haut = tete()) {
    const j = ++leMot, l0 = [...mot.querySelectorAll('i')]; if (!t) { va(.2, k => { if (j == leMot) { l0.forEach(i => { i.style.transform = `translateY(${-112 * k}%)`; }); const p = mot.querySelector('small'); if (p) p.style.opacity = 1 - k; } }, entre).then(() => { if (j == leMot) mot.hidden = true; }); return; }
    const m = MAJ(t); mot.hidden = false; mot.style.cssText = `color:${couleur};top:${haut.toFixed(1)}px;font-size:${Math.min(62, 340 / largeur(m) * 100).toFixed(1)}px`; mot.setAttribute('aria-label', t); mot.innerHTML = ''; const b = document.createElement('b'); mot.append(b);
    [...m].forEach((c, i) => { const s = document.createElement('span'), q = document.createElement('i'); q.textContent = c; s.append(q); b.append(s); q.style.transform = 'translateY(112%)'; attends(i * .01).then(() => va(.3, k => { q.style.transform = `translateY(${(112 * (1 - k)).toFixed(1)}%)`; }, sort)); });
    if (rare) { const p = document.createElement('small'); p.textContent = tx(rare.nom); p.style.cssText = `opacity:0;background:${rare.c};color:${rare.encre}`; mot.append(p); attends(.1).then(() => va(.2, k => { p.style.opacity = k; })); }
  }

  /* ---------- les neuf ouvertures ---------- */
  /* toute la coquille part en morceaux : du centre vers l'extérieur, chacun à sa vitesse */
  function brise(v, haut = 260, plus = () => ({}), pose = false) { for (const p of Oeuf.vols) if (!pose) Object.assign(p, { libre: H + 160, g: 1900, pose: 0, plat: 0, devant: false, vy: Math.min(p.vy, -60) }); else p.devant = false; for (const q of Oeuf.cases) { if (!q.la) continue; const dx = q.x, dy = q.y + 112, L = Math.hypot(dx, dy) || 1, k = v * hasard(.65, 1.15); Oeuf.lache(q, oeuf, { vx: dx / L * k + hasard(-30, 30), vy: dy / L * k * .8 - haut * hasard(.7, 1.2), vz: hasard(-.1, .35), bruit: tinte, libre: pose ? 0 : H + 160, ...plus(q, dx / L, dy / L) }); } oeuf.vu = 0; }
  const place = (n, y = .5) => loge(tete() - 34, (H < 720 ? 132 : 172) + M1, H * y, .94);
  /* le sol des décors : juste au-dessus du texte du bas pour une carte, sous les pieds du personnage à partir de Fossile */
  const BASD = (perso = 0) => H - M1 - (perso ? H < 720 ? 76 : 104 : H < 720 ? 48 : 58), decor = (n, o = {}) => Decor.pose(n, { sol: BASD(n > 2), petit: H < 720, ...o });
  /* les miettes des premiers coups disparaissent quand le sol change de place */
  const balaie = () => { for (const p of Oeuf.vols) if (!p.libre) { p.reste = 0; if (p.t > .12) p.pose = 1; } };
  const roule = x => Son.joue('c' + (1 + Math.floor(Math.random() * 8)), hasard(.12, .26), hasard(.55, .8), 0, borne((x - 195) / 195, -1));

  /* 1. Caillou : la coquille s'écroule en éboulis, la poussière se lève, et la carte sort du tas */
  async function finCaillou() {
    balaie(); const [cy, e1] = place(0), d = decor(0), S = d.sol, y0 = milieu(); Son.epique(0, 1); Son.craque({ n: 7, d: .26, r: .9, v: .8 }); Son.joue('pluie', .5, .9, .05); Son.joue('gros', .25, .8, .28); coupCam(.25); vibre([20, 40, 30]);
    brise(70, 60, q => ({ attente: borne((q.y + 236) / 236) * .12 + hasard(0, .05), g: 1900, vx: q.x * hasard(.6, 1.7), vph: hasard(-2.5, 2.5), vz: 0, devant: false, sol: S + hasard(-10, 6), reste: 30 }), true); Decor.eboulis({ y: y0, sol: S, petit: d.petit, bruit: x => { roule(x); coupCam(.03); } }); d.retard = .3;
    await attends(.22); dis(tx(NIVEAUX[0].nom), 'var(--mut)'); const c = await monteCarte(cy, e1, y0); await retourne(c);
  }
  /* 2. Squelette : le haut saute d'un seul bloc, comme un chapeau, et retombe sur la carte. Le bas reste un bol, les os en sortent */
  async function finSquelette() {
    balaie(); const [cy, e1] = place(1), d = decor(1), S = d.sol, yc = -124, y0 = oeuf.y; casse(1); const eB = Math.min(E0, borne((S - cy - 180 * e1 - 10) / 126, .5, 1)), chap = { x: 195, y: y0 + yc * E0, a: 0, e: E0, c: null }; chapeau = chap;
    for (const q of Oeuf.cases) q.la = 1; for (const q of Oeuf.cases) if (q.y < yc + 6) { const p = Oeuf.lache(q, oeuf, { vth: 0, vph: 0, devant: true, chap: 1, suit: p => { const co = Math.cos(chap.a), si = Math.sin(chap.a), X = q.x * chap.e, Y = (q.y - yc) * chap.e; p.x = chap.x + X * co - Y * si; p.y = chap.y + X * si + Y * co; p.e = chap.e; p.th = chap.a; p.ph = 0; p.z = 1; } }); p.ph = 0; }
    oeuf.bol = yc; oeuf.vs += 3; Decor.osselets({ y: y0 - 110 * E0, sol: S, bruit: p => { if (p.vy > 210) roule(p.x); } });
    /* le chapeau : il file en l'air en tournant, attend son tour, et retombe de travers */
    va(.34, k => { chap.y = lerp(y0 + yc * E0, -150, k); chap.x = 195 + 40 * k; chap.a = 2.6 * k; }, sort); va(.42, k => { oeuf.y = lerp(y0, S + 2, k); oeuf.e = lerp(E0, eB, k); }, doux);
    await attends(.05); const c = await monteCarte(cy, e1, y0 - 80 * E0); await retourne(c); if (H < 720) dis(''); chap.e = E0 * .74; const but = () => c.y - 180 * c.e + 5;
    await va(.24, k => { chap.x = lerp(255, 150, k); chap.y = lerp(-130, but(), k); chap.a = lerp(1.6, -.13, k); }, k => k * k); Son.pose('oeuf', 1.4); roule(150); coupCam(.12); vibre(14); chap.c = c; const y1 = c.y; await va(.3, k => { c.y = y1 + 13 * Math.sin(Math.PI * Math.min(1, k * 1.25)) * (1 - k); }); c.y = y1;
  }
  /* 3. Ambre : la résine coule d'en haut. Elle prend la carte et tous les morceaux en plein vol, comme un insecte dans l'ambre, puis elle casse */
  async function finAmbre() {
    balaie(); const [cy, e1] = place(2), d = decor(2), y0 = milieu(); casse(2); va(1.1, k => { d.k = k; }); brise(610, 380, () => ({ vph: hasard(-4, 4), vz: 0, devant: false })); const monte = monteCarte(cy, e1, y0); await attends(.13);
    const pris = Oeuf.vols.filter(p => !p.petit).map(p => [p, p.vx, p.vy, p.vph, p.vth]); for (const [p] of pris) { p.vph = p.vth = 0; const { x, y } = p, dx = x - 195, dy = y - y0, L = Math.hypot(dx, dy) || 1, X = 195 + dx / L * Math.min(L * 1.12, 158), Y = cy + dy / L * Math.min(L * 1.3, 214), t0 = T; p.suit = p => { const k = sort(borne((T - t0) / .4)); p.x = lerp(x, X, k); p.y = lerp(y, Y, k); }; }
    const fente = (...l) => l, g = d.goutte = { x: 195, y: cy, a: 178, b: 180 * e1 + 46, k: 0, dur: 0, fend: 0, fentes: [fente([-.1, -1.05], [.02, -.62], [-.16, -.3], [.06, 0], [-.08, .42], [.1, .74], [0, 1.05]), fente([.06, 0], [.4, -.14], [.66, .1], [1.05, 0]), fente([-.16, -.3], [-.5, -.42], [-.72, -.24], [-1.05, -.36]), fente([-.08, .42], [-.42, .5], [-.6, .72], [-1, .8])] };
    Son.joue('m-eau', .3, .62); await va(.42, k => { g.k = k; }); va(.16, k => { g.dur = k; }); await monte; await attends(.14); Son.craque({ n: 6, d: .14, r: 1.15, v: .7 }); vibre(16); await va(.18, k => { g.fend = k; }, doux); await attends(.05);
    Decor.casseGoutte(() => { Son.joue('cristal', .22, .9); Son.craque({ n: 9, d: .16, r: 1, v: .8, gros: .4 }); Son.joue('pluie', .4, 1.1, .1); }); coupCam(.34); vibre([30, 25, 50]); for (const [p, vx, vy, vph, vth] of pris) Object.assign(p, { suit: null, vx: vx * .7, vy: vy * .5 - 120, vph, vth, libre: H + 160 }); await retourne([...cartes].pop());
  }
  /* 4. Fossile : la terre monte et recouvre l'œuf, couche après couche, comme des millions d'années. Puis tout s'ouvre, et les morceaux restent suspendus autour de lui avant de retomber ensemble */
  async function finFossile() {
    const d = decor(3), n = d.l.length; foyer = H * .5; Fx.eteins(5); dis(); for (let i = 0; i < n; i++) { attends(.03 + i * .125).then(() => { Son.joue('poids', .3 + .06 * i, 1.25 - .09 * i); Son.joue('pluie', .16, .7); coupCam(.1 + .03 * i); vibre(14 + 4 * i); }); } await va(.74, k => { d.monte = k; }); oeuf.vu = 0; for (const p of Oeuf.vols) p.reste = 0;
    await attends(.2); Son.craque({ n: 9, d: .2, r: .8, v: .7, gros: .2 }); for (let i = 0; i < 4; i++) { coupCam(.09); await attends(.05); } casse(3); Oeuf.vols.length = 0; const debut = T, y0 = milieu(), pris = []; Fx.teinte('#A9C9FF', .05); va(.5, k => { d.tombe = k; }); va(.9, k => { d.pose = k; });
    brise(0, 0, (q, dx, dy) => { const a0 = Math.atan2(dy, dx), R = hasard(22, 52), t0 = hasard(0, .1), f = hasard(0, 6); return { devant: false, vth: hasard(-.5, .5), vph: 0, suit: p => { const u = T - debut - t0, k = sort(borne(u / .6)), a = a0 + .4 * u, co = Math.cos(a), si = Math.sin(a), L = 128 + R * 1.2; p.x = lerp(195 + q.x * E0, 195 + L * co, k); p.y = lerp(oeuf.y + q.y * E0, lerp(y0, H * .47, k) + 1.35 * L * si + 5 * Math.sin(u * 2 + f), k); p.z = lerp(1, .74, k); p.ph = .75 * Math.sin(u * 1.4 + f) * k; } }; });
    pris.push(...Oeuf.vols.filter(p => p.suit)); await attends(.08); await geant({ y0, chutes: () => { Son.joue('pluie', .35, .9); for (const p of pris) Object.assign(p, { suit: null, vx: (p.x - 195) * .7, vy: hasard(-160, -40), vph: hasard(-5, 5), libre: H + 160 }); } });
  }
  /* 5. Cristal : de grands cristaux poussent des bords vers l'œuf. Un silence, puis la coquille éclate au ralenti et les éclats passent devant nous */
  async function finCristal() {
    balaie(); const d = decor(4); foyer = H * .5; for (let i = 0; i < 6; i++) attends(i * .09).then(() => { Son.joue('cristal', .07 + .02 * i, .7 + .09 * i, 0, i % 2 ? .5 : -.5); vibre(8); }); va(.62, k => { d.k = k; }); await va(.62, k => { oeuf.trem = 2.4 * k; oeuf.e = E0 * (1 - .06 * k); }, doux); oeuf.trem = 0; await attends(.1); gel = .1; casse(4); attends(.3).then(() => va(.6, k => { d.recule = k; }, doux));
    brise(620, 240, (q, dx) => { const pres = Math.abs(dx) > .55 && Math.random() < .6; return { ...(pres ? { vx: dx * hasard(620, 900) } : {}), g: 1200, vz: pres ? hasard(1.2, 2.2) : hasard(-.2, .4), devant: pres || Math.random() < .5, vph: hasard(-9, 9), vth: hasard(-3, 3) }; }); ralenti(.16, .5); await attends(.12); await geant();
  }
  /* 6. Volcan : l'œuf gonfle, le haut saute, la lave jaillit, déborde et remplit l'écran. Quand elle redescend, il est debout sur son rocher */
  async function finVolcan() {
    const d = decor(5); foyer = H * .5; Son.craque({ n: 16, d: .36, r: .8, v: .5 }); Son.joue('poids', .6, 1.3); va(.5, k => { d.feu = k; }); await va(.36, k => { oeuf.trem = 3 * k; oeuf.e = E0 * (1 + .09 * k * k); oeuf.s = -.03 * k; }, k => k * k);
    oeuf.trem = .6; gel = .08; casse(5); for (const q of Oeuf.cases) if (q.la && q.y < -150) Oeuf.lache(q, oeuf, { vx: q.x * hasard(3, 6), vy: hasard(-1250, -800), vz: hasard(0, .7), libre: H + 160 }); oeuf.bol = -150; oeuf.vs += 5; const j = e.jet = { x: 195, y: oeuf.y - 62 * oeuf.e, h: oeuf.y + 60, k: 0 }; dis(); va(.24, k => { j.k = k; }, sort); Fx.teinte('#FFC94F', .4); await attends(.2);
    /* elle monte, elle recouvre tout */
    Son.joue('m-feu', .34, .8); Son.joue('aspire', .4, .7); vibre([30, 20, 60]); await va(.44, k => { d.devant = k; }, doux); e.jet = null; oeuf.vu = oeuf.bol = 0; for (const p of Oeuf.vols) p.mort = 1; d.mer = d.roc = 1; await attends(.12); coupCam(.2); Son.joue('gros', .4, .7);
    va(.5, k => { d.devant = 1 - k; }, k => k ** 1.8); await attends(.05); await geant({ y0: H * .5 });
  }
  /* 7. Météorite : l'œuf de pierre s'envole. Plus rien, que la nuit. Puis une ombre grandit par terre, et il revient : le choc ouvre un cratère, et le ciel continue de tomber */
  async function finMeteorite() {
    balaie(); const d = decor(6), S = d.sol; foyer = H * .5; await va(.18, k => { oeuf.s = .2 * k; }, doux); Son.joue('carte', .8, .5); oeuf.vs = -9; dis(); Fx.eteins(9); Son.tait(.3); const y0 = oeuf.y; for (const p of Oeuf.vols) p.reste = 0; va(.28, k => { oeuf.ombre = 1 - k; }); d.file = { k: .55, v: 3.4, q: '#8E7BFF' }; va(.4, k => { d.file.k = .55 * (1 - k); }); va(.5, k => { d.nuit = k; }); va(.5, k => { d.sol0 = k; }); await va(.3, k => { oeuf.y = y0 - (y0 + 340) * k; oeuf.a = .2 * k; }, k => k * k); oeuf.vu = 0;
    va(.72, k => { d.ombre = k; }, k => k * k); await attends(.26); const m = e.meteore = { x: 470, y: -260, e: .16, a: -1.05, r: 0 }, by = S - 104 * E0; Son.joue('aspire', .9, 1.3); await va(.46, k => { m.x = lerp(430, 195, k); m.y = lerp(-240, by, k); m.e = lerp(.12, E0, k ** 1.6); m.a = Math.atan2(-240 - by, 235); m.r = -4 * k; }, k => k ** 2.4);
    /* le choc */
    e.meteore = null; Object.assign(oeuf, { y: S - 104 * E0 + 108 * E0, a: 0, s: 0, e: E0 }); for (const q of Oeuf.cases) q.la = 1; gel = .09; foyer = by; Fx.lampe(by); casse(7); d.ombre = 0; Fx.eclair(.5); Decor.choc(by, S); coupCam(.75); vibre([90, 30, 160]); va(.3, k => { d.trou = k; }); va(.9, k => { d.ciel = k; }); brise(760, 420, (q, dx) => ({ vz: Math.abs(dx) > .55 && Math.random() < .5 ? hasard(1, 2.2) : hasard(-.1, .4) })); ralenti(.18, .32);
    await attends(.12); va(.5, k => { d.nuit = 1 - k; }); await geant({ y0: by });
  }
  /* 8. Big Bang : l'œuf se replie dans un point. Le silence. Puis le ciel entier sort du point */
  async function finBigBang() {
    foyer = H * .5; const y0 = e.pointY = milieu(); dis(); Fx.teinte('#05020F', .4); Fx.eteins(7); Son.tait(.4); Son.joue('aspire', 1, 1.02); for (const p of Oeuf.vols) { const { x, y, z } = p, t0 = T, d = hasard(.42, .56); Object.assign(p, { vth: hasard(-6, 6), suit: p => { const k = borne((T - t0) / d) ** 2.6, r = 1.6 * k, X = (x - 195) * (1 - k), Y = (y - y0) * (1 - k); p.x = 195 + X * Math.cos(r) - Y * Math.sin(r); p.y = y0 + X * Math.sin(r) + Y * Math.cos(r); p.z = Math.max(.001, z * (1 - k)); } }); }
    await va(.58, k => { oeuf.e = E0 * (1 - k); oeuf.a = 2.4 * k; oeuf.x = 195 - 108 * oeuf.e * Math.sin(oeuf.a); oeuf.y = y0 + 108 * oeuf.e * Math.cos(oeuf.a); oeuf.ombre = 1 - k; }, k => k ** 2.6); Oeuf.vols.length = 0; oeuf.vu = 0; e.point = 2.6; await attends(.34);
    e.point = 0; casse(8); coupCam(.5); vibre([200, 50, 200]); e.ciel = { t0: e.T, y: y0, k: 1, l: Fx.etoiles() }; await attends(.1);
    /* on ne sait pas encore qui c'est */
    await geant({ y0, noir: true });
  }
  /* 9. Extinction : le noir recouvre tout. Un œil s'ouvre. Il est là */
  async function finExtinction() {
    dis(); Fx.teinte('#05020F', .28); Fx.eteins(9); Son.tait(.35); for (const p of Oeuf.vols) p.reste = 0; va(.28, k => { oeuf.lum = 1 - k; }); await attends(.34); oeuf.vu = 0; e.base = '#05020F'; e.nappes.length = 0; Oeuf.vols.length = 0;
    const g = e.gueule = { o: 24, c: '#05020F', ivoire: '#FFF1D6', regard: 0, dents: 0, noir: 1, cligne: 1 }; Son.joue('poids', .7, .9); await va(.2, k => { g.cligne = 1 - k; }, sort); await attends(.2); await va(.12, k => { g.regard = Math.PI * k; }, doux); await attends(.14); va(.12, k => { g.dents = k; }, doux); await va(.12, k => { g.regard = Math.PI * (1 - k); }, doux); await va(.13, k => { g.o = 24 - 10 * k; }, doux);
    /* il était là depuis le début */
    g.noir = 0; e.base = der().fond; casse(8); coupCam(.5); vibre([250, 50, 250]); await geant({ y0: H / 2, g });
  }
  const FINS = [finCaillou, finSquelette, finAmbre, finFossile, finCristal, finVolcan, finMeteorite, finBigBang, finExtinction];

  /* ---------- un œuf du début à la fin ---------- */
  let etat = 'arrive';
  const montre = () => {
    const pret = etat == 'pret' && !oeuf.coups, double = etat == 'fini' && !!main?.double, { dispo: n, n: a } = pont.compte(); $('invite').hidden = !pret; $('encore').hidden = $('aide').hidden = etat != 'fini'; $('voir').hidden = !(pret || etat == 'fini'); $('suite').hidden = etat != 'suite';
    $('voir').textContent = double ? tx('Boutique') : tx('Collection'); $('voir').setAttribute('aria-label', double ? tx('Boutique') : `${tx('Collection')}, ${tx('{a} sur {b}', { a, b: ORDRE.length })}`); $('encore').textContent = n ? tx('Œuf suivant') : tx('Terminé'); $('touche').setAttribute('aria-label', etat == 'pret' ? tx('Taper sur l’œuf') : tx('Continuer')); tel.classList.toggle('joue', !pret && etat != 'fini');
  };
  let debutFin = 0, presse = 1;
  async function ouvre() { etat = 'joue'; montre(); debutFin = T; $('suite').style.color = der().n ? CREME : ''; await FINS[der().n](); if (Decor.d?.encre) $('suite').style.color = Decor.d.encre; await attends(.15); etat = 'suite'; montre(); await touche(); await bilan(); }
  /* Un skin gagné est rangé, jamais mis tout seul : à la découverte, le personnage le montre (essai, rien n'est enregistré), puis reprend sa tenue.
     On le met soi-même, dans la collection ou dans « Mon dino » : c'est l'appli qui décide de ce qui va ensemble (dinoAvec) et qui l'enregistre. */
  let dino = pont.dino(); const met = s => { dino = pont.met(s.s, s.v); }, porte = s => pont.porte(s.s, s.v);
  /* ---------- la fin : Rex arrive, avec sa tenue à lui, sous la carte gagnée ---------- */
  const rex = { dx: 87, vue: null, noir: false, vu: 0, y: 0, e: .5, mode: 'repos', t: 0 }; let saute = 0;
  const look = () => ({ porte: dinoPorte(dino, false), robe: dinoRobe(dino), geste: (SKIN[dino.p] || {}).geste });
  function geste() { if (rex.mode == 'saut') { const p = Trex.poseA('saut', rex.t); return { ...p, y: p.y * .6 }; } if (rex.mode == 'tombe') return { ...Trex.poseA('saut', .8), y: 0 }; if (rex.mode == 'geste') return poseDe(look(), rex.t); return Trex.poseA(rex.mode, rex.t); }
  const SOLR = () => H - 176 - M1, HAUTC = () => M0 + 22, TAILLER = () => borne((SOLR() - 268 - HAUTC()) / 880, .24, .42);
  /* la place qu'il prend, de gauche à droite : les ailes, la cape, l'épée ou certains skins le font déborder, alors on le recentre pour ne rien couper */
  const PLACE = { dragon: [-40, 850], lave: [50, 860], eruption: [40, 880], meteorite: [-110, 840], trouNoir: [28, 912], soleil: [40, 960], momie: [68, 907], univers: [30, 900] }, cadre = () => { const lieux = Object.keys(look().porte).map(i => (Trex.accessoires[i] || {}).lieu); let [g, d] = PLACE[dino.p] || [74, 843]; if (lieux.includes('dos')) g = Math.min(g, 15); if (lieux.includes('main')) d = Math.max(d, 903); return { l: d - g, c: 546 - (g + d) / 2 }; };
  const vue = () => { const { fx, fy, sx, sy, o } = rex.vue, k = rex.e; return `<ellipse cx="${(sx + (510 - fx) * k).toFixed(1)}" cy="${(sy + (883 - fy) * k).toFixed(1)}" rx="${(330 * k).toFixed(1)}" ry="${(27 * k).toFixed(1)}" fill="${NUIT}" opacity="${(.16 * o).toFixed(3)}"/><g transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${k.toFixed(4)}) translate(${(-fx).toFixed(1)} ${(-fy).toFixed(1)})">${perso(look(), { ...geste(), brille: T }, 'heros')}</g>`; };
  const heros = () => rex.vu && rex.vue ? vue() : rex.vu ? `<g transform="translate(195 ${SOLR().toFixed(1)})"><ellipse cx="${((rex.dx - 36) * rex.e).toFixed(1)}" cy="3" rx="${(330 * rex.e * borne(1 - rex.y / 900, .3)).toFixed(1)}" ry="${(27 * rex.e).toFixed(1)}" fill="${NUIT}" opacity=".13"/><g transform="translate(${(rex.dx * rex.e).toFixed(1)} ${(-rex.y).toFixed(1)}) scale(${rex.e.toFixed(4)}) translate(-546 -880)">${perso(look(), { ...geste(), brille: T }, 'heros')}</g></g>` : '';
  /* il a montré ce qu'il y avait dans l'œuf ; il saute, et reprend sa tenue en l'air */
  async function reprend() { const j = ++saute; rex.mode = 'saut'; await va(.6, k => { if (j == saute) rex.t = .1 + .72 * k; }); dino = pont.dino(); Son.joue('carte', .5, 1.1); if (j != saute) return; await va(.28, k => { if (j == saute) rex.t = .82 + .34 * k; }); if (j != saute) return; Son.pose('rex', .75); await seTient(j); }
  const seTient = async j => { await va(.44, k => { if (j == saute) rex.t = 1.16 + .7 * k; }); if (j == saute) { rex.mode = look().geste ? 'geste' : 'repos'; rex.t = 0; } };
  /* un double : sa carte tremble et éclate en os, qui retombent autour de Rex ; ce qu'il vaut s'écrit à la place */
  async function enOs(c, gain) {
    const { y, rz, e: e0 } = c; await attends(.3); Son.craque({ n: 7, d: .34, r: 1.05, v: .6 }); vibre([10, 40, 10, 40, 10]); await va(.4, k => { c.rz = rz + 4 * k * Math.sin(k * 44); c.e = e0 * (1 + .07 * k); });
    Son.craque({ n: 10, d: .2, r: 1, v: .9, gros: .3 }); Son.nomme(4); coupCam(.28); vibre([30, 25, 50]); Decor.butin({ x: 195, y, n: Math.round(gain < 10 ? gain : Math.min(24, 8 + 2.2 * Math.log2(gain / 10))), sol: SOLR(), bruit: p => { if (p.vy > 240) roule(p.x); } });
    const m = `+${pont.osDit(gain)}`; dis(m, 'var(--ink)', null, y - Math.min(62, 340 / largeur(MAJ(m)) * 100) / 2); await va(.12, k => { c.e = e0 * 1.07 * (1 - k); }, k => k * k); c.jette(); rex.mode = 'saut'; const j = ++saute; va(.7, k => { if (j == saute) rex.t = .15 + 1.01 * k; }).then(() => { if (j == saute) { Son.pose('rex', .6); seTient(j); } }); await attends(.5);
  }
  async function bilan() {
    const g = e.gueule, la = rex.vue; let c = [...cartes].pop(); etat = 'joue'; montre(); dis(); Fx.eteins(8); if (Decor.d) { Decor.part(); va(.34, k => { Decor.range(k); }, k => k * k).then(() => Decor.vide()); } for (const p of Oeuf.vols) if (!p.libre) { p.reste = 0; p.pose = 1; } if (chapeau) { chapeau = null; for (const p of Oeuf.vols) if (p.chap) Object.assign(p, { suit: null, pose: 0, vx: (p.x - 150) * 2 - 60, vy: hasard(-420, -260), vth: hasard(-4, 4), vph: hasard(-5, 5), g: 2200, libre: H + 160 }); } if (oeuf.bol) { const y0 = oeuf.y; va(.32, k => { oeuf.y = y0 + 260 * k; oeuf.ombre = 1 - k; }, k => k * k).then(() => { if (etat != 'arrive') oeuf.vu = oeuf.bol = 0; }); }
    const p = borne((H - M0 - M1 - 540) / 160, 0, 1), E = lerp(.36, .6, p), Y = HAUTC() + lerp(6, 10, p) + 180 * E, RZ = -3, distribue = () => { c = new Carte(main, { x: 195, y: -190, e: E, rz: RZ * 5, z: 6 }); Son.joue('carte', .5, 1); va(.42, k => { c.y = lerp(-190, Y, k); c.rz = RZ * lerp(5, 1, k); }, vif); }; if (!la) Object.assign(rex, { vu: 0, y: H, mode: 'tombe', e: TAILLER() });
    if (g) { const o = g.o; await va(.17, k => { g.o = lerp(o, 14, k); }, k => k * k); Son.craque({ n: 6, d: .08, r: .7, v: .7, gros: .6, poids: .7 }); coupCam(.4); rex.vue = null; rex.e = TAILLER(); e.base = V.bg; distribue(); await attends(.12); va(.38, k => { g.o = lerp(14, H * .85, k); }, doux).then(() => { e.gueule = null; }); }
    else { const q = e.ciel; if (q) va(.2, k => { q.k = 1 - k; }).then(() => { e.ciel = null; }); Fx.teinte(V.bg, .28); if (la) { const e0 = rex.e, { sx, sy } = la, e1 = TAILLER(); va(.5, k => { rex.e = lerp(e0, e1, k); la.sx = lerp(sx, 195 + rex.dx * e1, k); la.sy = lerp(sy, SOLR(), k); la.o = lerp(1, .8, k); }, doux).then(() => { if (rex.vue == la) rex.vue = null; }); await attends(.16); distribue(); } }
    /* sinon, la même carte remonte se ranger en haut */
    if (!la) { if (c.vie) c.montre(false); c.libre = 0; const { x, y, rz, e: e0 } = c; c.z = 6; va(.42, k => { c.x = lerp(x, 195, k); c.y = lerp(y, Y, k); c.e = lerp(e0, E, k); c.rz = lerp(rz, RZ, k); }, doux); Son.joue('carte', .5); }
    const gain = main.double || 0, { dispo, dans, os } = pont.compte();
    $('aide').innerHTML = [propre(gain ? tx('Tu l’avais déjà. Il se change en os.') : tx('C’est rangé dans ta collection. Tu le mets quand tu veux.')), gain ? `<b>${propre(tx('Tu as maintenant {n}.', { n: pont.osDit(os) }))}</b>` : '', dispo ? '' : propre(txn(dans, 'Prochain œuf dans {n} jour noté.', 'Prochain œuf dans {n} jours notés.'))].filter(Boolean).join('<br>');
    /* il tombe, avec la tenue qu'il avait */
    if (la) { await attends(.55); await reprend(); } else { dino = pont.dino(); await attends(.14); rex.vu = 1; await va(.3, k => { rex.y = H * (1 - k); }, k => k * k); rex.y = 0; Son.pose('rex'); coupCam(.3); rex.mode = 'saut'; const j = ++saute; seTient(j); } if (gain) await enOs(c, gain); etat = 'fini'; montre(); for (const i of ['encore', 'voir', 'aide']) va(.25, k => { $(i).style.opacity = k; });
  }
  async function arrive() {
    etat = 'arrive'; montre(); for (const c of [...cartes]) c.ote(); if (rex.vu) { ++saute; rex.mode = 'tombe'; await va(.28, k => { rex.y = (H + 100) * k; }, k => k * k); rex.vu = 0; } rex.vue = null; rex.noir = false; $('suite').style.color = ''; Fx.vide(); Decor.vide(); chapeau = null; e.base = V.bg; Oeuf.vols.length = 0; mot.hidden = true; neuf(); oeuf.y = -80; oeuf.ombre = 0;
    await va(.46, k => { oeuf.y = lerp(-80, SOL, k); oeuf.ombre = k; oeuf.s = -.05 * k; }, k => k * k); oeuf.y = SOL; oeuf.s = .02; oeuf.vs = 4.6; oeuf.va = .5; Son.pose('oeuf'); coupCam(.3); vibre(20); etat = 'pret'; montre();
  }

  /* ---------- la collection et la boutique : deux onglets du même écran ---------- */
  const collection = () => { const eus = pont.eus(), { n } = pont.compte(); return `<p>${propre(tx('{a} sur {b} trouvés.', { a: n, b: ORDRE.length }))}</p>` + NIVEAUX.map((N, n) => { const l = ORDRE.filter(i => SKINS[i].n == n); return `<h3 style="background:${N.c};color:${N.encre}"><b>${propre(tx(N.nom))}</b>${CRANS(n)}<span>${propre(tx('{a} sur {b}', { a: l.filter(i => eus.includes(i)).length, b: l.length }))}</span></h3><div class="grille">${l.map(i => { const s = SKINS[i], R = tx(N.nom); return eus.includes(i) ? `<button type="button" data-s="${i}" aria-pressed="${porte(s)}" aria-label="${propre(s.nom + ', ' + R)}">${face(s)}</button>` : `<div role="img" aria-label="${propre((N.secret ? tx('Skin secret') : tx('Pas encore trouvé')) + ', ' + R)}">${face(s, true)}</div>`; }).join('')}</div>`; }).join(''); };
  function album(quoi, { haut = 0, focus = '#ferme' } = {}) {
    const a = $('album'), quitte = () => { a.hidden = true; a.innerHTML = ''; montre(); }; if (!quoi) { quitte(); if (etat == 'arrive') { pont.ferme(); return; } (etat == 'fini' ? $('encore') : $('touche')).focus({ preventScroll: true }); return; }
    const B = quoi == 'boutique', onglet = (q, t) => `<button type="button" data-o="${q}" aria-pressed="${q == quoi}">${propre(t)}</button>`;
    a.setAttribute('aria-label', B ? tx('Boutique') : tx('Collection')); a.innerHTML = `<header><button type="button" class="rond" id="ferme" aria-label="${propre(tx('Fermer'))}">${$('croix').innerHTML}</button><div class="onglets">${onglet('collection', tx('Collection'))}${onglet('boutique', tx('Boutique'))}</div></header>${B ? Boutique.page() : collection()}`;
    a.hidden = false; a.scrollTop = haut; if (focus) a.querySelector(focus)?.focus({ preventScroll: true }); $('ferme').onclick = () => album();
    a.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => { Son.ouvre(); Son.joue('carte', .4); album(b.dataset.o, { focus: `[data-o="${b.dataset.o}"]` }); }; });
    a.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { met(SKINS[b.dataset.s]); Son.ouvre(); Son.joue('carte', .5); pont.vibre(10); a.querySelectorAll('[data-s]').forEach(q => q.setAttribute('aria-pressed', porte(SKINS[q.dataset.s]))); }; });
    /* un œuf acheté se pose tout de suite devant nous ; s'il y en avait déjà un, on le retrouve, et celui-là vient après */
    a.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { Son.ouvre(); Boutique.ouvre(b.dataset.a, { met, rafraichit: () => album('boutique', { haut: a.scrollTop, focus: '' }), oeuf: () => { quitte(); $('touche').focus({ preventScroll: true }); if (etat != 'pret') arrive(); } }); }; });
  }

  /* ---------- l'écran ---------- */
  const toiles = [$('fond'), $('devant')].map(t => ({ t, c: t.getContext('2d') })); let net = 1;
  function taille() { const r = tel.getBoundingClientRect(); if (!r.width) return; K = r.width / W; H = r.height / K; e.H = H; const plein = r.width > innerWidth - 2, m = plein ? pont.marges() : { haut: 6, bas: 0 }; M0 = m.haut / K; M1 = Math.max(0, m.bas - 12) / K; tel.style.setProperty('--mh', m.haut + 'px'); scene.style.setProperty('--mb', M1 + 'px'); $('album').style.setProperty('--mb', m.bas + 'px'); E0 = Math.min(1.15, (H - 300) / Oeuf.HAUT); SOL = H * .5 + 12 + 118 * E0; scene.style.height = H + 'px'; scene.style.transform = `scale(${K})`; net = Math.min(3, devicePixelRatio || 1) * K; for (const { t } of toiles) { t.width = Math.round(W * net); t.height = Math.round(H * net); t.style.cssText = `width:390px;height:${H}px`; } $('dessin').setAttribute('viewBox', `0 0 390 ${H}`); $('dessin').style.cssText = `width:390px;height:${H}px`; Oeuf.peindre(net * E0); $('invite').style.top = `${SOL + 44}px`; if (etat == 'pret') Object.assign(oeuf, { y: SOL, e: E0 }); if (etat == 'fini') rex.e = TAILLER(); }
  addEventListener('keydown', v => { if (v.key != 'Escape') return; if (Boutique.ferme()) v.preventDefault(); else if ($('album').hidden) tel.classList.contains('joue') || pont.ferme(); else $('ferme').click(); });
  const pierre = (c, m) => { c.rotate(m.r); c.scale(m.e, m.e); c.translate(0, 112); for (const q of Oeuf.cases) Oeuf.facettes(c, q, 6); c.drawImage(Oeuf.volume(6), -104, -240, 208, 244); };
  function image(dt) {
    image.n = (image.n || 0) + 1; dt = Math.min(dt, .05); const vrai = dt; if (gel > 0) { gel -= dt; dt *= .02; } if (etat != 'joue') presse = 1; dt *= vitesse * presse; T += dt; e.T = T; rex.t += rex.mode == 'saut' ? 0 : dt;
    for (const t of [...taches]) { t.e += dt; const k = Math.min(1, t.e / t.d); t.f(t.l(k), k); if (k >= 1) { taches.delete(t); t.ok(); } }
    /* l'œuf est un vrai culbuto : deux ressorts, un pour pencher, un pour s'écraser */
    for (let i = 0; i < 3; i++) { const d = dt / 3; if (etat == 'pret' || etat == 'arrive') { oeuf.va += (-150 * oeuf.a - 6.5 * oeuf.va) * d; oeuf.a += oeuf.va * d; } if (etat == 'pret' || oeuf.vs) { oeuf.vs += (-520 * oeuf.s - 17 * oeuf.vs) * d; oeuf.s += oeuf.vs * d; } cam.v += (-300 * cam.z - 26 * cam.v) * vrai / 3; cam.z += cam.v * vrai / 3; }
    if (enFile.length && (etat != 'pret' || T - dernierCoup >= .07)) { if (etat == 'pret') coup(...enFile.shift()); else enFile.length = 0; }
    oeuf.t += dt; if (etat == 'pret' && T - dernierCoup > 2.4 && T - (oeuf.appel || 0) > 2.4) { oeuf.appel = T; oeuf.va += hasard(.5, .8) * (Math.random() < .5 ? -1 : 1); oeuf.vs += .9; }
    $('cam').style.transform = `scale(${(1 + Math.max(-.02, cam.z)).toFixed(5)})`; Oeuf.avance(dt); const [{ c: a }, { c: b, t }] = toiles; a.setTransform(net, 0, 0, net, 0, 0); Fx.derriere(a, dt); Fx.avanceRayons(dt, !Fx.ouvert && oeuf.vu ? milieu() : foyer, !Fx.ouvert && oeuf.vu); if (!oeuf.vu) Fx.rais(a); Decor.derriere(a, dt);
    if (chapeau?.c) { const c = chapeau.c, l = Fx.calme ? 0 : c.libre, r = (c.rz + l * .8 * Math.sin(T * 1.1)) * Math.PI / 180, X = -45 * c.e, Y = -175 * c.e; chapeau.x = c.x + X * Math.cos(r) - Y * Math.sin(r); chapeau.y = c.y + l * 4 * Math.sin(T * 1.5) + X * Math.sin(r) + Y * Math.cos(r); chapeau.a = -.13 + r; }
    if (oeuf.vu && oeuf.ombre > .01) Oeuf.ombre(a, 195, oeuf.bol ? oeuf.y : SOL, (oeuf.bol ? oeuf.e : E0) * (.55 + .45 * oeuf.ombre), oeuf.ombre, 1 + oeuf.s * .5); Oeuf.volent(a, false); if (oeuf.vu && oeuf.e > .004) { Fx.sort(a, oeuf, 0, Math.max(SOL, oeuf.bol ? oeuf.y : 0)); if (oeuf.bol) Oeuf.bol(a, oeuf, oeuf.bol); else { Oeuf.dessine(a, oeuf); Fx.sort(a, oeuf, 1); } if (e.jet) { Fx.jet(a, e.jet); Oeuf.levre(a, oeuf); } } Decor.milieu(a);
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, t.width, t.height); b.setTransform(net, 0, 0, net, 0, 0); if (oeuf.vu && oeuf.bol) Oeuf.levre(b, oeuf); Oeuf.volent(b, true); Decor.devant(b); Fx.devant(b, dt, pierre);
    if (rex.vu) { const c = cadre().c; rex.dx = rex.vue || rex.y > 300 ? c : rex.dx + (c - rex.dx) * (1 - Math.exp(-dt * 11)); const f = rex.noir ? 'brightness(0)' : ''; if ($('dessin').style.filter != f) $('dessin').style.filter = f; change($('dessin'), heros()); } else if ($('dessin').firstChild) $('dessin').textContent = ''; for (const c of cartes) { c.remue(dt); c.place(); }
  }

  /* ---------- les doigts ---------- */
  const tape = v => { Son.ouvre(); if (etat == 'pret') { const r = tel.getBoundingClientRect(); v ? coup((v.clientX - r.left) / K, (v.clientY - r.top) / K) : coup(195 + hasard(-60, 60), SOL - hasard(70, 190)); } else if (touchee) { const f = touchee; touchee = null; f(); } else if (etat == 'joue' && T - debutFin > .8) presse = 2.6; };
  $('touche').addEventListener('pointerdown', v => { if (v.button) return; tape(v); }); $('touche').onclick = v => { if (!v || !v.detail) tape(); };
  $('encore').onclick = () => { if (etat != 'fini') return; Son.ouvre(); if (pont.compte().dispo) arrive(); else pont.ferme(); }; $('croix').onclick = () => pont.ferme(); $('voir').onclick = () => { if (etat != 'pret' && etat != 'fini') return; Son.ouvre(); album(etat == 'fini' && main?.double ? 'boutique' : 'collection'); };
  tel.addEventListener('pointermove', v => { const r = tel.getBoundingClientRect(); souris.x = borne((v.clientX - r.left) / r.width * 2 - 1, -1); souris.y = borne((v.clientY - r.top) / r.height * 2 - 1, -1); });
  const haut = () => { $('son').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="plein" d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4z"/>${Son.muet ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.800 9a4.200 4.200 0 0 1 0 6M18.800 6.500a8 8 0 0 1 0 11"/>'}</svg>`; $('son').setAttribute('aria-label', Son.muet ? tx('Remettre le son') : tx('Couper le son')); };
  $('son').onclick = () => { Son.coupe(!Son.muet); haut(); if (!Son.muet) { Son.ouvre(); Son.joue('carte', .5); } }; haut(); $('croix').setAttribute('aria-label', tx('Fermer'));
  $('invite').textContent = tx('Touche l’œuf'); $('suite').textContent = tx('Touche pour continuer');
  neuf(); taille(); new ResizeObserver(taille).observe(tel); const essai = pont.essai;
  Promise.all(['400 20px Rex', '800 20px Rex', '400 20px RexT', '700 20px RexT'].map(f => document.fonts.load(f))).catch(() => { }).then(() => { if (pont.depart) { neuf(); oeuf.vu = 0; montre(); album(pont.depart); } else arrive(); if (essai) { window.JEUX = { image, tape, coup, get etat() { return etat; }, get T() { return T; }, get attend() { return !!touchee; } }; return; } let av = performance.now(); const boucle = n => { image((n - av) / 1000); av = n; requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); });
}
