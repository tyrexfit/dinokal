/* ---------- Rex dans l'appli ----------
   Ses couleurs, ce qu'il porte, et ce qui le fait bouger. Le dessin est dans trex.js, les accessoires dans trex-tenues.js, les skins dans trex-peaux.js.
   Ces quatre fichiers servent à l'appli et à la page d'invitation (i/). Les clés valides sont aussi dans Calc.DINO (contrôlées à la sauvegarde).
   Pour refaire les images fixes : outils/rex.mjs. */
const DINO_COL = { // nom, corps, crête et ventre (Trex.robes)
  vert: ['Vert', '#2FB98A', '#FF6A3D'], bleu: ['Bleu', '', ''], orange: ['Orange', '', ''], violet: ['Violet', '', ''], rose: ['Rose', '', ''], rouge: ['Rouge', '', ''],
  jaune: ['Jaune', '', ''], turquoise: ['Turquoise', '', ''], chocolat: ['Chocolat', '', ''], gris: ['Gris acier', '', ''], nuit: ['Noir et or', '', ''], neige: ['Blanc neige', '', ''],
  citron: ['Citron vert', '', ''], lavande: ['Lavande', '', ''], peche: ['Pêche', '', ''], bordeaux: ['Bordeaux', '', ''], massif: ['Or massif', '', '']
};
const ROBE = { gris: 'acier', nuit: 'noir' }, robeDe = c => Trex.robes[ROBE[c] || c] || Trex.robes.vert;
for (const c in DINO_COL) { DINO_COL[c][1] = robeDe(c).corps; DINO_COL[c][2] = robeDe(c).vif; }
/* Ce qu'on propose dans « Mon dino ». p = un skin entier, h = sur la tête, y = sur les yeux, k = au cou et au dos, m = dans la main.
   Pour en ajouter un : sa ligne ici, sa clé à la fin de Calc.DINO et de LOOK (lien.js), sa rareté ou son prix dans Calc (OEUFS, BOUTIQUE), son fond de carte (FONDS, oeuf/cartes.js) et son nom dans les langues. */
const DINO_ACC = {
  p: { '': 'Rien', tigre: 'Tigre', requin: 'Requin', pasteque: 'Pastèque', girafe: 'Girafe', vache: 'Vache', fraise: 'Fraise', ananas: 'Ananas',
    ocean: 'Océan', glace: 'Grand froid', couchant: 'Coucher de soleil', papa: 'Barbe à papa', arcenciel: 'Arc-en-ciel', tricot: 'Tricot', amethyste: 'Améthyste', disco: 'Disco', vitrail: 'Vitrail', origami: 'Origami', aquarium: 'Aquarium',
    dragon: 'Dragon', lave: 'Coulée de lave', eruption: 'En éruption', robot: 'Méca-Rex', meteorite: 'Météorite', pixel: '8 bits', alien: 'Alien', univers: 'Le tout premier', trouNoir: 'Trou noir', soleil: 'Le Soleil', lune: 'La Lune', ultime: 'Même pas mort', momie: 'Même pas mal' },
  h: { '': 'Rien', bandeau: 'Bandeau', casquette: 'Casquette', envers: 'Casquette à l’envers', couronne: 'Couronne', casque: 'Casque audio', aureole: 'Auréole', fete: 'Chapeau de fête', haut: 'Haut-de-forme', toque: 'Toque de chef', royale: 'Couronne royale' },
  y: { '': 'Rien', soleil: 'Lunettes de soleil', rondes: 'Lunettes rondes', coeur: 'Lunettes cœur', pirate: 'Cache-œil', masque: 'Masque de héros', pixel: 'Lunettes pixel' },
  k: { '': 'Rien', medaille: 'Médaille d’or', chaine: 'Chaîne en or', noeud: 'Nœud papillon', cravate: 'Cravate', echarpe: 'Écharpe', diamants: 'Rivière de diamants', ceinture: 'Ceinture de champion', bouee: 'Bouée canard', baudruche: 'Ballon', ailesdragon: 'Ailes de dragon', ailes: 'Ailes d’ange', cape: 'Cape', sac: 'Sac à dos', fusee: 'Sac fusée' },
  m: { '': 'Rien', haltere: 'Haltère', eau: 'Gourde', fleur: 'Fleur', crayon: 'Crayon', glace: 'Glace', baguette: 'Baguette magique', epee: 'Épée de légende' }
};
const DINO_DEF = { c: 'vert', h: '', y: '', k: '', m: '', p: '' }; // comme Calc
const PIECE = { noeud: 'papillon', eau: 'gourde', baudruche: 'ballon', // nos clés, quand le dessin porte un autre nom ; puis les anciens accessoires (Calc.DINO_NEUF), pour les liens d'invitation déjà envoyés
  bonnet: 'casquette', cowboy: 'casquette', feu: 'bandeau', cristal: 'royale', etoile: 'pixel', defi: 'cape', pomme: 'gourde', shaker: 'gourde', banane: 'gourde', kettle: 'haltere', ballon: 'haltere', or: 'haltere', coupe: 'epee' };
/* Les skins : leur peau, le geste qu'ils font au repos, et l'effet qui les entoure. Ceux qui ne sont pas ici ont tout dans Peaux, sous leur propre nom. */
const SKIN = { lave: { robe: Tenues.ROBES.lave, geste: 'colere', effet: 'x_feu' }, meteorite: { robe: Tenues.ROBES.roche, geste: 'vol', effet: 'x_roche' }, robot: { robe: Tenues.ROBES.robot, geste: 'robot', effet: 'x_robot' },
  univers: { robe: Tenues.ROBES.univers, geste: 'vol', effet: 'x_univers' }, ultime: { robe: Tenues.ROBES.dernier, geste: 'titan', effet: 'x_os' } };
for (const p in DINO_ACC.p) if (p) SKIN[p] ||= { robe: Peaux[p], geste: Peaux[p].geste };
const AU_DOS = ['cape', 'sac', 'fusee', 'ailes', 'ailesdragon']; // se met aussi par-dessus un skin ; le reste cacherait sa peau
/* Ce qu'on voit vraiment par-dessus ce skin. Origami et 8 bits ont leur propre dessin : rien ne se pose dessus. */
const dessus = (p, v) => !p || AU_DOS.includes(v) && !SKIN[p]?.robe.dessin;
/* Le look, avec un choix en plus : un accessoire qui ne va pas avec le skin l'enlève. */
const dinoAvec = (d, s, v) => ({ ...d, [s]: v, ...(s !== 'p' && v && !dessus(d.p, v) ? { p: '' } : {}) });
/* Est-ce qu'il le porte, là, sous nos yeux ? */
const dinoMet = (d, s, v) => d[s] === v && (s === 'p' || !v || dessus(d.p, v));
const NONE = '<svg class="none" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#9A8FA8" stroke-width="2"/><path d="M6.5 17.5l11-11" stroke="#9A8FA8" stroke-width="2" stroke-linecap="round"/></svg>';
/* Vues rapprochées pour les vignettes : on voit Rex avec l'accessoire, à l'endroit où il se porte. */
const DINO_VB = { p: '18 6 850 850', h: '236 -112 640 640', y: '262 26 600 600', k: '214 0 664 664', m: '290 110 612 612', dos: '-20 30 880 880', ami: '196 -8 700 700', ceinture: '70 56 800 800', bouee: '20 -30 910 910', baudruche: '-66 -30 960 960', epee: '330 40 640 640', baguette: '330 40 640 640' };
const vueDe = (s, v) => DINO_VB[v] || (AU_DOS.includes(v) ? DINO_VB.dos : DINO_VB[s]);

/* Ce qui apparaît autour de lui pendant un geste : des formes à plat, dans nos couleurs. */
const DINO_FX = (() => {
  const e = (x, y, r, c) => `<g>${Trex.etoile(x, y, r, c)}</g>`, o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`, l = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="17" stroke-linecap="round"/>`;
  const note = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M0 0V-86Q34 -78 40 -44" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="-17" cy="2" rx="24" ry="18" fill="${c}" transform="rotate(-18 -17 2)"/></g>`;
  return {
    joy: e(120, 130, 46, '#FFC93C') + e(868, 60, 38, '#FF6A3D') + e(880, 560, 34, '#FFC93C') + o(90, 380, 15, '#8C82F2') + o(300, 10, 13, '#EE3E54'),
    dance: note(130, 190, '#8C82F2') + note(870, 110, '#FF6A3D') + note(886, 580, '#FFC93C'),
    eat: '', lift: l('M842 560l44 -26', '#FFC93C') + l('M858 626h52', '#FFC93C') + l('M842 692l44 26', '#FFC93C'),
    wave: l('M800 520q26 44 0 88', '#FFC93C') + l('M842 490q44 74 0 148', '#FFC93C')
  };
})();

/* Ce qu'il porte vraiment, pour le dessin. geste : pendant une réaction, il tient aussi son haltère ou sa fourchette par-dessus un skin. */
function dinoPorte(d, xmas, geste) {
  const S = SKIN[d.p], P = {}, met = v => { v = PIECE[v] || v; if (Trex.accessoires[v]) P[v] = 1; };
  if (S?.effet) met(S.effet);
  if (!S) { met(d.h); met(d.y); }
  if (xmas && !S && !AU_DOS.includes(d.k)) met('echarpe'); else if (dessus(d.p, d.k)) met(d.k); // en décembre, son écharpe
  if (!S || geste) met(d.m);
  return P;
}
const dinoRobe = d => SKIN[d.p]?.robe || robeDe(d.c);
/* Le dessin d'une pose. Origami et 8 bits ne sont pas faits des mêmes morceaux, et rien ne plie chez eux : ils bougent d'un bloc, comme des figurines, d'un pied sur l'autre et par petits bonds. */
function dinoTrace(pose, porte, robe, elle) {
  if (!robe.dessin) return Trex.dessine(pose, porte, robe, elle);
  const { y = 0, haut = 0, buste = 0, tete = 0, presH = 0, loinH = 0, paupiere = 0 } = pose, o = { ...pose, y: y + haut * .5 - Math.max(presH, loinH) * .5 };
  if (robe === Peaux.pixel) return robe.dessin(paupiere > .5 ? { ...o, brille: 2.5 } : o); // il dort : l'image où il cligne
  return `<g transform="rotate(${(buste * .5 + tete * .15 + (presH - loinH) * .09).toFixed(2)} 508 880)">${robe.dessin(o)}</g>`;
}
let dinoN = 0;
/* Le dessin. act : le geste que l'appli va lui demander (le reste est dans ses classes : walk, wave, joy, hop, dance, eat, lift, avec dodo pour dormir) ;
   neuf : l'accessoire qui tombe sur lui ; joie : content, sans bouger (cartes à partager) ; vue : une vignette, cadrée de près et immobile. */
function dinoSvg(d = myDino(), { dodo = false, xmas = noel, cls = '', vb = '4 -14 910 910', vue = '', act = '', neuf = '', joie = false, elle = !!d.elle } = {}) {
  const id = 'rx' + (++dinoN), porte = dinoPorte(d, xmas, act), geste = SKIN[d.p]?.geste, calme = !!vue || / ?\bfixe\b/.test(cls);
  const pose = joie ? { ...Trex.poseA('saut', 0), joie: 1, gueule: 13, tete: -8, bras: -8, queue: 9 } : dodo ? Trex.poseA('dodo', 1) : geste && !vue ? Tenues.GESTES[geste](1) : Trex.poseA('repos', 0);
  const data = [d.c, d.p || '', Object.keys(porte).join('+'), dodo ? 'dodo' : '', elle ? 'elle' : '', neuf ? PIECE[neuf] || neuf : ''].join('|');
  if (typeof document !== 'undefined' && !calme) rexVeille();
  return `<svg class="rex c-${d.c} ${cls}${calme && !/\bfixe\b/.test(cls) ? ' fixe' : ''}${dodo ? ' dodo' : ''}" viewBox="${vue || vb}" width="200" height="200" aria-hidden="true" focusable="false" data-rex="${data}"><g class="corps">${dinoTrace({ ...pose, ...(vue ? { gueule: 0, joie: 0, cri: 0 } : {}), brille: 1.1, id }, neuf ? { ...porte, [PIECE[neuf] || neuf]: 0 } : porte, dinoRobe(d), elle)}</g>${DINO_FX[act] ? `<g class="fx">${DINO_FX[act]}</g>` : ''}</svg>`;
}

/* ---------- Ce qui le fait bouger ----------
   Un seul moteur pour tous les Rex visibles. Il lit le geste demandé dans leurs classes, passe en douceur de l'un à l'autre, et s'arrête dès qu'il n'y a plus personne à l'écran.
   Au repos : 30 dessins par seconde, pendant un geste : autant que l'écran. Les vignettes et les pastilles d'amis (.fixe) ne bougent jamais, et personne si le téléphone demande moins d'animations. */
const REX_GESTES = { // classe : [animation, vitesse, combien de fois (0 : sans fin)]
  walk: ['course', 1, 0], hop: ['saut', 1.35, 1], joy: ['saut', 1.35, 2], dance: ['danse', 1.15, 0], eat: ['mange', 1, 2], lift: ['souleve', 1, 3], wave: ['coucou', 1, 1],
  pas: ['marche', 1, 0], air: ['chute', 1, 0], pose: ['pose', 1, 1], sonne: ['sonne', 1, 1], rire: ['rit', 1, 1], rugit: ['rugit', 1, 1], sieste: ['dodo', 1, 0],
  elan: ['elan', 1, 0], furtif: ['furtif', 1, 0], recule: ['recule', 1, 0], freine: ['freine', 1, 0], flop: ['flop', 1, 1], renifle: ['renifle', 1, 1], baille: ['baille', 1, 1], tape: ['tape', 1, 1], debout: ['debout', 1, 1], pompes: ['pompes', 1, 0], assis: ['assis', 1, 0], plat: ['plat', 1, 0], secoue: ['secoue', 1, 1], eternue: ['eternue', 1, 1], rock: ['rock', 1, 0], boule: ['boule', 1, 0] }; // ceux-là servent à la balade (balade.js)
const rexVies = new WeakMap();
let rexTour = 0, rexVus = [], rexCompte = 0;
const rexCalme = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
/* Quelqu'un vient d'être dessiné : on regarde au prochain passage. */
function rexVeille() { rexCompte = 0; if (!rexTour) rexTour = requestAnimationFrame(rexPasse); }
function rexPasse(ms) {
  rexTour = 0; const t = ms / 1000;
  if (rexCompte <= 0) { // cinq fois par seconde : qui est à l'écran ?
    rexCompte = 12; const tous = [...document.querySelectorAll('.rex:not(.fixe)')], H = innerHeight;
    rexVus = document.getElementById('oeuf') ? [] : tous.filter(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > -40 && r.top < H + 40; });
    if (!tous.length) return; // plus personne : le prochain dinoSvg() relance
    if (!rexVus.length) { setTimeout(rexVeille, 300); return; }
  }
  rexCompte--; for (const e of rexVus) rexBouge(e, t);
  rexTour = requestAnimationFrame(rexPasse);
}
function rexBouge(e, t) {
  let v = rexVies.get(e);
  if (!v) { const [c, p, porte, dodo, elle, neuf] = e.dataset.rex.split('|'); v = { d: { c, p }, robe: dinoRobe({ c, p }), porte: Object.fromEntries(porte.split('+').filter(Boolean).map(x => [x, 1])), dodo, elle: !!elle, neuf, id: 'rv' + (++dinoN), corps: e.querySelector('.corps'), ne: t, nom: '', dit: 0, sans: !!e.closest('#fete') }; rexVies.set(e, v); }
  const L = e.classList, parle = e.closest('.talk.pop,#balade.parle'), voulu = Object.keys(REX_GESTES).find(k => L.contains(k)) || '';
  if (voulu !== v.classe) { v.classe = voulu; v.nom = voulu; v.t0 = t; v.avant = v.pose; if (rexCalme.matches && v.pose) return; }
  let pose, vif = !!v.nom; const u = t - v.t0;
  if (v.nom) {
    const [g, vite, fois] = REX_GESTES[v.nom], T = u * vite, D = Trex.gestes[g].duree;
    if (fois && !v.sans && T >= D * fois) { v.nom = ''; v.avant = v.pose; v.t0 = t; if (v.classe === 'hop') { L.remove('hop'); v.classe = ''; } vif = true; } else pose = Trex.poseA(g, T % D);
  }
  if (!pose) pose = v.dodo ? Trex.poseA('dodo', t - v.ne) : SKIN[v.d.p]?.geste ? Tenues.GESTES[SKIN[v.d.p].geste](t - v.ne) : Trex.poseA('repos', t - v.ne);
  const fondu = v.avant ? (t - v.t0) / .22 : 1;
  if (fondu < 1) { pose = Trex.melange(v.avant, { ...Trex.BASE, ...pose }, Trex.doux(fondu)); vif = true; } else v.avant = null;
  if (parle) { if (v.bulle !== parle.dataset.n) { v.bulle = parle.dataset.n; v.dit = t; } const k = t - v.dit; if (k < 1.3) { pose = { ...pose, gueule: 15 * Math.abs(Math.sin(k * 11)) * Math.min(1, (1.3 - k) * 4) }; vif = true; } }
  let porte = v.porte;
  if (v.neuf) { const k = (t - v.ne - .4) / .55; porte = { ...porte, [v.neuf]: k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2 }; vif ||= k < 1; }
  if (rexCalme.matches && v.pose) return;
  if (!vif && v.dessine && t - v.dessine < .03) return; // au repos, une image sur deux suffit
  v.dessine = t; v.pose = { ...Trex.BASE, ...pose };
  v.corps.innerHTML = dinoTrace({ ...pose, temps: t - v.ne, brille: 1.1 + t - v.ne, id: v.id }, porte, v.robe, v.elle);
}
/* Mina, l'amie rose de Rex (écrans du Duo). */
const MINA = { c: 'rose', h: '', y: '', k: '', m: '', p: '', elle: true }; // elle : les cils et la joue
