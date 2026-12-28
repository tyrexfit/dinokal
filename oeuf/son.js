/* Le son : de vrais craquements, plus c'est rare, plus ça brille, et un grand son pour découvrir le personnage. Ni musique, ni voix. Rien ne joue avant le premier toucher. */
const Son = (() => {
  let c = null, sortie = null, salle = null; const pret = {}, h = (a, b) => a + Math.random() * (b - a);
  const octets = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o.buffer; };
  /* la même chaîne sert au jeu et aux contrôles : un limiteur doux, et une toute petite pièce autour des bruits */
  function chaine(x) {
    const l = x.createDynamicsCompressor(); l.threshold.value = -8; l.ratio.value = 8; l.attack.value = .002; l.release.value = .09; const o = x.createGain(); o.gain.value = .9; o.connect(l);
    /* jamais de saturation dure : rien ne change jusqu'aux trois quarts du maximum, puis ça s'arrondit */
    const m = x.createWaveShaper(), Z = 4096, q = new Float32Array(Z + 1); for (let i = 0; i <= Z; i++) { const v = (i / Z * 2 - 1) * 2.5, a = Math.abs(v); q[i] = Math.sign(v) * (a < .72 ? a : .72 + .25 * Math.tanh((a - .72) / .25)); } m.curve = q; m.oversample = '2x'; const f = x.createGain(); f.gain.value = .4; l.connect(f); f.connect(m); m.connect(x.destination);
    const n = Math.floor(.34 * x.sampleRate), b = x.createBuffer(2, n, x.sampleRate); for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); let y = 0; for (let i = 0; i < n; i++) { const t = i / x.sampleRate; y += (Math.random() * 2 - 1 - y) * (.5 - .4 * i / n); d[i] = t < .006 ? 0 : y * Math.exp(-t / .07); } }
    const r = x.createConvolver(); r.buffer = b; const g = x.createGain(); g.gain.value = .3; r.connect(g); g.connect(l); return [o, r];
  }
  function allume() {
    if (!c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); [sortie, salle] = chaine(c); }
  }
  /* à chaque toucher : le téléphone ne laisse sortir le son qu'après un vrai geste */
  function ouvre() { allume(); if (c && c.state != 'running') c.resume().catch(() => { }); }
  for (const g of ['pointerup', 'touchend', 'click']) addEventListener(g, ouvre, { passive: true });
  /* tout est prêt avant le premier toucher : le premier coup s'entend aussi */
  { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (O) setTimeout(() => { allume(); const x = new O(1, 1, 44100); for (const n in SONS) x.decodeAudioData(octets(SONS[n]), b => { pret[n] = b; }, () => { }); }, 60); }
  /* v = volume, r = vitesse (plus lent = plus grave), quand = dans combien de secondes, cote = gauche ou droite */
  function joue(n, v = 1, r = 1, quand = 0, cote = 0, saute = 0) { if (muet || !c || !pret[n]) return; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; s.buffer = pret[n]; s.playbackRate.value = r; g.gain.value = v; s.connect(g); if (p) { p.pan.value = cote; g.connect(p); } const d = p || g; d.connect(sortie); d.connect(salle); s.start(c.currentTime + Math.max(0, quand), saute); return { s, g }; }
  /* un craquement : un claquement franc, puis d'autres qui courent dans la coquille. n = combien, d = pendant combien de temps, r = plus ou moins grave, gros = la coquille épaisse cède, poids = le coup sourd.
     Il rend les instants de chaque claquement : les fissures avancent exactement dessus. */
  function craque({ n = 3, d = .08, r = 1, v = 1, gros = 0, poids = 0, quand = 0, cote = 0 } = {}) {
    const l = [0]; for (let i = 1; i < n; i++) l.push(d * Math.max(0, (i + h(-.4, .4)) / Math.max(1, n - 1)) ** 1.35); l.sort((a, b) => a - b);
    l.forEach((t, i) => { const fort = !i || n > 6 && i % 5 == 0; joue(fort ? 'f' + (1 + Math.floor(Math.random() * 4)) : 'c' + (1 + Math.floor(Math.random() * 8)), v * (i ? fort ? .62 : h(.25, .7) * (1 - .45 * i / n) : 1), r * h(.86, 1.18), quand + t, Math.max(-1, Math.min(1, cote + (i ? h(-.45, .45) : 0)))); });
    if (gros) joue('gros', gros, h(.94, 1.06) * (.75 + .3 * r), quand); if (poids) joue('poids', poids, h(.96, 1.05), quand); return l;
  }
  /* ce qui brille : à chaque cran, un tintement ; plus c'est rare, plus il y en a, plus ça scintille longtemps. [son, volume, vitesse]
     Trois vitesses seulement (GRAVE, CLAIR, AIGU) : à ces vitesses-là, les tintements sont accordés avec le grand son de la découverte. Tout sonne comme une seule chose */
  const GRAVE = 2 ** (-2 / 12), CLAIR = 2 ** (5 / 12), AIGU = 2 * GRAVE;
  const MONTE = [[], [['gemme', .1, GRAVE]], [['gemme', .15, GRAVE]], [['gemme', .17, GRAVE], ['gemme', .06, CLAIR], ['poudre', .07, 1.2]], [['gemme', .22, CLAIR], ['poudre', .11, 1.15]], [['gemme', .23, CLAIR], ['gemme', .08, GRAVE], ['poudre', .15, 1.1]], [['gemme', .25, CLAIR], ['gemme', .1, AIGU], ['poudre', .19, 1.06], ['cristal', .12, 1.05]], [['gemme', .27, CLAIR], ['gemme', .13, AIGU], ['poudre', .23, 1.03], ['cristal', .16, 1.05]], [['gemme', .28, CLAIR], ['gemme', .16, AIGU], ['poudre', .27, 1], ['cristal', .2, 1]]];
  /* à l'ouverture : la coquille craque, et la lumière tinte par-dessus. Le grand son, lui, est gardé pour le personnage. Jamais de loquet, de couvercle ni de tambour */
  const OUVRE = [[], [['gemme', .18, GRAVE]], [['gemme', .22, GRAVE], ['gemme', .08, CLAIR], ['poudre', .1, 1.15]], ...[.12, .14, .16, .18, .2, .22].map(v => [['gemme', v + .08, CLAIR], ['poudre', v, 1.1]])];
  let traine = []; const garde = q => { if (q) traine = [...traine.slice(-40), q]; };
  /* des petits éclats au hasard, de plus en plus nombreux, à gauche et à droite */
  const pluie = (n, v, d) => { for (let i = 0; i < n; i++) garde(joue('gemme', v * h(.4, 1), [GRAVE, CLAIR, CLAIR, AIGU][Math.floor(Math.random() * 4)], .06 + d * (i + Math.random()) / n, h(-.7, .7))); };
  const epique = (n, ouvert) => { (ouvert ? OUVRE : MONTE)[n].forEach(([s, v, r]) => garde(joue(s, v, r))); if (n > 1) ouvert ? pluie(2 * n - 1, .05 + .008 * n, .5 + .16 * n) : pluie(n - 1, .04 + .006 * n, .3 + .06 * n); };
  /* la découverte du personnage : toujours le même son, en trois tailles. Ça aspire, ça frappe, ça scintille. Le coup tombe exactement quand sa tête remplit l'écran (dans = combien de secondes avant).
     Dessous, un seul bruit de plus : la matière de son skin. [son, volume, vitesse, décalage par rapport au coup] */
  const SIGNE = [['revele1', .42], ['revele2', .42], ['revele3', .75]], FEU = [['feu', .42, 1, -.3]], EAU = [['eau', .34, 1, -.2]], VERRE = [['cristal', .3, 1.05, 0]], PIERRE = [['pierre', .44, 1, -.02]], METAL = [['metal', .24, 1, -.01]], ESPACE = [['espace', .22, .8, -.3]];
  const MATIERES = { 'p:ocean': EAU, 'p:glace': VERRE, 'k:diamants': VERRE, 'p:amethyste': VERRE, 'p:disco': VERRE, 'p:vitrail': VERRE, 'p:aquarium': EAU, 'p:dragon': FEU, 'p:lave': FEU, 'p:eruption': FEU, 'p:robot': METAL, 'p:meteorite': [...PIERRE, ...FEU], 'p:alien': ESPACE, 'p:univers': ESPACE, 'p:trouNoir': ESPACE, 'p:soleil': FEU, 'p:lune': ESPACE, 'p:ultime': PIERRE };
  const revele = (n, id, dans) => { const [nom, avant] = SIGNE[n < 5 ? 0 : n < 7 ? 1 : 2]; garde(joue(nom, .5 + .045 * (n - 3), 1, dans - avant, 0, Math.max(0, avant - dans))); (MATIERES[id] || []).forEach(([m, v, r, t], i) => garde(joue('m-' + m in pret ? 'm-' + m : m, v, r, dans + t, i ? .3 : -.15))); };
  /* sur une carte qui se retourne : le même accord, tout petit */
  const decouvre = (n, dans) => garde(joue('petit', [.16, .26, .38][Math.min(n, 2)], 1, dans)), nomme = n => { garde(joue('gemme', .08 + .012 * n, CLAIR)); };
  /* le silence avant les trois plus rares : tout ce qui traîne s'arrête en douceur */
  const tait = (d = .15) => { if (!c) return; const t = c.currentTime; for (const { s, g } of traine) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, d / 3); s.stop(t + d * 2); } traine = []; };
  /* ce qui touche le sol, doucement : on pose l'œuf, il ne tombe pas */
  function pose(qui, v = 1) { if (qui == 'rex') { joue('rex1', .36 * v, h(.95, 1.05)); return; } joue('oeuf1', .3 * v, h(.96, 1.04)); joue('oeuf1', .08 * v, 1.12, .15); }
  /* couper ou remettre le son : le choix est gardé sur ce téléphone */
  const CLE = 'palier.oeufson'; let muet = false; try { muet = localStorage.getItem(CLE) == 'non'; } catch { }
  const coupe = m => { muet = m; try { localStorage.setItem(CLE, m ? 'non' : 'oui'); } catch { } if (m) tait(.02); };
  return { ouvre, joue, craque, epique, tait, revele, decouvre, nomme, pose, coupe, get muet() { return muet; } };
})();
