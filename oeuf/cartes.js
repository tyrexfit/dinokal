/* Les cartes de l'œuf : le lien avec l'appli, les 9 raretés, ce qu'on peut trouver, le tirage et le dessin.
   Cette page s'ouvre dans l'appli, en plein écran (js/oeufs.js). Tout ce qui est gagné, porté ou traduit passe par « pont ». */
const pont = parent !== window && parent.oeufPont;
if (!pont) location.replace('../');
const tx = pont ? pont.tx : s => s, txn = pont ? pont.txn : (n, a, b) => b, MAJ = s => s.toLocaleUpperCase(document.documentElement.lang);
/* les couleurs de l'appli, de jour comme de nuit */
const V = pont ? pont.couleurs() : { bg: '#c6efd8' };
document.documentElement.lang = pont ? pont.langue() : 'fr';
document.documentElement.classList.toggle('nuit', !!V.nuit);
for (const k in V) if (k !== 'nuit') document.documentElement.style.setProperty('--' + k, V[k]);

const NUIT = '#16092B', CREME = '#FFFAF0';
/* les 9 raretés : leur nom et leurs couleurs viennent de l'appli (RARETES) ; sur = combien d'œufs il faut en moyenne pour en trouver une (null : le reste). La chance n'est jamais affichée. */
const NIVEAUX = [{ sur: null }, { sur: 5 }, { sur: 1 / .085 }, { sur: 36 }, { sur: 180 }, { sur: 830 }, { sur: 4000 }, { sur: 20000, secret: 1 }, { sur: 1000000, secret: 1 }].map((N, n) => ({ ...N, ...(pont ? pont.raretes[n] : {}) }));
/* ce qu'il y a dans les œufs : la liste et les raretés sont dans Calc.OEUFS ; ici, le fond de chaque carte [fond, rond] */
const F = { or: ['#FFC632', '#FFDD7D'], violet: ['#7A4FD0', '#9A74E6'], eau: ['#25B4C2', '#5FD3DD'], rose: ['#FF9DBC', '#FFC3D6'], bleu: ['#3B86E8', '#6CA8F5'], abricot: ['#FF8A4C', '#FFAE80'], rouge: ['#EE5A4F', '#FF8074'], nuit: ['#2A1A6E', '#3F2A9E'] };
const FONDS = { 'c:violet': F.or, 'c:rose': F.violet, 'c:rouge': F.bleu, 'c:jaune': F.violet, 'c:turquoise': F.rose, 'c:chocolat': F.or, 'c:gris': F.rose, 'c:nuit': F.abricot, 'c:neige': F.bleu,
  'h:envers': F.violet, 'y:rondes': F.or, 'k:echarpe': F.bleu, 'k:noeud': F.or, 'm:fleur': F.violet, 'h:couronne': F.violet, 'h:casque': F.or, 'y:soleil': F.rose, 'y:coeur': F.or, 'k:chaine': F.violet, 'k:medaille': F.bleu, 'k:ceinture': F.rose, 'h:aureole': F.bleu,
  'p:tigre': F.eau, 'p:requin': F.or, 'p:pasteque': F.rose, 'p:ocean': F.abricot, 'p:amethyste': F.nuit, 'p:dragon': F.eau, 'p:lave': ['#FFC23C', '#FFD87A'], 'p:robot': ['#FFC632', '#FFDD7D'], 'p:univers': ['#FFF3DC', '#FFD9E8'], 'p:ultime': ['#F0452A', '#FF6A2A'] };
const SKINS = {}, ORDRE = [];
if (pont) pont.contenu.forEach((l, n) => l.forEach(id => {
  const [s, v] = id.split(':'), d = { ...DINO_DEF, m: '', [s]: v }, acc = Trex.accessoires[PIECE[v] || v];
  SKINS[id] = { id, s, v, n, nom: MAJ(tx(s === 'c' ? DINO_COL[v][0] : DINO_ACC[s][v])), porte: dinoPorte(d, false), robe: dinoRobe(d), ...(s === 'p' ? { geste: SKIN[v].geste } : { simple: s === 'c' ? 'robe' : 'accessoire', lieu: acc && acc.lieu, piece: PIECE[v] || v }), fond: FONDS[id][0], rond: FONDS[id][1] };
  ORDRE.push(id);
}));

/* ce que montre la carte : [x, y, largeur] dans le dessin du T-rex ; en entier pour une couleur ou un skin */
const CADRES = { tete: [236, -112, 640], yeux: [262, 26, 600], cou: [214, 0, 664], dos: [-20, 30, 880], taille: [70, 56, 800], main: [226, 46, 676], queue: [-66, 34, 930] }, ENTIER = [18, 6, 850], LARGE = [-74, -124, 1040], P = { x: 12, y: 12, l: 232, h: 252 };
const cadreDe = s => s.simple == 'accessoire' ? CADRES[s.lieu] : s.simple ? ENTIER : LARGE;

/* la taille d'un nom pour qu'il tienne : une ligne, sinon deux */
const mesure = document.createElement('canvas').getContext('2d');
function largeur(t, k = 100, g = 800) { mesure.font = `${g} ${k}px Rex, RexT`; return mesure.measureText(t).width; }
function tient(nom, larg = 226, max = 40) {
  const un = Math.min(max, larg / largeur(nom) * 100); if (un >= 27 || !nom.includes(' ')) return { l: [nom], k: un };
  const m = nom.split(' '); let b = null; for (let i = 1; i < m.length; i++) { const l = [m.slice(0, i).join(' '), m.slice(i).join(' ')], w = Math.max(...l.map(x => largeur(x))); if (!b || w < b.w) b = { l, w }; }
  return { l: b.l, k: Math.min(25, larg / b.w * 100) };
}
let nCarte = 0;
/* il ne parle pas : la bouche reste fermée, partout */
const MUET = { gueule: 0, cri: 0, joie: 0 };
const perso = (s, pose, id) => Trex.dessine({ ...pose, ...MUET, id }, s.porte, s.robe);
const poseDe = (s, v) => s.geste ? Tenues.GESTES[s.geste](v) : Trex.poseA('repos', v);
/* les coquilles : de petits morceaux de l'œuf, autant que la carte en donne */
const COQUE = (x, y, r, k) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M-25 -3Q0 -17 25 -3L20 8H-20z" fill="#CDF2E1"/><path d="M-25 -3L-17 5L-9 -4L0 6L9 -4L17 5L25 -3C28 21 14 34 0 34C-14 34 -28 21 -25 -3z" fill="#2FB98A"/><circle cx="-10" cy="16" r="5" fill="#1F9C73"/><circle cx="8" cy="22" r="4" fill="#1F9C73"/><circle cx="14" cy="11" r="2.500" fill="#1F9C73"/></g>`;
const tas = q => { const n = q < 4 ? q == 1 ? 1 : 2 : q < 7 ? 3 : 4, k = [0, 2.4, 1.75, 1.2, .86][n], rangs = Math.ceil(q / n), l = []; for (let i = 0; i < q; i++) { const L = Math.floor(i / n), dans = Math.min(n, q - L * n); l.push(COQUE((128 + ((i % n) - (dans - 1) / 2) * 216 / n).toFixed(1), (138 + (L - (rangs - 1) / 2) * Math.min(216 / n, 226 / rangs) - 15 * k).toFixed(1), (i * 47) % 44 - 22, k.toFixed(2))); } return l.join(''); };
const propre = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/* la face : le cadre a la couleur de la rareté, écrite dessous, le fond celle du skin ; cache = pas encore trouvé : on voit sa rareté et son ombre (ou un ?, s'il est secret), pas son nom */
function face(s, cache) {
  const N = NIVEAUX[s.n], u = 'c' + ++nCarte, R = tx(N.nom), k0 = Math.min(cache ? 40 : 30, 226 / largeur(R, 100, 700) * 100), t = tient(s.nom, 226, 38), deux = t.l.length > 1, haut = deux ? 290 : 304, [x, y, l] = cache && s.simple == 'robe' ? [20, 30, 860] : cadreDe(s), k = P.l / l;
  const fond = `<rect x="${P.x}" y="${P.y}" width="${P.l}" height="${P.h}" ${cache ? N.secret ? 'fill="#0C0630"' : 'class="vide"' : `fill="${s.fond}"`}/>${!s.q && !cache ? `<circle cx="128" cy="150" r="${s.simple ? 96 : 104}" fill="${s.rond}"/>` : ''}`, v = s.v0 || 1.1;
  const corps = s.q ? tas(s.q) : cache && N.secret ? `<text x="128" y="206" text-anchor="middle" font-family="Rex" font-weight="800" font-size="190" fill="#fff">?</text>` : `<g class="perso${cache ? s.simple == 'robe' ? ' pale' : ' ombre' : ''}" transform="translate(${P.x} ${P.y}) scale(${k.toFixed(4)}) translate(${-x} ${-y})">${perso(s, { ...(s.n > 2 && !cache ? poseDe(s, v) : {}), brille: s.n > 2 ? 1.1 : 0 }, u)}</g>`;
  return `<svg viewBox="0 0 256 360" aria-hidden="true"><defs><clipPath id="${u}k"><rect x="${P.x}" y="${P.y}" width="${P.l}" height="${P.h}" rx="13"/></clipPath></defs><rect width="256" height="360" rx="22" fill="${N.c}"/>
<g clip-path="url(#${u}k)">${fond}<g class="dedans">${corps}</g></g><g class="dehors"></g>
<g fill="${N.encre}" text-anchor="middle">${cache ? '' : `<g font-family="Rex, RexT" font-weight="800" font-size="${t.k.toFixed(1)}">${t.l.map((m, i) => `<text x="129" y="${(haut + i * t.k * .98).toFixed(1)}">${propre(m)}</text>`).join('')}</g>`}<text x="128" y="${cache ? 326 : deux ? 345 : 343}" font-family="RexT" font-weight="700" font-size="${k0.toFixed(1)}">${propre(R)}</text></g></svg>`;
}
/* où en est cette rareté : neuf bosses, comme la crête de Rex, remplies jusqu'à elle */
const CRANS = n => `<svg class="crans" viewBox="0 0 98 11" aria-hidden="true">${NIVEAUX.map((_, i) => `<path d="M${i * 11} 11a5 5 0 0 1 10 0z"${i > n ? ' opacity=".28"' : ''}/>`).join('')}</svg>`;
/* le dos : la tête de Rex en très gros plan */
const DENTS = (x, y, n, l, h) => Array.from({ length: n }, (_, i) => `M${x + i * l} ${y}h${l}l${-l / 2} ${h}z`).join('');
const DOS_CARTE = `<svg viewBox="0 0 256 360" aria-hidden="true"><defs><clipPath id="dosk"><rect x="12" y="12" width="232" height="336" rx="13"/></clipPath></defs><rect width="256" height="360" rx="22" fill="#FBFFF8"/><g clip-path="url(#dosk)"><rect width="256" height="360" fill="#2FB98A"/><path d="${DENTS(92, 236, 6, 34, 34)}" fill="#fff"/><path d="M270 236H86a34 34 0 0 1-34-34" fill="none" stroke="${NUIT}" stroke-width="12" stroke-linecap="round"/><circle cx="104" cy="112" r="50" fill="#fff"/><path d="M104 62a50 50 0 0 1 0 100z" fill="${NUIT}"/><path d="M222 88v22" stroke="${NUIT}" stroke-width="17" stroke-linecap="round"/></g></svg>`;

/* ---------- le tirage : un œuf = une rareté, c'est celle de la dernière carte. Toujours trois cartes, et toujours au moins un petit skin (une couleur ou un accessoire simple).
   Un Caillou donne deux petits skins et une carte de coquilles ; à partir d'Os, la belle carte vient avec deux petits skins ---------- */
/* du plus rare au plus courant ; ce qui reste est un caillou */
function rarete(hasard = Math.random) { let r = hasard(); for (let n = 8; n > 0; n--) { const c = 1 / NIVEAUX[n].sur; if (r < c) return n; r -= c; } return 0; }
const coquilles = q => ({ id: 'coquilles', n: 0, q, porte: {}, fond: '#ADE3C6', rond: '#ADE3C6', nom: MAJ(txn(q, '{n} coquille', '{n} coquilles')) });
const DOUBLON = [1, 2, 3, 10, 30, 100, 300, 1000, 5000]; // un skin déjà trouvé se change en coquilles
function tirage(force = -1, hasard = Math.random) {
  const eus = pont.eus(), n = force >= 0 ? force : rarete(hasard), au = l => l[Math.floor(hasard() * l.length)], pris = [], un = n => { const tous = ORDRE.filter(i => SKINS[i].n == n), libres = tous.filter(i => !pris.includes(i)), neufs = libres.filter(i => !eus.includes(i)), id = au(neufs.length ? neufs : libres.length ? libres : tous); pris.push(id); return neufs.length ? SKINS[id] : { ...SKINS[id], double: DOUBLON[n] }; };
  const der = un(n); return [n ? un(0) : coquilles(1 + Math.floor(hasard() * 3)), un(0), der];
}
