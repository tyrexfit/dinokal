/* ---------- Rex se balade ----------
   Le dino de la personne est toujours là, sur la barre d'onglets. La plupart du temps il s'occupe doucement : il marche un peu, regarde autour de lui, renifle, bâille, s'assoit un moment, et finit par faire une petite sieste.
   De temps en temps, une surprise : il danse, trébuche, fait une roulade, passe la tête par un côté, tombe d'en haut, grimpe sur une carte. On peut aussi l'attraper et le poser où on veut.
   C'est lui qui réagit (repas, séance, poids, pas) et qui parle à l'ouverture.
   Il ne gêne pas : un bouton sous lui marche toujours, et il s'efface devant le clavier, un autre Rex à l'écran ou l'écran Premium. À couper dans Réglages. */
const BALADE = 'palier.balade', REXJOUR = 'palier.rexjour';
const baladeOn = () => { try { return localStorage.getItem(BALADE) !== 'non'; } catch { return true; } };
const balade = (() => {
  const S = 88, E = S / 910, PIEDS = 894 * E, G = 1900; // S : côté du dessin ; PIEDS : du haut du dessin à ses pieds ; G : la gravité, en points par seconde²
  const ALLURE = { pas: 306 * E, walk: 1143 * E, furtif: 248 * E, recule: 306 * E }; // ses vitesses sont celles de ses pas : ses pieds ne glissent pas
  const CLIC = 'button,a,input,label,summary,select,textarea,[role=button],[role=option],[data-go]';
  const R = (a, b) => a + Math.random() * (b - a), choix = L => L[Math.floor(Math.random() * L.length)], parmi = L => { let n = R(0, L.reduce((s, v) => s + v[0], 0)); for (const [p, x] of L) if ((n -= p) < 0) return x; return L[0][1]; };
  let boite, corps, sens, bulle, svg, W = 0, H = 0, t = 0, dt = 0, scene = null, tour = 0, revu = 0, look = '', cache = true, touche = 0, passes = [], parole = -99, main = null;
  const r = { x: 60, y: 0, dir: 1, rot: 0, carte: null }; // x, y : ses pieds, dans la boîte ; carte : ce sur quoi il est monté

  function monte() {
    boite = document.createElement('div'); boite.id = 'balade'; boite.setAttribute('aria-hidden', 'true');
    boite.innerHTML = '<div class="bx"><div class="bs"></div></div><b class="dsay"></b>';
    document.body.insertBefore(boite, $('#tabs')); corps = boite.firstChild; sens = corps.firstChild; bulle = boite.lastChild;
    corps.addEventListener('pointerdown', prend); corps.addEventListener('touchmove', e => { if (main?.tenu) e.preventDefault(); }, { passive: false }); // tenu : la page ne défile pas avec lui
  }
  const dessine = (d = myDino(), act = '') => { look = JSON.stringify(myDino()) + noel; sens.innerHTML = dinoSvg(d, { act }); svg = sens.firstChild; };
  const geste = g => { for (const k of Object.keys(REX_GESTES)) if (k !== g) svg.classList.remove(k); if (g) { if (svg.classList.contains(g)) { svg.classList.remove(g); rexVies.get(svg) && (rexVies.get(svg).classe = ''); } svg.classList.add(g); } };
  /* En boule : il tourne autour du milieu de la boule, et BAS dit où est son point le plus bas tous les 15° (mesuré sur le dessin). Il roule donc toujours posé au sol. */
  const BOULE = [52.2, 62.9], BAS = [25, 28.9, 30.9, 30.7, 29.4, 30.5, 30.1, 28.1, 26.2, 24.9, 22.7, 20.6, 25, 28.5, 31, 32.2, 32.4, 31.7, 30, 28, 25.7, 23.4, 25.6, 26.2, 25], TOUR = 2 * Math.PI * 27.8;
  const pose = () => { corps.style.transformOrigin = r.boule ? `${r.dir < 0 ? S - BOULE[0] : BOULE[0]}px ${BOULE[1]}px` : ''; corps.style.transform = `translate(${(r.x - S / 2).toFixed(1)}px,${(r.y - PIEDS).toFixed(1)}px) rotate(${r.rot.toFixed(1)}deg)`; sens.style.transform = r.dir < 0 ? 'scaleX(-1)' : ''; };
  const sol = () => { if (!r.carte) return H; const c = r.carte.getBoundingClientRect(); return c.top + 1 - boite.getBoundingClientRect().top; };
  /* La carte existe encore, et il a toujours la place d'être dessus ? */
  const tient = () => { if (!r.carte) return true; if (!r.carte.isConnected) return false; const c = r.carte.getBoundingClientRect(), y = sol(); return y > S * .8 && y < H - 6 && r.x > c.left + 6 && r.x < c.right - 6; };

  /* Poussière, notes, étoiles, gouttes : de petites formes qui vivent une seconde. */
  const FORMES = { poussiere: ['<circle cx="8" cy="8" r="8"/>', ['var(--dot)']], etoile: ['<path d="M8 0l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>', ['#ffc93c', '#ff6a3d']], note: ['<path d="M5 1.500l9-1.500v10.500a3 2.500 0 1 1-2-2.300V4.300l-5 .8v7.400a3 2.500 0 1 1-2-2.300z"/>', ['#8c82f2', '#ff6a3d', '#ffc93c']], goutte: ['<path d="M8 0c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10z"/>', ['#8c82f2']] };
  function emets(quoi, n, x, y, portee = 26, monteDe = 14) {
    if (rexCalme.matches) return; const [d, C] = FORMES[quoi];
    for (let i = 0; i < n; i++) { const e = document.createElement('i'), a = n > 1 ? i / (n - 1) * 2 - 1 : R(-1, 1), T = quoi === 'poussiere' ? R(7, 13) : R(12, 17);
      e.className = quoi === 'poussiere' ? 'be sol' : 'be'; e.innerHTML = `<svg viewBox="0 0 16 16" width="${T}" height="${T}" fill="${choix(C)}">${d}</svg>`; e.style.cssText = `left:${x - T / 2}px;top:${y - T}px;--x:${(a * portee * R(.7, 1.2)).toFixed(0)}px;--y:${(-monteDe * R(.5, 1.3)).toFixed(0)}px;--r:${R(-50, 50).toFixed(0)}deg;animation-delay:${quoi === 'poussiere' ? 0 : i * 60}ms`;
      e.onanimationend = () => e.remove(); boite.append(e); }
  }
  /* Il retombe : un peu de poussière, et l'onglet sous ses pieds sursaute. */
  function choc(v) {
    if (v < 420) return; emets('poussiere', v > 900 ? 6 : 4, r.x, r.y, v > 900 ? 44 : 30, 12); if (r.carte) return;
    const b = [...$('#tabs').children].find(b => { const q = b.getBoundingClientRect(); return r.x >= q.left && r.x < q.right; })?.querySelector('svg'); if (b) { b.classList.remove('boing'); void b.getBoundingClientRect(); b.classList.add('boing'); }
  }

  /* ---------- Ce qu'il sait faire : chaque pas est une image (yield), pour pouvoir l'interrompre à tout moment ---------- */
  function* pause(s) { for (const fin = t + s; t < fin;) yield; }
  function* attends(s) { for (const fin = t + s; t < fin;) { if (!tient()) { yield* tombe(-120); return; } r.y = sol(); yield; } }
  function* fait(g, s = Trex.gestes[REX_GESTES[g][0]].duree) { geste(g); yield* attends(s); if (svg.classList.contains(g)) geste(''); }
  const bord = x => Math.min(W - 30, Math.max(30, x));
  /* Un bond dans son élan. Il retombe sur la même carte, ou plus bas s'il l'a dépassée. */
  function* bond(vx, v = R(-430, -300), apres = '') {
    geste('elan'); for (;;) { v += G * dt; r.y += v * dt; r.x = Math.min(W - 24, Math.max(24, r.x + r.dir * vx * dt)); if (!tient()) return yield* tombe(v, true, r.dir * vx); if (r.y >= sol()) break; yield; }
    r.y = sol(); choc(Math.abs(v) + 60); geste(apres);
  }
  function* va(x, allure = 'pas', sauts = 0) {
    const v = ALLURE[allure], s = x < r.x ? -1 : 1; r.dir = allure === 'recule' ? -s : s; geste(allure);
    while ((x - r.x) * s > 1.5) {
      if (Math.random() < sauts * dt && (x - r.x) * s > v * .5) { yield* bond(v * 1.15, undefined, allure); if (!svg.classList.contains(allure)) return; continue; }
      r.x += s * v * dt; if ((x - r.x) * s < 0) r.x = x; if (!tient()) return yield* tombe(-160, true, s * v * .6); r.y = sol(); yield;
    }
    geste('');
  }
  const cartes = () => [...document.querySelectorAll('#view .card, #view .verdict, #view .aib')].filter(c => { const q = c.getBoundingClientRect(); return q.width > 200 && q.top > S + 40 && q.top < innerHeight - 160; });
  /* Il tombe jusqu'à la barre, ou sur une carte (true : la première qu'il rencontre). v : son élan au départ (vers le haut si négatif). */
  function* tombe(v = 0, carte = null, dx = 0, tourne = 0) {
    const L = carte === true ? cartes().filter(c => c !== r.carte) : carte ? [carte] : []; r.carte = null; geste('air');
    for (;;) {
      v += G * dt; const avant = r.y; r.y += v * dt; r.x += dx * dt; if (r.x < 26 || r.x > W - 26) { r.x = Math.min(W - 26, Math.max(26, r.x)); dx *= -.5; } r.rot = tourne ? r.rot + tourne * dt : r.rot * Math.max(0, 1 - dt * 9);
      if (v > 0) { for (const c of L) { r.carte = c; const y = sol(); if (tient() && avant <= y + 4 && r.y >= y) { r.y = y; break; } r.carte = null; } if (r.carte) break; }
      if (r.y >= H) { r.y = H; break; } yield;
    }
    r.rot = 0; choc(v); yield* fait('pose', .4);
  }
  function* saute(carte, x) { // d'où il est jusque sur une carte
    const y0 = r.y; r.carte = carte; const y1 = sol(); r.carte = null; const h = Math.max(30, y0 - y1 + 46), v = Math.sqrt(2 * G * h), T = v / G + Math.sqrt(2 * (h - (y0 - y1)) / G);
    r.dir = x < r.x ? -1 : 1; yield* fait('pose', .18); yield* tombe(-v, carte, (x - r.x) / T);
  }
  function* descend() { if (r.carte) { r.dir = r.x > W / 2 ? -1 : 1; if (Math.random() < .5) yield* va(r.dir < 0 ? -40 : W + 40, choix(['pas', 'walk'])); if (r.carte) yield* tombe(-400, null, r.dir * 50); } }
  function* sort() { yield* descend(); yield* va(r.x < W / 2 ? -S * .7 : W + S * .7, 'walk'); }
  function* glisse(y, s) { const y0 = r.y; for (let k = 0; k < 1;) { k = Math.min(1, k + dt / s); r.y = y0 + (y - y0) * Trex.doux(k); yield; } }

  /* Quelques pas, sans se presser ; parfois sur la pointe des pieds ou à reculons. */
  function* promenade() {
    const c = r.carte?.getBoundingClientRect(), a = c ? c.left + 24 : 40, b = c ? c.right - 24 : W - 40, allure = parmi([[80, 'pas'], [4, 'walk'], [10, 'furtif'], [6, 'recule']]), loin = R(50, 150);
    const s = r.x + loin > b ? -1 : r.x - loin < a ? 1 : Math.random() < .6 ? r.dir : -r.dir; yield* va(Math.min(b, Math.max(a, r.x + s * loin)), allure, allure === 'pas' ? .07 : 0); // un petit bond en marchant, rarement
  }
  function* kangourou() { r.dir = r.x > W * .55 ? -1 : 1; for (let n = 2 + Math.floor(R(0, 3)); n-- > 0;) { yield* fait('pose', .12); yield* bond(95, R(-470, -380)); if ((r.dir < 0 && r.x < 60) || (r.dir > 0 && r.x > W - 60)) r.dir *= -1; } yield* fait('pose', .3); }
  function* salto() { r.dir = r.x > W * .6 ? -1 : 1; yield* fait('pose', .2); const c = r.carte, T = 2 * 620 / G; geste('elan'); for (let v = -620, k = 0; k < T; k += dt) { v += G * dt; r.y += v * dt; r.rot = -360 * r.dir * Trex.doux(Math.min(1, k / T)); if (r.x > 40 && r.x < W - 40) r.x += r.dir * 34 * dt; yield; } r.rot = 0; r.carte = c; if (!tient()) return yield* tombe(200); r.y = sol(); choc(620); yield* fait('pose', .35); if (Math.random() < .5) yield* fait('wave', 1.7); }
  const raide = () => !!dinoRobe(myDino()).dessin; // Origami et 8 bits ne plient pas : ni en boule, ni assis, ni par terre
  function* roulade() {
    if (raide()) return yield* salto(); yield* descend(); r.dir = r.x > W / 2 ? -1 : 1; yield* fait('pose', .22); geste('boule'); yield* attends(.2);
    const x0 = r.x, n = Math.abs((r.dir > 0 ? W - 40 : 40) - x0) > TOUR * 2 && Math.random() < .35 ? 2 : 1, T = .95 * n; r.boule = 1;
    for (let k = 0; k < 1;) {
      k = Math.min(1, k + dt / T); const a = 360 * n * (.45 * k + .55 * Trex.doux(k)), q = a % 360 / 15, i = Math.floor(q); r.rot = a * r.dir; r.x = x0 + r.dir * TOUR * a / 360;
      r.y = H + (PIEDS - BOULE[1] - BAS[i] - (BAS[i + 1] - BAS[i]) * (q - i)) * Math.min(1, k * 20, (1 - k) * 20); if (Math.random() < dt * 7) emets('poussiere', 1, r.x, H, 18, 8); yield;
    }
    r.boule = 0; r.rot = 0; r.y = H; geste(''); yield* attends(.25); yield* fait('pose', .4); if (Math.random() < .3) yield* etourdi(1.2);
  }
  function* etourdi(s = 1.8) { geste('sonne'); emets('etoile', 4, r.x + r.dir * 10, r.y - S * .82, 34, 16); yield* attends(s); geste(''); }
  /* Il court sans regarder… et se prend le bord de l'écran. */
  function* boum() {
    yield* descend(); const d = r.x < W / 2 ? 1 : -1; yield* va(d > 0 ? W - 30 : 30, 'walk'); emets('etoile', 5, r.x + d * 26, H - S * .7, 30, 26); buzz();
    r.dir = d; let v = -300, vx = -d * 130; geste('air'); for (;;) { v += G * dt; r.y += v * dt; r.x += vx * dt; r.rot = -d * 26 * Math.sin(Math.min(1, (v + 300) / 600) * Math.PI); if (r.y >= H) break; yield; } r.y = H; r.rot = 0; choc(500);
    yield* etourdi(1.9); if (Math.random() < .6) gag('boum'); yield* fait('secoue');
  }
  /* Il trébuche en courant et finit à plat ventre. */
  function* gadin() {
    if (raide()) return yield* boum(); yield* descend(); const d = r.x < W / 2 ? 1 : -1; yield* va(W / 2 - d * R(0, 40), 'walk'); r.dir = d; geste('flop'); const x0 = r.x; for (let k = 0; k < 1;) { k = Math.min(1, k + dt / .85); r.x = bord(x0 + d * 96 * (1 - (1 - k) ** 2)); if (k > .42 && Math.random() < dt * 22) emets('poussiere', 1, r.x + d * 10, H, 20, 10); yield; }
    choc(500); yield* fait('plat', 1.3); if (Math.random() < .5) gag('boum'); yield* fait('debout', .6); yield* fait('secoue');
  }
  function* derape() { yield* descend(); const d = r.x < W / 2 ? 1 : -1; yield* va(W / 2, 'walk'); r.dir = d; geste('freine'); for (let v = 120; v > 6;) { v *= Math.max(0, 1 - dt * 3.2); r.x = bord(r.x + d * v * dt); if (v > 40 && Math.random() < dt * 24) emets('poussiere', 1, r.x + d * 16, H, 16, 12); yield; } geste(''); yield* attends(.3); r.dir = -d; yield* attends(.5); }
  function* autour() { r.dir *= -1; yield* attends(R(1.2, 2.4)); if (Math.random() < .6) { r.dir *= -1; yield* attends(R(.6, 1.4)); } } // il regarde de l'autre côté
  function* assis() { if (raide()) return yield* autour(); geste('assis'); yield* attends(R(3.5, 6)); if (Math.random() < .5) { r.dir *= -1; yield* attends(R(2, 3.5)); } geste(''); yield* attends(.3); } // assis, il finit par se tourner de l'autre côté
  function* pompes() { if (raide()) return yield* danse(); const n = 3 + Math.floor(R(0, 2)); geste('pompes'); for (let i = 0; i < n; i++) { yield* attends(1); if (i > 0) emets('goutte', 2, r.x + r.dir * 22, r.y - S * .55, 22, 16); } gag('pompes', true); yield* fait('plat', 1.5); yield* fait('debout', .6); }
  function* danse() { geste(Math.random() < .55 ? 'dance' : 'rock'); for (let n = 4 + Math.floor(R(0, 4)); n-- > 0;) { emets('note', 1, r.x + R(-26, 26), r.y - S * .8, 14, 34); yield* attends(.55); if (Math.random() < .25) r.dir *= -1; } geste(''); }
  function* queue() { for (let i = 0; i < 9; i++) { r.dir *= -1; yield* i % 3 === 2 ? bond(0, -240) : fait('walk', .13); } yield* etourdi(1.8); }
  function* eternue() { geste('eternue'); yield* attends(.98); gag('atchoum', true); emets('goutte', 3, r.x + r.dir * 34, r.y - S * .55, 20, 8); const x0 = r.x; for (let k = 0; k < 1;) { k = Math.min(1, k + dt / .3); r.x = bord(x0 - r.dir * 22 * (1 - (1 - k) ** 2)); if (!tient()) return yield* tombe(-100); yield; } yield* attends(.5); geste(''); }
  /* Derrière la barre : il plonge, puis seule sa tête dépasse un peu plus loin. */
  function* cachette() {
    yield* descend(); yield* fait('pose', .16); geste('air'); for (let v = -330; r.y < H + S * 1.1; v += G * dt) { r.y += v * dt; yield; }
    geste(''); r.x = R(50, W - 50); r.dir = r.x > W / 2 ? -1 : 1; yield* pause(R(.4, .9)); yield* glisse(H + S * .5, .3); yield* pause(R(.8, 1.6)); r.dir = -r.dir; yield* pause(R(.5, 1.1));
    if (Math.random() < .5) { yield* glisse(H + S * 1.1, .2); r.x = bord(r.x + choix([-1, 1]) * R(70, 160)); yield* pause(R(.3, .7)); yield* glisse(H + S * .5, .25); yield* pause(R(.7, 1.3)); }
    r.y = H + S * .5; geste('elan'); for (let u = -Math.sqrt(2 * G * (S * .5 + 60)); ;) { u += G * dt; r.y += u * dt; if (u > 0 && r.y >= H) { choc(u); break; } yield; } r.y = H; yield* fait('pose', .4);
  }
  /* Par un côté : il sort, puis passe la tête. */
  function* coin() {
    yield* sort(); const d = Math.random() < .5; r.x = d ? W + S * .7 : -S * .7; r.y = H; r.dir = d ? -1 : 1; yield* pause(R(.4, .9));
    yield* va(d ? W + S * .1 : -S * .1, 'furtif'); yield* pause(R(.9, 1.8)); yield* va(R(60, W - 60), 'walk', .8);
  }
  /* Par le haut, la tête en bas ; puis il lâche tout. */
  function* plafond() {
    r.carte = null; r.x = R(W * .35, W * .8); r.dir = Math.random() < .5 ? -1 : 1; r.rot = 180; r.y = -S - 8; geste(''); yield* pause(.3);
    yield* glisse(-S * .42, .4); yield* pause(R(1, 1.8)); yield* glisse(-S * 1.05, .25); r.rot = R(-40, 40); r.y = -10; yield* pause(R(.2, .5)); yield* duCiel(perchoir(r.x));
  }
  function* duCiel(c) { yield* tombe(0, Math.random() < .5 ? c : null, 0); if (!raide() && Math.random() < .35) { yield* fait('flop', .5); yield* fait('plat', 1); yield* fait('debout', .6); } else if (Math.random() < .3) yield* etourdi(); }
  function* duHaut() { yield* sort(); yield* plafond(); }
  /* Une carte à l'écran où il ne cacherait rien : au-dessus, il n'y a que du fond ou la fin d'un titre. */
  function perchoir(x0) {
    for (const c of cartes().filter(c => c.getBoundingClientRect().top < innerHeight - 190).sort(() => Math.random() - .5)) {
      const q = c.getBoundingClientRect(), xs = x0 ? [x0] : [q.right - 52, q.left + q.width * .72, q.left + q.width * .6];
      for (const x of xs) if (x > q.left + 30 && x < q.right - 30 && [[0, .15], [0, .5], [0, .9], [-.36, .5], [.36, .5]].every(([a, b]) => { const e = dessous(x + a * S, q.top - 3 - b * (S - 14)); return e && !e.closest(CLIC + ',p,small,b,ul,.card') && /^(MAIN|BODY|HTML|DIV|SECTION|H2)$/.test(e.tagName); })) { c.rexX = x; return c; }
    }
    return null;
  }
  function* grimpe() {
    yield* descend(); const c = perchoir(); if (!c) return yield* promenade();
    const x = c.rexX; r.carte = c; const y = sol(); r.carte = null;
    if (r.y - y < 260) { if (Math.abs(x - r.x) > 150) yield* va(x + (r.x < x ? -90 : 90), 'walk'); yield* saute(c, x); } else { yield* sort(); r.x = x; r.y = -10; r.rot = R(-30, 30); yield* pause(R(.3, .7)); yield* tombe(0, c); }
    if (r.carte) { yield* attends(.5); yield* choix([assis, danse, g1('tape'), function* () { yield* fait('wave', 1.8); }])(); }
  }
  function* sieste(s) { yield* descend(); yield* fait('baille'); const d = touche; geste('sieste'); for (const fin = t + s; touche === d && t < fin;) { r.y = H; yield; } geste(''); yield* fait(touche === d ? 'baille' : 'hop', touche === d ? undefined : 1.5); touche = t; } // il se réveille tout seul, ou d'un bond si on le touche

  /* Sa vie, quand rien ne se passe : de petites choses qui se suivent, avec de courtes pauses. Une surprise de temps en temps, jamais deux de suite, jamais une des cinq dernières. */
  const g1 = g => function* () { yield* fait(g); }, CALME = [[40, promenade], [15, assis], [12, autour], [11, g1('renifle')], [7, g1('baille')], [7, g1('tape')], [5, g1('hop')], [4, g1('wave')], [3, g1('secoue')]],
    SURPRISES = [[10, danse], [9, grimpe], [8, kangourou], [7, cachette], [14, roulade], [6, coin], [6, duHaut], [5, gadin], [5, derape], [5, eternue], [5, pompes], [4, salto], [4, boum], [4, queue], [1, g1('rire')], [2, g1('rugit')]];
  let surprise = 0; // quand aura lieu la prochaine
  const plusTard = () => { surprise = t + R(18, 38); };
  function* vie() {
    if (surprise < t + 8) surprise = t + R(9, 20); // il vient de se passer quelque chose : il se pose d'abord
    for (;;) {
      yield* attends(R(.9, 3)); const h = new Date().getHours(), nuit = h >= 23 || h < 6;
      if (t - touche > (nuit ? 40 : 100)) { yield* sieste(nuit ? R(35, 60) : R(14, 24)); continue; }
      if (t > surprise) { const f = parmi(SURPRISES.filter(v => !passes.includes(v[1]))); passes = [f, ...passes].slice(0, 5); yield* f(); plusTard(); continue; }
      const f = parmi(CALME.filter(v => v[1] === promenade || v[1] !== calme)); calme = f; if (r.carte && Math.random() < .5) yield* descend(); yield* f();
    }
  }
  let calme = null;
  /* Il arrive : il tombe d'en haut, entre en courant, ou jaillit de derrière la barre. */
  let venu = false;
  function* arrive() {
    r.carte = null; r.rot = 0; geste(''); if (rexCalme.matches) { r.x = W - 56; r.y = H; r.dir = -1; return; }
    if (venu) { r.x = bord(r.x); r.y = H; return; } venu = true; // l'entrée en scène, une fois par ouverture ; ensuite il est simplement là
    const n = Math.random(); r.x = R(W * .25, W * .75); r.dir = r.x > W / 2 ? -1 : 1;
    if (n < .55) { r.y = -10; r.rot = R(-35, 35); yield* tombe(0); }
    else if (n < .8) { const d = Math.random() < .5; r.x = d ? W + S * .7 : -S * .7; r.y = H; yield* va(R(W * .35, W * .65), 'walk'); yield* salto(); }
    else { r.y = H + S * 1.1; geste('elan'); for (let u = -Math.sqrt(2 * G * (S * 1.1 + 90)); ;) { u += G * dt; r.y += u * dt; if (u > 0 && r.y >= H) { choc(u); break; } yield; } r.y = H; yield* fait('pose', .4); }
  }
  const joue = g => { if (boite.dataset.act) { delete boite.dataset.act; dessine(); } r.rot = r.rot % 360; r.boule = 0; scene = g; if (!tour) tour = requestAnimationFrame(passe); };
  /* Il peut être n'importe où (en l'air, la tête en bas, hors de l'écran) : il retombe d'abord sur ses pieds. */
  function* pret() {
    if (r.y < 0 || r.y > H + 4 || r.x < 20 || r.x > W - 20) { r.x = Math.min(W - 60, Math.max(60, r.x)); r.y = Math.min(r.y, -10); r.rot = 0; yield* tombe(0); } else if (Math.abs(r.y - sol()) > 1 || r.rot) yield* tombe(0, true);
  }

  /* ---------- Quand il se montre ---------- */
  const LARGE = () => [...document.querySelectorAll('#view .rex:not(.fixe), #tour .rex')].some(e => { const q = e.getBoundingClientRect(); return q.width > 70 && q.bottom > 30 && q.top < innerHeight - 90; });
  const permis = () => baladeOn() && state && !/^(quiz|rec)$/.test(food?.z?.p) && !draft && !login && !mineur && !abo && !touring && !$('#tabs').hidden && !document.body.classList.contains('clavier') && !document.activeElement?.matches('input:not([type=checkbox]):not([type=range]),textarea') && !document.querySelector('.scan, #tour, #fete, #oeuf') && !LARGE();
  const dessous = (x, y) => document.elementsFromPoint(x, y).find(e => !boite.contains(e));
  function regarde() { // quatre fois par seconde : la place, le look, et s'il peut être là
    const n = $('#tabs').getBoundingClientRect(), bas = [n.top, ...[...document.querySelectorAll('#repos:not([hidden]), #minut, .pkfoot .btn, .achat')].map(e => e.getBoundingClientRect()).filter(q => q.height && q.top > innerHeight * .5 && q.top < n.top).map(q => q.top)];
    boite.style.bottom = Math.max(0, innerHeight - Math.min(...bas)) + 'px'; W = boite.clientWidth; H = boite.clientHeight;
    const ok = permis(); if (!ok && !cache) { cache = true; tais(); boite.classList.remove('la'); scene = null; main = null; delete boite.dataset.act; }
    if (ok && cache) { cache = false; dessine(); boite.classList.add('la'); if (!scene) joue((function* () { yield* arrive(); yield* vie(); })()); }
    if (ok && !scene) joue(vie()); if (ok && look !== JSON.stringify(myDino()) + noel && !boite.dataset.act) dessine();
    if (ok && !main) { const q = corps.getBoundingClientRect(); corps.classList.toggle('prise', ![[.5, .3], [.5, .6], [.4, .85]].some(([a, b]) => dessous(q.left + q.width * a, q.top + q.height * b)?.closest(CLIC))); } // au-dessus d'un bouton, le doigt passe à travers lui
  }
  let avant = 0;
  function passe(ms) {
    tour = 0; t = ms / 1000; dt = Math.min(.05, avant ? t - avant : .016); avant = t;
    if (t - revu > .25) { revu = t; regarde(); }
    if (cache) { avant = 0; setTimeout(() => { if (!tour) tour = requestAnimationFrame(passe); }, 300); return; }
    if (scene) { if (scene.next().done) scene = rexCalme.matches ? (function* () { for (;;) { r.y = H; yield; } })() : vie(); pose(); if (bulle.classList.contains('on')) placeBulle(); }
    tour = requestAnimationFrame(passe);
  }

  /* ---------- L'attraper ----------
     Un petit coup : il réagit. En gardant le doigt dessus : il est pris, on le pose ou on le lance où on veut. */
  function prend(e) {
    touche = t; if (cache || !e.isPrimary) return; const x0 = e.clientX, y0 = e.clientY, m = main = { x: x0, y: y0, vx: 0, vy: 0, tenu: false };
    const saisi = () => { if (main !== m || m.tenu) return; m.tenu = true; buzz(); try { corps.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } delete boite.dataset.act; tais(); if (svg.classList.contains('eat')) dessine(); joue(tenu(m)); };
    const attente = setTimeout(saisi, 170), fini = () => { clearTimeout(attente); for (const [n, f] of L) corps.removeEventListener(n, f); };
    const L = [['pointermove', q => { const n = performance.now(), d = Math.max(8, n - (m.n || n - 16)); m.n = n; if (!m.tenu) { if (Math.hypot(q.clientX - x0, q.clientY - y0) > 8) { if (q.pointerType === 'mouse') saisi(); else { fini(); main = null; } } return; } m.vx = m.vx * .6 + (q.clientX - m.x) / d * 400; m.vy = m.vy * .6 + (q.clientY - m.y) / d * 400; m.x = q.clientX; m.y = q.clientY; }],
      ['pointerup', () => { fini(); if (performance.now() - (m.n || 0) > 120) m.vx = m.vy = 0; const pris = m.tenu; main = null; if (pris) return joue(lache(m)); const c = dessous(x0, y0)?.closest(CLIC); if (c) c.click(); else joue(chatouille()); }], ['pointercancel', () => { fini(); main = null; if (m.tenu) joue(lache(m)); }]];
    for (const [n, f] of L) corps.addEventListener(n, f);
  }
  function* tenu(m) { r.carte = null; r.rot = 0; geste('air'); for (;;) { const q = boite.getBoundingClientRect(), x = m.x - q.left, y = m.y - q.top + S * .55, k = Math.min(1, dt * 22), dx = x - r.x; r.x += dx * k; r.y += (y - r.y) * k; if (Math.abs(dx) > 14) r.dir = dx < 0 ? -1 : 1; r.rot += (Math.max(-38, Math.min(38, dx * 1.6)) - r.rot) * k; yield; } }
  function* lache(m) { const vx = Math.max(-900, Math.min(900, m.vx)), vy = Math.max(-1100, Math.min(700, m.vy)), fort = Math.hypot(vx, vy) > 420; r.y = Math.min(r.y, H - 1); if (fort && Math.random() < .7) gag('lance'); yield* tombe(vy, true, vx, fort ? Math.sign(vx || 1) * 540 : 0); yield* fort ? choix([etourdi, danse, g1('secoue')])() : fait('wave', 1.7); }
  function* chatouille() { yield* pret(); buzz(); if (Math.random() < .55) dit(pickSay('touche')); yield* choix([roulade, salto, g1('rire'), danse, kangourou, g1('wave')])(); }

  /* ---------- Ce qu'il dit ---------- */
  let fin = 0;
  function placeBulle() { const w = bulle.offsetWidth, h = bulle.offsetHeight, cx = r.x + r.dir * 14, x = Math.min(W - w - 10, Math.max(10, cx - w / 2)); bulle.style.transform = `translate(${x.toFixed(1)}px,${Math.max(8, r.y - S - h - 6).toFixed(1)}px)`; bulle.style.setProperty('--q', Math.min(w - 20, Math.max(20, cx - x)).toFixed(0) + 'px'); }
  const tais = () => { clearTimeout(fin); bulle?.classList.remove('on'); boite?.classList.remove('parle'); document.body.classList.remove('rexcause'); };
  function dit(mots) { tais(); if (!mots) return; parole = t; bulle.innerHTML = '<span></span>'; bulle.firstChild.textContent = mots.replace(/ (?=[?!:;»])/g, '\u00a0'); placeBulle(); bulle.classList.add('on'); boite.dataset.n = +(boite.dataset.n || 0) + 1; boite.classList.add('parle'); document.body.classList.add('rexcause'); fin = setTimeout(tais, 1700 + mots.length * 55); }
  const gag = (quoi, toujours) => { if (t - parole > (toujours ? 8 : 20)) dit(pickSay(quoi)); }; // ses blagues restent rares : ce qu'il dit d'utile passe d'abord

  /* Une réaction : il revient si besoin, prend ce qu'il lui faut, fait son geste, parle. */
  const DUREE = { eat: 3.8, lift: 3.6, joy: 3, dance: 4.4, wave: 3.2 };
  function* reagit(act, mots) {
    yield* pret(); r.dir = r.x > W * .6 ? -1 : 1; dessine({ ...myDino(), m: { eat: 'fourchette', lift: 'haltere', wave: '' }[act] ?? myDino().m }, act); boite.dataset.act = act; pose(); yield; geste(act); dit(mots); if (act !== 'wave') buzz();
    if (act === 'dance' || act === 'joy') emets('etoile', 6, r.x, r.y - S * .7, 60, 34);
    yield* attends(rexCalme.matches ? 4 : DUREE[act] || 3); delete boite.dataset.act; dessine();
  }
  return {
    /* Au démarrage de l'appli. */
    lance() {
      if (boite) return; monte(); tour = requestAnimationFrame(passe);
      addEventListener('scroll', () => { touche = t; }, { passive: true }); addEventListener('pointerdown', () => { touche = t; }, { passive: true });
      $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !boite || rexCalme.matches || Math.random() < .8) return; const q = b.getBoundingClientRect(), x = bord(q.left + q.width / 2); setTimeout(() => { if (!cache && !main && !boite.dataset.act && !bulle.classList.contains('on')) joue((function* () { yield* pret(); yield* descend(); yield* va(x, 'walk'); yield* fait('pose', .3); })()); }, 60); }); // on change d'onglet : une fois sur cinq, il y va
    },
    reagit(act, mots) { if (!boite) return false; if ($('#fete')) return true; regarde(); if (cache) return false; joue(reagit(act, mots)); return true; },
    /* À l'ouverture : il arrive, fait coucou et parle. suite : une deuxième phrase, juste après. */
    salue(mots, suite) { if (!boite) return; regarde(); if (cache) return; joue((function* () { yield* arrive(); yield* reagit('wave', mots); if (suite) { yield* attends(.9); dit(suite); yield* fait('assis', 4.5); } })()); },
    stop() { tais(); if (boite) { boite.classList.remove('la'); cache = true; scene = null; delete boite.dataset.act; } },
    /* Pour les contrôles : jouer une scène précise, savoir où il est. */
    scene(n) { const f = { promenade, kangourou, salto, roulade, boum, gadin, derape, assis, pompes, danse, queue, eternue, grimpe, cachette, coin, duHaut, sieste: () => sieste(4), renifle: g1('renifle'), baille: g1('baille'), tape: g1('tape'), chatouille, autour, rire: g1('rire') }[n]; regarde(); if (f && !cache) joue(f()); }, vie: () => { regarde(); if (!cache) joue(vie()); }, etat: () => ({ ...r, carte: !!r.carte, W, H, cache, geste: svg?.getAttribute('class') })
  };
})();

/* ---------- La phrase d'ouverture ----------
   Première fois de la journée : il prend des nouvelles, puis rappelle ce qui manque. Ensuite : un petit rappel utile, ou un simple coucou. */
function rexRappel() {
  const e = state.entries[today()] || {}, h = new Date().getHours(), m = slotNow(), mange = (e.f || []).some(x => x.m === m);
  if (h >= 23 || h < 5) return pickSay('tard');
  if (Calc.oeufs(state).dispo && Math.random() < .5) return pickSay('oeuf');
  if (h < 11 && !e.w) return pickSay('pesee');
  if (!mange && m !== 3 && (m || h >= 7)) return pickSay('plat');
  return '';
}
function rexSalut() {
  if ($('#fete') || document.querySelector('dialog[open]')) return setTimeout(rexSalut, 1000); // une chose à la fois
  const h = new Date().getHours(), moment = h < 11 && h >= 5 ? 'matin' : h >= 18 || h < 5 ? 'soir' : 'midi'; let deja = null;
  try { deja = localStorage.getItem(REXJOUR); localStorage.setItem(REXJOUR, today()); } catch { /* stockage plein */ }
  if (deja === today()) balade.salue(rexRappel() || pickSay('wave')); else balade.salue(pickSay(moment), rexRappel());
}
