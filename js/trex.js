/* ---------- Le T-rex ----------
   Le dessin de Damien (studio Odoma), avec des articulations. Trex.dessine(pose, ce qu'il porte, sa peau, elle) rend le SVG d'une pose ;
   Trex.gestes contient ses animations. Repère : le sol est à 880, la tête en haut à droite. Les accessoires sont dans trex-tenues.js, les skins dans trex-peaux.js. */
const Trex = (() => {
  const NUIT = '#16092B', RAD = Math.PI / 180, PI2 = Math.PI * 2;
  const f = n => Math.round(n * 100) / 100, lerp = (a, b, k) => a + (b - a) * k, borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const traitDe = c => `fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"`;

  /* la pose de base : c'est le dessin validé, à l'identique */
  const BASE = {
    x: 0, y: 0, sx: 1, sy: 1,                // tout le corps : place, hauteur, écrasement (depuis le sol)
    haut: 0, buste: 0,                       // le buste : descend (+) ou monte, se penche en avant (+)
    tete: 0, teteX: 0, teteY: 0, gueule: 0,  // la tête : baisse le nez (+), ouvre la gueule
    paupiere: 0, joie: 0, regard: 0,         // l'œil : fermé (1), joie = fermé en souriant, regard = tourne la pupille
    bras: 0, brasL: 0, main: 0,              // le bras : tourne, s'allonge, la main tourne au poignet
    queue: 0, onde: 0, phase: 0,             // la queue : monte (+), ondule
    sol: 0,                                  // assis (1) : la queue se pose par terre sur toute sa longueur, le derrière aussi
    presX: -89, presH: 0, presR: 0,          // pied de devant (le plus près) : place, hauteur, bascule
    loinX: 89, loinH: 0, loinR: 0,           // l'autre pied
    ombre: 0,                                // l'autre jambe un peu plus foncée, quand elles se croisent
    libre: 0, leve: 0, brasplus: 0,                      // libre : 1 = le geste commande lui-même le bras qui tient l'objet ; leve : 0 = l'objet à sa place, 1 = là où le geste le veut
    chapeau: 0, vent: 0,                     // le chapeau se soulève, la cape vole
    salut: 0, salutA: 0,                     // l'autre bras fait coucou quand la main est prise
    zzz: 0, cri: 0, temps: 0, objetR: 0, pates: 0, // l'objet tenu tourne ; ce qu'il y a sur la fourchette
    brille: 0                                // les couleurs rares : les secondes depuis qu'on l'a choisie (le reflet passe, les étoiles clignotent)
  };

  /* ---------- la matière des couleurs rares : chaque morceau du corps porte son dégradé et l'emmène avec lui ---------- */
  const hexa = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), enHexa = c => '#' + c.map(v => Math.round(borne(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mele = (a, b, k) => { const x = hexa(a), y = hexa(b); return enHexa(x.map((v, i) => lerp(v, y[i], k))); };
  /* la couleur d'une suite de couleurs [[place, couleur], …] à l'endroit u */
  const couleurEn = (s, u) => { if (u <= s[0][0]) return s[0][1]; for (let i = 1; i < s.length; i++) if (u <= s[i][0]) return s[i][0] == s[i - 1][0] ? s[i][1] : mele(s[i - 1][1], s[i][1], (u - s[i - 1][0]) / (s[i][0] - s[i - 1][0])); return s[s.length - 1][1]; };
  /* une matière : s = ses couleurs, n = combien de fois elles se répètent sur le corps, t = leur vitesse */
  const arrets = (m, temps) => {
    const n = m.n || 1, d = (((m.t || 0) * temps) % 1 + 1) % 1, l = []; if (n == 1 && !m.t) return m.s;
    l.push([0, couleurEn(m.s, d)]); for (let j = 0; j < n + 1; j++) for (const [o, c] of m.s) { const u = (j + o - d) / n; if (u > 0 && u < 1) l.push([u, c]); } l.push([1, couleurEn(m.s, (n + d) % 1)]); return l;
  };
  /* les repères : bouge, tourne, l'un dans l'autre, de l'un à l'autre */
  const UN = [1, 0, 0, 1, 0, 0], fois = (...l) => l.reduce(([a, b, c, d, e, g], [h, i, j, k, m, n]) => [a * h + c * i, b * h + d * i, a * j + c * k, b * j + d * k, a * m + c * n + e, b * m + d * n + g]);
  const va = (x, y) => [1, 0, 0, 1, x, y], tourne = (deg, x = 0, y = 0) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; };
  const entre = (A, B, k) => A.map((v, i) => lerp(v, B[i], k)), place = ([a, b, c, d, e, g], [x, y]) => [a * x + c * y + e, b * x + d * y + g];
  const ETOILE = 'M0-1C.1-.3 .3-.1 1 0C.3.1 .1.3 0 1C-.1.3-.3.1-1 0C-.3-.1-.1-.3 0-1z', etoile = (x, y, r, c, a = 1) => r < .5 ? '' : `<path stroke="none" d="${ETOILE}" transform="translate(${f(x)} ${f(y)}) scale(${f(r)})" fill="${c}"${a < 1 ? ` opacity="${f(a)}"` : ''}/>`;
  let compte = 0;

  /* ---------- la queue souple ---------- */
  const B = [380, 600], T = [84, 716], D = [T[0] - B[0], T[1] - B[1]], L2 = D[0] ** 2 + D[1] ** 2;
  const LONG = ([x, y]) => borne(((x - B[0]) * D[0] + (y - B[1]) * D[1]) / L2, 0, 1);
  function souple(p, tombe = 0, bout = 0) { // tombe : assis, elle descend du dos puis s'allonge par terre
    const ang = u => ((p.queue * u + p.onde * u * Math.sin(p.phase - u * 3)) * (1 - p.sol) + p.sol * (tombe * Math.sin(Math.PI * u ** 1.12) + (8 + .3 * bout + p.onde * Math.sin(p.phase)) * doux(borne((u - .3) / .7, 0, 1)))) * RAD, n = 24, c = [[B[0], B[1]]];
    for (let i = 0; i < n; i++) { const a = ang((i + .5) / n), l = 1 + .2 * p.sol, k = l * Math.cos(a) / n, s = l * Math.sin(a) / n; c.push([c[i][0] + D[0] * k - D[1] * s, c[i][1] + D[0] * s + D[1] * k]); }
    const q = ([x, y]) => {
      const u = LONG([x, y]), i = Math.min(n - 1, Math.floor(u * n)), k = u * n - i, a = ang(u);
      const dx = x - B[0] - D[0] * u, dy = y - B[1] - D[1] * u;
      return [lerp(c[i][0], c[i + 1][0], k) + dx * Math.cos(a) - dy * Math.sin(a), lerp(c[i][1], c[i + 1][1], k) + dx * Math.sin(a) + dy * Math.cos(a)];
    };
    /* le repère de la queue à la distance u : la matière se plie avec elle */
    q.repere = u => { const [x, y] = [B[0] + D[0] * u, B[1] + D[1] * u], [X, Y] = q([x, y]), a = ang(u), k = Math.cos(a), s = Math.sin(a); return [k, s, -s, k, X - k * x + s * y, Y - s * x - k * y]; };
    q.angle = pt => ang(LONG(pt)) / RAD; // de combien la queue a tourné à cet endroit : ce qui est posé dessus tourne pareil
    return q;
  }
  /* centre d'un arc de cercle qui passe par a et b, du côté « haut » */
  function centre(a, b, R, cote) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), h = Math.sqrt(R * R - l * l / 4); return [(a[0] + b[0]) / 2 + cote * dy / l * h, (a[1] + b[1]) / 2 - cote * dx / l * h]; }
  function arc(a, b, R, cote, n) { const c = centre(a, b, R, cote), o = []; let u = Math.atan2(a[1] - c[1], a[0] - c[0]), v = Math.atan2(b[1] - c[1], b[0] - c[0]); if (v - u > Math.PI) v -= PI2; if (u - v > Math.PI) v += PI2; for (let i = 0; i <= n; i++) { const q = lerp(u, v, i / n); o.push([c[0] + R * Math.cos(q), c[1] + R * Math.sin(q)]); } return o; }
  const DOS = arc([352, 452], [84, 716], 288, -1, 28), DESSOUS = arc([84, 716], [420, 770], 560, 1, 28);
  /* assis : la queue posée. Son bout touche le sol (à 880), son dessous s'aplatit dessus, son dessus garde sa forme ; M = la place du buste */
  const profil = l => { const t = l.map(([x, y]) => [LONG([x, y]), ((y - B[1]) * D[0] - (x - B[0]) * D[1]) / L2]).sort((a, b) => a[0] - b[0]); return u => { let i = 1; while (i < t.length - 1 && t[i][0] < u) i++; const [a, b] = [t[i - 1], t[i]]; return b[0] - a[0] < 1e-6 ? a[1] : lerp(a[1], b[1], borne((u - a[0]) / (b[0] - a[0]), 0, 1)); }; };
  const HAUTQ = profil(DOS), BASQ = profil([...DESSOUS, [420, 770]]), dansQ = (u, v) => [B[0] + D[0] * u - D[1] * v, B[1] + D[1] * u + D[0] * v];
  function posee(p, M, bout = 0) { // bout : de combien le bout reste levé, pour une nageoire ou une flamme au bout de la queue
    if (p.sol < .001) return souple(p);
    let a = -90, b = 10; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (place(M, souple({ ...p, sol: 1 }, m, bout)(T))[1] > 880 - bout) a = m; else b = m; }
    const q = souple(p, (a + b) / 2, bout), R = envers(M);
    const n = pt => { const u = LONG(pt), v = ((pt[1] - B[1]) * D[0] - (pt[0] - B[0]) * D[1]) / L2, h = HAUTQ(u), k = borne((v - h) / Math.min(-.01, BASQ(u) - h), 0, 1), w = place(M, q(pt)), y = w[1] + (880 - bout * u ** 4 - place(M, q(dansQ(u, BASQ(u))))[1]) * k * p.sol; return place(R, [w[0], y > 880 ? lerp(y, 880, p.sol) : y]); };
    n.repere = q.repere; n.angle = q.angle; return n;
  }
  /* le dos et la queue en tranches : coupe = garde ce qui est au-delà (sens 1) ou en deçà (-1) de la distance u */
  const coupe = (l, u, sens) => { const d = ([x, y]) => sens * (((x - B[0]) * D[0] + (y - B[1]) * D[1]) / L2 - u), o = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length], x = d(a), y = d(b); if (x >= 0) o.push(a); if (x * y < 0) o.push([0, 1].map(j => lerp(a[j], b[j], x / (x - y)))); }); return o; };
  const FLANC = [[352, 452], ...DOS, ...DESSOUS, [420, 770], [420, 452]], U0 = .06, NT = 18, RACINE = coupe(FLANC, U0 + .02, -1), TRANCHES = Array.from({ length: NT }, (_, i) => { const a = lerp(U0, 1, i / NT), b = lerp(U0, 1, (i + 1) / NT); return { u: (a + b) / 2, d: coupe(coupe(FLANC, a - .012, 1), b, -1) }; });
  const CRETE = (() => { const c = centre([352, 452], [84, 716], 288, -1), a0 = Math.atan2(452 - c[1], 352 - c[0]), o = []; let d = -10, avant = 34; for (const r of [31, 27, 23, 19, 15]) { d += avant + r; avant = r; const q = a0 + d / 288; o.push([c[0] + 288 * Math.cos(q), c[1] + 288 * Math.sin(q), r]); } return o; })();

  /* ---------- les pieds : ils touchent toujours le sol quand ils ne sont pas levés ---------- */
  function pied(o, x, h, r, vernis, peau, dessus = '') {
    const a = r * RAD, bas = Math.max(o.talon * Math.sin(a), o.bout * Math.sin(a)) + o.r * Math.cos(a);
    const cx = 515 + x, cy = 880 - bas - h;
    const g = [62, 31, 0].map(k => { const q = o.bout - 38 - k; return `<path d="M${q} ${o.r}a14 14 0 0 1 28 0z"/>`; }).join('');
    return { cx, cy, svg: `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(r)})" fill="${peau(va(-515 - o.x, o.r - 880))}"><circle r="${o.r}"/><path d="M${o.talon} ${o.r - 52}H${o.bout - 52}a52 52 0 0 1 52 52H${o.talon}z"/>${dessus}<g fill="${vernis}">${g}</g></g>` };
  }
  const PRES = { x: -89, r: 54, talon: -54, bout: 118 }, LOIN = { x: 89, r: 38, talon: -38, bout: 116 };

  const COU = 46, ETINCELLES = [[256, 214, 30, .12, 'tete'], [884, 118, 34, .3, 'tete'], [806, 520, 24, .95], [116, 590, 26, .62, 'queue'], [690, 66, 20, .8, 'tete'], [330, 78, 18, .45, 'tete'], [738, 700, 20, .2], [212, 420, 16, .9]];
  const METAL = {};
  const sens = l => l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + x * v - u * y; }, 0) < 0 ? [...l].reverse() : l, envers = ([a, b, c, d, e, g]) => { const D = a * d - b * c; return [d / D, -b / D, -c / D, a / D, (c * g - d * e) / D, (b * e - a * g) / D]; }, matrice = G => `matrix(${G.map(v => Math.round(v * 1e5) / 1e5).join(' ')})`, rondD = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 0 1 ${2 * r} 0a${r} ${r} 0 0 1 ${-2 * r} 0z`;
  const reglages = { dossier: 'metal/' };
  /* les couleurs du personnage : le corps, la crête et le ventre ; « change » = la couleur d'un accessoire quand elle se confondrait avec lui */
  const robes = {
    vert: { nom: 'Vert', corps: '#2FB98A', vif: '#FF6A3D' },
    bleu: { nom: 'Bleu', corps: '#3B86E8', vif: '#FF8A4C', change: { V: '#FF7FA8', V2: '#D95A86' } },
    orange: { nom: 'Orange', corps: '#FF8A34', joue: '#FF5A4F', vif: '#5B3FC4', change: { R: '#D92B4B' } },
    violet: { nom: 'Violet', corps: '#7E57DB', joue: '#C77BEB', vif: '#FF7FA8', change: { V: '#35C2B0', V2: '#249485' } },
    rose: { nom: 'Rose', corps: '#FF86AE', joue: '#FF5588', vif: '#7A4FD0', change: { R: '#D92B4B' } },
    rouge: { nom: 'Rouge', corps: '#E5484D', joue: '#FF8A8C', vif: '#3F3A8E', change: { R: '#3B86E8', R2: '#2A68BD' } },
    jaune: { nom: 'Jaune', corps: '#FFCB3D', joue: '#FF9A4D', vif: '#EE5A4F', change: { J: '#F28A1C', J2: '#C9690B' } },
    turquoise: { nom: 'Turquoise', corps: '#25B4C2', vif: '#FF6F7D' },
    chocolat: { nom: 'Chocolat', corps: '#8A5638', vif: '#FFB08A' },
    acier: { nom: 'Gris acier', corps: '#7E8B9C', vif: '#4C5A78' },
    noir: { nom: 'Noir et or', corps: '#2C2540', joue: '#7A4A78', vif: '#F2AC1B', trait: '#FFC93C', cerne: '#FFC93C', bouche: '#7A1D3A', change: { J2: '#D08A12', J: '#FFDD6B', NB: '#E9A81F', ND: '#6F66CC' } },
    neige: { nom: 'Blanc neige', corps: '#D3E1F0', vif: '#5C8DEB' },
    /* celles de la boutique */
    citron: { nom: 'Citron vert', corps: '#A9DB3C', joue: '#FF9A7A', vif: '#EE4F9B', change: { R: '#7A4FD0', R2: '#5F3AB0' } },
    lavande: { nom: 'Lavande', corps: '#BBA8F5', joue: '#FF8FC0', vif: '#FFD257', change: { V: '#3B86E8', V2: '#2A68BD' } },
    peche: { nom: 'Pêche', corps: '#FFB594', joue: '#FF7F7A', vif: '#2BA59B' },
    bordeaux: { nom: 'Bordeaux', corps: '#8C2346', joue: '#D9587A', vif: '#FFC48A', change: { R: '#3B86E8', R2: '#2A68BD' } },
    massif: { rare: 1, ombre: [.86, .76, .6], nom: 'Or massif', corps: '#F3B62B', vif: '#B26A0C', noir: '#3A1D05', joue: '#FF9A4D', vernis: '#FFF6D0', langue: '#FF9A6B', eclats: ['#FFF6D0', '#FFE07A', '#FFFFFF'], change: { J: '#D9E4F2', J2: '#A9B9CE' },
      peau: { v: [380, 90, 560, 890], s: [[0, '#FFF1B0'], [.16, '#FFD75A'], [.34, '#EFA71C'], [.46, '#FFE68C'], [.6, '#F6BA2C'], [.8, '#CF8210'], [1, '#F0AE26']] },
      ventre: { v: [500, 430, 560, 770], s: [[0, '#C67C12'], [.5, '#A55F09'], [1, '#C67C12']] }, crete: { v: [480, 200, 300, 760], s: [[0, '#C67C12'], [.5, '#9A5607'], [1, '#C67C12']] } },
    /* les couleurs rares : peau, ventre et crete = des dégradés qui traversent tout le corps ; noir et blanc = le trait et le blanc de l'œil ; eclats = la couleur des étincelles */
    lave: { rare: 1, ombre: [.86, .66, .62], nom: 'Lave', corps: '#4A1524', vif: '#FFB02E', noir: '#1E0710', trait: '#FF9A2E', cerne: '#FF7A1F', bouche: '#FF5A1F', levre: '#1E0710', langue: '#FFD24A', joue: '#E0452A', vernis: '#2A0E1C', eclats: ['#FF7A1F', '#FFB52E', '#F0452A'], change: { NB: '#FFC93C', ND: '#9DB2EA', R: '#FF5A4A', R2: '#D93A30', C: '#F7DDB0' },
      peau: { v: [480, 90, 480, 890], s: [[0, '#2A0E1C'], [.45, '#4A1524'], [.66, '#8F1D24'], [.82, '#DE3B1C'], [.93, '#FF7A1F'], [1, '#FFB02E']] },
      ventre: { v: [500, 430, 500, 770], s: [[0, '#FF5F1C'], [.6, '#FF9428'], [1, '#FFC84A']] }, crete: { v: [480, 200, 480, 760], s: [[0, '#FF4A1F'], [.5, '#FF8A24'], [1, '#FFC23C']] } },
    couchant: { rare: 1, ombre: [.94, .72, .66], nom: 'Coucher de soleil', corps: '#EE5A86', vif: '#5B2BB5', noir: '#2A0F45', joue: '#FF9A6B', vernis: '#6A2FC0', langue: '#FFB38A', eclats: ['#FF8A4C', '#F0508C', '#FFC247'], change: { R: '#3FC4D8', R2: '#2A98AC', V: '#3FC4D8', V2: '#2A98AC' },
      peau: { v: [420, 90, 470, 890], s: [[0, '#7A35C9'], [.28, '#C63FB0'], [.5, '#F4527F'], [.74, '#FF8348'], [1, '#FFC24A']] },
      ventre: { v: [500, 430, 560, 770], s: [[0, '#4B1F9E'], [1, '#8A35C4']] }, crete: { v: [480, 200, 300, 760], s: [[0, '#4B1F9E'], [1, '#8A35C4']] } },
    papa: { rare: 1, ombre: [.82, .82, .92], nom: 'Barbe à papa', corps: '#D79BEB', vif: '#FF7DB9', noir: '#3A1D5C', joue: '#FF6FAE', vernis: '#FF5FA6', langue: '#FF7FB4', eclats: ['#FF8AC6', '#7CC6FF', '#B79BFF'], change: { V: '#6547DC', V2: '#4A2FB0' }, 
      peau: { v: [420, 90, 470, 890], s: [[0, '#FF92C8'], [.4, '#DDA0F2'], [.7, '#A3B4FF'], [1, '#6FD0FF']] },
      ventre: { v: [500, 430, 560, 770], s: [[0, '#FF6FB0'], [1, '#FF9CCB']] }, crete: { v: [480, 200, 300, 760], s: [[0, '#3FA4F7'], [.5, '#8A6BF0'], [1, '#FF6FB5']] } }
  };
  const TEINTES = { J: '#FFC93C', J2: '#E9A81F', V: '#8C82F2', V2: '#6F66CC', R: '#EE3E54', R2: '#C92F43', NB: '#16092A', ND: '#160929', C: '#E39A2D', K: '#17092B' };
  /* les accessoires (accessoires.js) : chacun donne ses morceaux, étage par étage */
  const accessoires = {};
  /* ses trois cils, tous pareils : où ils partent sur l'arrondi de l'œil et comment ils penchent ; l'œil ouvert, quand elle rit, quand elle dort, sous un chapeau */
  const CILS = { ouvert: [[70, 44], [44, 26], [18, 8]], rit: [[60, 40], [34, 20], [8, 0]], dort: [[66, -52], [41, -30], [14, -8]], coiffe: [[52, 12], [28, -3], [4, -18]] };
  function dessine(pose = {}, porte = {}, robe = 'vert', elle = false) {
    const habit = typeof robe == 'string' ? robes[robe] : robe, { corps: CORPS, vif: VIF, noir: N = NUIT, blanc = '#fff', trait: L = N, cerne, bouche = N, joue: JOUE = '#FF9FB2', change = {} } = habit, trait = traitDe(L), crayon = traitDe(N);
    const marque = Object.keys(change).map(c => change[c].slice(1)).join(''), teint = h => { for (const c in change) h = h.split(TEINTES[c]).join(change[c]); return h.split('§').join(marque); };
    const p = { ...BASE, ...pose }, noms = Object.keys(porte).filter(n => accessoires[n] && porte[n] > 0).sort((a, b) => (accessoires[a].z || 0) - (accessoires[b].z || 0));
    const K = Math.min(1, Math.max(0, ...noms.filter(n => accessoires[n].lieu == 'main').map(n => porte[n]))), tient = K > 0;
    const C = Math.min(1, Math.max(0, ...noms.filter(n => accessoires[n].lieu == 'cou' || accessoires[n].epaule).map(n => porte[n]))), repos = 13, longueur = 78;
    if (tient && !p.libre) { p.bras = lerp(p.bras, repos + 5 * p.salut + borne(p.bras * (1 - p.salut) * .4, -8, 9), K); p.brasL = lerp(p.brasL, longueur, K); }
    if (p.libre) { p.bras = lerp(repos + p.brasplus, p.bras, p.leve); p.brasL = lerp(longueur, p.brasL, p.leve); }
    /* ce qui se porte au cou : il lève la tête, et on voit son cou */
    p.teteY -= COU * C;
    /* de quoi peindre un morceau : sa couleur ou, pour une couleur rare, un dégradé qui suit ce morceau ; G = la place de la matière dans le repère du morceau ; ombre = un peu plus foncé */
    const uid = pose.id || 'rex' + ++compte, defs = [], faits = {}, metal = habit.metal;
    const fonceDe = k => h => enHexa(hexa(h).map((v, i) => v * lerp(1, (habit.ombre || [.8, .8, .8])[i], k)));
    const peint = (morceau, G = UN, ombre = 0) => {
      const quoi = morceau == 'ventre' || morceau == 'crete' ? morceau : 'peau', part = habit.parts && habit.parts[morceau], m = !part && habit[quoi], plat = part || (quoi == 'peau' ? CORPS : VIF); if (!m) return ombre ? fonceDe(ombre)(plat) : plat;
      const cle = uid + quoi + Math.round(ombre * 100);
      if (!faits[cle]) { faits[cle] = 1; const [x1, y1, x2, y2] = m.v || habit.peau.v;
        defs.push(`<linearGradient id="${cle}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` + arrets(m, p.brille).map(([u, c]) => `<stop offset="${Math.round(u * 1e4) / 1e4}" stop-color="${ombre ? fonceDe(ombre)(c) : c}"/>`).join('') + '</linearGradient>'); }
      if (G == UN) return `url(#${cle})`;
      const id = `${cle}-${++faits[cle]}`; defs.push(`<linearGradient id="${id}" href="#${cle}" gradientTransform="${matrice(G)}"/>`); return `url(#${id})`;
    };
    /* un morceau de métal : son image, découpée au bord du dessin ; G = la place de l'image dans le repère du morceau */
    let toles = 0; const image = (quoi, G = UN) => { const [x, y, w, h] = METAL[quoi]; return `<image href="${reglages.dossier}${metal}-${quoi}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${G == UN ? '' : ` transform="${matrice(G)}"`}/>`; };
    const decoupeEn = (d, dedans) => { const id = `${uid}t${++toles}`; defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`); return `<g clip-path="url(#${id})" stroke="none">${dedans}</g>`; }, tole = (quoi, d, G) => decoupeEn(d, image(quoi, G));
    /* la peau de la tête, pour les paupières */
    const peauSur = d => metal ? tole('corps', d) : `<path d="${d}" fill="${habit.paupiere || peauTete}"/>`;
    const mHaut = fois(va(0, p.haut), tourne(p.buste, 462, 690)), mTete = fois(va(p.teteX, p.teteY), tourne(p.tete, 427, 400)), peauHaut = peint('haut'), peauTete = peint('tete'), peauBras = peint('bras');
    const q = posee(p, mHaut, habit.bout), ab = p.bras * RAD, outils = { p, uid, porte, elle, K, repos, f, q, main: [502 + (86 + p.brasL) * Math.cos(ab), 524 + (86 + p.brasL) * Math.sin(ab)] };
    const etage = e => noms.filter(n => accessoires[n][e]).map(n => { const a = accessoires[n], k = porte[n], [x, y] = a.ancre(outils); return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)}) translate(${f(-x)} ${f(-y)})">${teint(a[e](outils))}</g>`; }).join('') + (habit.plus && habit.plus[e] ? habit.plus[e](outils) : '');
    const sur = (ou, d) => { if (!habit.motif || !habit.motif[ou]) return ''; const id = uid + 'm' + ou; defs.push(`<clipPath id="${id}">${d}</clipPath>`); return `<g clip-path="url(#${id})" stroke="none">${habit.motif[ou](outils)}</g>`; }, contour = d => `<path d="${d}"/>`;
    const pts = a => a.map(v => { const [x, y] = q(v); return f(x) + ' ' + f(y); }).join('L');
    const haut = `translate(0 ${f(p.haut)}) rotate(${f(p.buste)} 462 690)`, tete = `translate(${f(p.teteX)} ${f(p.teteY)}) rotate(${f(p.tete)} 427 400)`, demi = `translate(${f(p.teteX / 2)} ${f(p.teteY / 2)}) rotate(${f(p.tete / 2)} 427 400)`;
    const rond = ([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
    const crete = `<g transform="${tete}" fill="${peint('crete')}">${[238, 306, 374].map(y => rond([352, y, 34])).join('')}</g><g transform="${demi}" fill="${peint('crete')}">${rond([352, 442, 34])}</g>` + CRETE.slice(0, porte.bouee ? 2 : 5).map(([x, y, r]) => `<g fill="${peint('crete', !habit.crete ? UN : q.repere(LONG([x, y])))}">${rond([...q([x, y]), r])}</g>`).join('');
    /* le dos et la queue : d'un bloc pour un aplat ; en tranches qui se plient pour une couleur rare. Le cou aussi : entre la tête et le buste, la matière passe de l'un à l'autre */
    const trace = l => 'M' + l.map(v => v.map(f).join(' ')).join('L') + 'z', rare = habit.peau || metal;
    /* assis : le derrière s'étale par terre jusqu'au talon */
    const talon = 515 + p.presX, bas = Math.min(880, 803 + p.haut), derriere = p.sol < .3 ? '' : 'M' + [[place(mHaut, q([420, 770]))[0] - 60, bas - 70], [talon - 20, bas - 70], [talon - 20, bas - 12], [talon - 52, bas], [place(mHaut, q([420, 770]))[0] - 60, bas]].map(v => place(envers(mHaut), v).map(f).join(' ')).join('L') + 'z', D2 = derriere && `<path d="${derriere}" fill="${peint('haut', q.repere(U0))}"/>`;
    const flanc = D2 + (rare ? `<path d="${trace(RACINE.map(q))}" fill="${peauHaut}"/>` + TRANCHES.map(({ u, d }) => `<path d="${trace(d.map(q))}" fill="${peint('haut', q.repere(u))}"/>`).join('') : `<path d="M352 452L${pts(DOS)}L${pts(DESSOUS)}L420 770V452z" fill="${peauHaut}"/>`);
    const cou = (() => {
      if (!rare || !metal && !(p.tete || p.teteX || p.teteY)) return '';
      const n = metal ? 30 : 12, y = k => lerp(400, 452, k), pt = (x, k) => place(entre(mTete, UN, doux(borne(k, 0, 1))), [x, y(k)]), bord = Array.from({ length: n + 1 }, (_, i) => [pt(352, i / n), pt(502, i / n)]);
      /* chaque tranche étire la matière exactement comme le cou : d'une tranche à l'autre, les reflets se suivent */
      const bandes = Array.from({ length: n }, (_, i) => { const [[g, d], [g2, d2]] = [bord[i], bord[i + 1]], m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], G = m(g, g2), Dr = m(d, d2), H = m(g, d), Ba = m(g2, d2), O = m(H, Ba), h = 52 / n, X = [(Dr[0] - G[0]) / 150, (Dr[1] - G[1]) / 150], Y = [(Ba[0] - H[0]) / h, (Ba[1] - H[1]) / h], y0 = y((i + .5) / n), a = i ? [lerp(g[0], g2[0], -.35), lerp(g[1], g2[1], -.35)] : g, b = i ? [lerp(d[0], d2[0], -.35), lerp(d[1], d2[1], -.35)] : d;
        const M = [...X, ...Y, O[0] - 427 * X[0] - y0 * Y[0], O[1] - 427 * X[1] - y0 * Y[1]]; return metal ? tole('corps', trace([i ? a : place(mTete, [352, 396]), i ? b : place(mTete, [502, 396]), i < n - 1 ? d2 : [502, 454], i < n - 1 ? g2 : [352, 454]]), M) : `<path d="${trace([a, b, d2, g2])}" fill="${peint('haut', M)}"/>`; }).join('');
      return bandes;
    })();
    /* jambes */
    const vernis = habit.griffes ? habit.griffes : elle ? habit.vernis || VIF : blanc;
    const semelle = o => `<circle r="${o.r}"/><path d="M${o.talon} ${o.r - 52}H${o.bout - 52}a52 52 0 0 1 52 52H${o.talon}z"/>`;
    const a = pied(PRES, p.presX, p.presH, p.presR, vernis, G => peint('pied', G), sur('pied', semelle(PRES))), b = pied(LOIN, p.loinX, p.loinH, p.loinR, vernis, G => peint('piedL', G, p.ombre), sur('piedL', semelle(LOIN)));
    const hx = (p.presX + 89) * .2, hanche = [426 + (p.presX + 89) * .4, 700 + p.haut], hancheL = [Math.min(606, 604 + (p.loinX - 89) * .5), 650 + p.haut];
    /* la matière d'une jambe suit la jambe : de la hanche à la cheville, elle tourne et s'allonge avec elle */
    const suit = (h, c, h0, c0) => { const L = Math.hypot(c.cx - h[0], c.cy - h[1]), L0 = Math.hypot(c0[0] - h0[0], c0[1] - h0[1]), a = Math.atan2(c.cy - h[1], c.cx - h[0]) - Math.atan2(c0[1] - h0[1], c0[0] - h0[0]); return fois(va(...h), tourne(a / RAD), [1, 0, 0, L / L0, 0, 0], va(-h0[0], -h0[1])); };
    const mPres = suit(hanche, a, [426, 700], [426, 826]), mLoin = suit(hancheL, b, [604, 650], [604, 842]);
    /* les articulations des dégradés : autour de la hanche et au coin de la bouche, la matière passe en douceur d'un morceau à l'autre */
    const plie = (h, c, l, A, B, ombre) => !habit.peau ? '' : Array.from({ length: 7 }, (_, i) => { const a = Math.max(0, i / 7 - .05) * .8, b = (i + 1) / 7 * .8, pt = k => [lerp(h[0], c.cx, k), lerp(h[1], c.cy, k)].map(f).join(' '); return `<path d="M${pt(a)}L${pt(b)}" stroke-width="${l}" stroke="${peint('peau', entre(A, B, doux((i + .5) / 7)), ombre)}"/>`; }).join('');
    const charniere = !habit.peau || p.gueule < .3 ? '' : `<g transform="rotate(${f(p.gueule)} 540 372)">` + Array.from({ length: 8 }, (_, i) => { const a = i ? 490 + 14 * i - 2 : 427, b = 490 + 14 * (i + 1); return `<path d="M${a} 366H${b}V460H${a}z" fill="${peint('peau', tourne(-p.gueule * (1 - doux((i + .5) / 8)), 540, 372))}"/>`; }).join('') + '</g>';
    const jambe = (h, c, l, coul) => `<path d="M${f(h[0])} ${f(h[1])}L${f(c.cx)} ${f(c.cy)}" fill="none" stroke="${coul}" stroke-width="${l}"/>`;
    /* œil */
    /* le cerne de la couleur du trait : une moitié blanche posée sur un rond sombre, sans liseré clair autour */
    let oeil = metal ? `<circle cx="502" cy="172" r="60" fill="${N}"/><path d="M502 120a52 52 0 0 0 0 104z" fill="${blanc}" transform="rotate(${f(p.regard)} 502 172)"/>` : `${cerne ? `<circle cx="502" cy="172" r="60" fill="${cerne}"/>` : ''}<circle cx="502" cy="172" r="52" fill="${blanc}"/><path d="M502 120a52 52 0 0 1 0 104z" fill="${N}" transform="rotate(${f(p.regard)} 502 172)"/>`;
    const ferme = Math.max(p.paupiere, p.joie);
    if (ferme > .97) oeil = p.joie > p.paupiere ? `<path d="M462 186a40 40 0 0 1 80 0" ${trait}/>` : `<path d="M462 170a40 40 0 0 0 80 0" ${trait}/>`;
    else if (ferme > .02) { const R = metal ? 61.5 : 54, y = -R + 2 * R * ferme, x = Math.sqrt(Math.max(0, R * R - y * y)), z = Math.sqrt(Math.max(0, 52 * 52 - y * y)) - 5; oeil += peauSur(`M${f(502 - x)} ${f(172 + y)}A${R} ${R} 0 ${ferme > .5 ? 1 : 0} 1 ${f(502 + x)} ${f(172 + y)}z`) + (z > 4 && y > -36 ? `<path d="M${f(502 - z)} ${f(172 + y)}H${f(502 + z)}" ${trait}/>` : ''); }
    /* elle : la même base, avec des cils, une joue ronde et les griffes vernies */
    /* ses yeux : un trait suit l'arrondi du haut de l'œil et mène aux trois cils ; il descend quand elle cligne ou dort, et c'est la joue qui remonte quand elle rit */
    let cils = '', sortis = ''; const lunettes = noms.find(n => accessoires[n].cils && porte[n] > .9), coiffe = Math.min(1, Math.max(0, ...noms.filter(n => accessoires[n].lieu == 'tete' && !accessoires[n].leger).map(n => porte[n])));
    if (elle) {
      const rit = p.joie > p.paupiere, k = doux(ferme), vh = rit ? 1 : 1 - 2 * k, vb = rit ? 2 * k - 1 : -1, rx = lerp(51, 43, k), ry = lerp(51, 41, k), cy = 172 + (rit ? 14 : -4) * k;
      const pli = (v, haut) => { const d = `M446 172A56 56 0 0 ${haut} 558 172A56 ${f(56 * Math.abs(v))} 0 0 ${v > 0 ? 0 : 1} 446 172z`; return porte.masque > .9 ? `<path d="${d}" fill="${change.R || TEINTES.R}"/>` : peauSur(d); };
      oeil = k > .8 ? '' : `<g transform="translate(502 ${f(rit ? cy : 172)}) scale(${f(rit ? rx / 51 : 1)}) translate(-502 -172)"><circle cx="502" cy="172" r="52" fill="${blanc}"/><path d="M502 120a52 52 0 0 1 0 104z" fill="${N}" transform="rotate(${f(p.regard)} 502 172)"/>` + (k > .02 ? rit ? pli(vb, 0) : pli(vh, 1) : '') + '</g>';
      const trois = CILS.ouvert.map((o, n) => [0, 1].map(m => lerp(lerp(o[m], CILS.coiffe[n][m], coiffe), CILS[rit ? 'rit' : 'dort'][n][m], k)));
      /* le trait : l'œil ouvert, il s'affine vers l'avant et se fond dans l'œil ; dès qu'elle cligne, il reprend toute son épaisseur */
      const u = Math.min(1, 3 * k), e = 6.5 * u, X = lerp(52, rx, u), H = ry * vh, ar = (x, y, sens) => `A${f(x)} ${f(y)} 0 0 ${sens} `;
      cils = (k < .334 ? `<path d="M${f(495.5 - rx)} ${f(cy)}${ar(rx + 6.5, H + 6.5, 1)}502 ${f(cy - H - 6.5)}${ar(X + e, H + 6.5, 1)}${f(502 + X + e)} ${f(cy)}${e > .1 ? ar(e, e, 1) : 'L'}${f(502 + X - e)} ${f(cy)}${ar(X - e, H - 6.5, 0)}502 ${f(cy - H + 6.5)}${ar(rx - 6.5, H - 6.5, 0)}${f(508.5 - rx)} ${f(cy)}${ar(6.5, 6.5, 1)}${f(495.5 - rx)} ${f(cy)}z" fill="${L}"/>` : `<path d="M${f(502 - rx)} ${f(cy)}` + (Math.abs(vh) < .03 ? `H${f(502 + rx)}` : `${ar(rx, Math.abs(H), vh > 0 ? 1 : 0)}${f(502 + rx)} ${f(cy)}`) + `" ${trait}/>`) ; const cil = ([x, y, b]) => `<path d="M0 0H-10A40 40 0 0 1 -45.3 -21.2" transform="translate(${f(x)} ${f(y)}) rotate(${f(b)})" ${trait}/>`;
      /* avec des lunettes : dehors, ils s'arrêtent au bord de la monture ; là où un chapeau la couvre, ils passent devant lui. Le nom de chaque découpe dit tout son contenu : plusieurs Rex sur la même page ne se mélangent pas */
      if (lunettes) { const m = accessoires[lunettes], traits = m.cils(coiffe, k, rit, porte).map(cil).join(''), decoupe = (id, d) => `<clipPath id="${id}"><path clip-rule="evenodd" d="${d}"/></clipPath><g clip-path="url(#${id})">${traits}</g>`;
        sortis = decoupe('rex-' + lunettes, 'M0 -400H1000V800H0z' + m.bord) + noms.filter(n => accessoires[n].couvre && (n != 'casque' || porte.pirate)).map(n => decoupe(`rex-${n}-${Math.round(p.chapeau * 100)}`, accessoires[n].couvre(p.chapeau))).join(''); }
      else cils += trois.map(([a, b]) => cil([502 - rx * Math.cos(a * RAD), cy - ry * vh * Math.sin(a * RAD), b])).join('');
    }
    if (noms.some(n => accessoires[n].opaque && porte[n] > .9)) oeil = cils = '';
    const joue = elle ? `<circle cx="600" cy="292" r="27" fill="${JOUE}"/>` : '';
    /* gueule : la mâchoire tourne au coin du sourire. Entre les deux mâchoires, la lèvre est tendue des deux côtés : celle de l'autre côté ferme le fond, celle de notre côté fait le coin de la bouche, dans un ton plus foncé que le corps, entre sa couleur et le fond. coin(haut, bas, creux) = le bord d'une lèvre, à ces distances de la charnière */
    const g = p.gueule * RAD, ici = (d, a = 0) => [540 + d * Math.cos(a), 372 + d * Math.sin(a)].map(f).join(' ');
    /* la couleur du corps, en plus foncé et un peu plus vive */
    const fonce = h => { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), gris = (c[0] + c[1] + c[2]) / 3; return '#' + c.map(v => Math.round(borne((gris + (v - gris) * 1.25) * .6, 0, 255)).toString(16).padStart(2, '0')).join(''); };
    const coin = (haut, bas, creux) => `M${ici(-14)}L${ici(haut)}Q${ici(creux, g / 2)} ${ici(bas, g)}L${ici(-14, g)}z`;
    const ouvre = p.gueule > .3, fond = ouvre ? `<path d="${coin(232, 186, 128)}" fill="${bouche}"/><path d="M618 380a42 ${f(Math.min(28, p.gueule * 1.4))} 0 0 1 84 0z" fill="${habit.langue || VIF}" transform="rotate(${f(p.gueule)} 540 372)"/>` : '', levre = ouvre ? `<path d="${coin(130, 122, 74)}" fill="${habit.levre || fonce(CORPS)}"/>` : '';
    const dents = [596, 640, 684, 728].map(x => `<path d="M${x} 372h40l-20 34z"/>`).join('');
    /* bras : une épaule, un avant-bras, une main qui tourne au poignet */
    const l = 588 + p.brasL, MAIN = 'M588 498a26 26 0 0 1 26 26v40a11 11 0 0 1-22 0v-14h-10v14a11 11 0 0 1-22 0V524A28 26 0 0 1 588 498z', epaule = `transform="rotate(${f(p.bras)} 502 524)"`;
    const avant = `<circle cx="502" cy="524" r="26" fill="${peauBras}"/><path d="M496 498H${f(l)}V550H496z" fill="${peauBras}"/>`, POING = `M${f(l - 62)} 498Q${f(l - 38)} 498 ${f(l - 22)} 490H${f(l + 25)}a17.500 17.500 0 0 1 0 35a16.500 16.500 0 0 1-3 33H${f(l - 22)}Q${f(l - 38)} 550 ${f(l - 62)} 550z`, ligne = `<path d="M502 498h34" ${crayon}/>`;
    const bras = tient
      ? `${etage('objet')}<g ${epaule}>${avant}<path d="${POING}" fill="${peauBras}"/>${sur('bras', contour(`M476 498H${f(l - 40)}V550H476z`) + contour(POING))}<path d="M${f(l + 6)} 525h22" fill="none" stroke="${L}" stroke-width="8" stroke-linecap="round"/>${ligne}${etage('bras')}</g>`
      : `<g ${epaule}>${avant}<path transform="translate(${f(p.brasL)} 0) rotate(${f(p.main)} 588 524)" d="${MAIN}" fill="${peauBras}"/>${sur('bras', contour(`M476 498H${f(l)}V550H476z`) + `<path transform="translate(${f(p.brasL)} 0) rotate(${f(p.main)} 588 524)" d="${MAIN}"/>`)}${ligne}${etage('bras')}</g>`;
    const autre = tient && p.salut > .01 ? `<g transform="translate(${f(-215 * (1 - p.salut))} 0) rotate(-12 560 512)"><path d="M540 488H806V536H540z" fill="${peint('bras', va(0, -12), 1)}"/><path fill="${peint('bras', UN, 1)}" transform="translate(806 512) rotate(${f(-170 + p.salutA)}) scale(.95) translate(-588 -524)" d="${MAIN}"/></g>` : '';
    const cri = p.cri > .02 ? `<g opacity="${f(borne(p.cri, 0, 1))}">` + [-24, 6, 36].map((d, i) => { const r0 = 372 + 26 * p.cri + 10 * Math.sin(p.temps * 26 + i * 2), n = i == 1 ? 62 : 46; return `<path transform="rotate(${d + p.gueule * .3} 540 372)" d="M${f(540 + r0 - 40)} 372h${n}" ${crayon}/>`; }).join('') + '</g>' : '';
    const zzz = p.zzz > .02 ? [0, 1, 2].map(i => { const u = (p.temps / 4.2 + i / 3) % 1, k = .5 + .75 * u; return `<path opacity="${f(p.zzz * Math.min(1, u * 5, (1 - u) * 4))}" transform="translate(${f(810 + 60 * u + 16 * Math.sin(u * 7 + i))} ${f(262 - 250 * u)}) scale(${f(k)}) rotate(${f(-8 + 16 * u)})" d="M-22 -26h44l-44 52h44" ${crayon} style="stroke:var(--zzz,#16092b)"/>`; }).join('') : '';
    /* les taches d'une couleur rare (les étoiles de la galaxie) : elles bougent avec le morceau qui les porte, sous les accessoires */
    /* net : ce qui est planté sur le dos ne ressort jamais par-dessous, même au bout de la queue, là où elle est fine */
    const net = d => { if (!d || !habit.net) return d; const l = DESSOUS.map(q), n = l.map(([x, y], i) => { const [a, b] = l[Math.max(0, i - 1)], [c, e] = l[Math.min(28, i + 1)], L = Math.hypot(c - a, e - b) || 1; return [x - (e - b) / L * 60, y + (c - a) / L * 60]; }), id = uid + 'net'; defs.push(`<clipPath id="${id}"><path clip-rule="evenodd" d="M-900 -900H1900V1900H-900z${trace([...l, ...n.reverse()])}"/></clipPath>`); return `<g clip-path="url(#${id})">${d}</g>`; };
    const taches = ou => habit.taches && habit.taches[ou] ? `<g>` + habit.taches[ou].map(([x, y, r, c = '#fff', croix]) => { const [u, w] = ou == 'queue' ? q([x, y]) : [x, y]; return croix ? etoile(u, w, r * (1 + .22 * Math.sin(p.brille * 2.6 + x)), c) : `<circle cx="${f(u)}" cy="${f(w)}" r="${r}" fill="${c}"/>`; }).join('') + '</g>' : '';
    /* les étincelles d'une couleur rare : accrochées à la tête, à la queue ou au buste, elles le suivent partout ; elles s'allument et s'éteignent ; quand on vient de la choisir, une gerbe part de partout */
    const eclats = habit.eclats ? `<g>` + ETINCELLES.map(([x, y, r, ph, ou], i) => etoile(...place(mHaut, ou == 'tete' ? place(mTete, [x, y]) : ou ? place(q.repere(LONG([x, y])), [x, y]) : [x, y]), r * Math.max(0, Math.sin(PI2 * (p.brille / 2.8 + ph))) ** .7, habit.eclats[i % habit.eclats.length])).join('') + (p.brille > 0 && p.brille < 1 ? Array.from({ length: 14 }, (_, i) => { const u = 1 - (1 - p.brille) ** 3, a = i / 14 * PI2 + .2, d = 190 + (i % 2 ? 300 : 230) * u; return etoile(480 + d * Math.cos(a), 460 + d * 1.05 * Math.sin(a), (i % 2 ? 30 : 20) * Math.sin(Math.PI * Math.min(1, p.brille * 1.02)), habit.eclats[i % habit.eclats.length]); }).join('') : '') + '</g>' : '';
    const visage = `<g fill="${blanc}">${dents}</g><path d="M840 372H548a46 46 0 0 1-46-46" ${trait}/>${joue}${etage('masque')}${oeil}<path d="M780 194v20" stroke="${L}" stroke-width="24" stroke-linecap="round"/>${etage('front')}${etage('bande')}<g transform="translate(0 ${f(-p.chapeau)})">${etage('tete')}</g>${etage('yeux')}${lunettes ? sortis : cils}${cri}`;
    /* assis : le derrière s'étale entre la queue et le pied, rien ne flotte */
    const assise = (() => {
      if (p.sol < .3) return ''; const [x, y, r] = [462 + hx, 690 + p.haut, 110], [X, Y, R] = [a.cx, a.cy, 54];
      const d = Math.hypot(X - x, Y - y), n = Math.atan2(Y - y, X - x) - Math.acos(borne((r - R) / d, -1, 1)), [u, v] = [Math.cos(n), Math.sin(n)]; // de la cuisse au pied, un seul arrondi
      return `<path d="M${f(X - 20)} ${f(Y - 34)}H${f(X + 95)}V${f(Y + 4)}H${f(X - 20)}z" fill="${peint('jambeL', mLoin, p.ombre)}"/><path d="M${f(x)} ${f(y)}L${f(x + r * u)} ${f(y + r * v)}L${f(X + R * u)} ${f(Y + R * v)}L${f(X)} ${f(Y)}z" fill="${peint('jambe', mPres)}"/>`;
    })();
    const corps = `<g transform="translate(${f(p.x)} ${f(p.y)}) translate(475 880) scale(${f(p.sx)} ${f(p.sy)}) translate(-475 -880)">${etage('fond')}
<g transform="${haut}">${autre}${habit.sansCrete ? '' : crete}${net(etage('dos'))}</g>
${habit.sansJambes ? '' : `<g>${jambe(hancheL, b, 76, peint('jambeL', mLoin, p.ombre))}${plie(hancheL, b, 76, va(0, p.haut), mLoin, p.ombre)}<g transform="${matrice(mLoin)}">${sur('jambeL', contour('M566 640H642V846H566z'))}${etage('jambeL')}</g>${b.svg}</g>`}
<g transform="${haut}">${flanc}<path d="M352 400H502V770H352z" fill="${peauHaut}"/><circle cx="427" cy="400" r="75" fill="${peauHaut}"/><circle cx="${f(427 + p.teteX)}" cy="${f(400 + p.teteY)}" r="75" fill="${peauHaut}"/>${C ? `<path d="M427 400L${f(427 + p.teteX)} ${f(400 + p.teteY)}" stroke="${peauHaut}" stroke-width="150"/>` : ''}<path d="M500 430a170 170 0 0 1 0 340z" fill="${peint('ventre')}"/>${sur('ventre', contour('M500 430a170 170 0 0 1 0 340z'))}${cou}${sur('torse', contour(trace(sens(FLANC.map(q)))) + (derriere && contour(derriere)) + contour('M352 400H502V770H352z') + `<circle cx="427" cy="400" r="75"/><circle cx="${f(427 + p.teteX)}" cy="${f(400 + p.teteY)}" r="75"/>`)}${taches('queue')}${taches('torse')}${etage('torse')}</g>
${habit.sansJambes ? '' : `<g>${assise}<g transform="translate(${f(hx)} ${f(p.haut)})"><circle cx="462" cy="690" r="110" fill="${peint('cuisse')}"/>${taches('cuisse')}<path d="M572 690a110 110 0 0 0-62-99" ${crayon} transform="rotate(${f(-hx * .5)} 462 690)"/></g>${jambe(hanche, a, 108, peint('jambe', mPres))}${plie(hanche, a, 108, va(hx, p.haut), mPres)}<g transform="${matrice(mPres)}">${sur('jambe', contour('M372 700H480V830H372z'))}${etage('jambe')}</g><g transform="translate(${f(hx)} ${f(p.haut)})">${(x => x && x + `<path d="M572 690a110 110 0 0 0-62-99" ${crayon} transform="rotate(${f(-hx * .5)} 462 690)"/>`)(sur('cuisse', '<circle cx="462" cy="690" r="110"/>'))}${etage('cuisse')}</g>${a.svg}</g>`}
<g transform="${haut}">${etage('taille')}${bras}${etage('cou')}<g transform="${tete}">${fond}${levre}<path d="M427 366H796V372A88 88 0 0 1 708 460H427z" fill="${peint('machoire')}" transform="rotate(${f(p.gueule)} 540 372)"/>${charniere}<g transform="rotate(${f(p.gueule)} 540 372)">${sur('machoire', contour('M427 366H796V372A88 88 0 0 1 708 460H427z'))}${etage('machoire')}</g>${habit.bas ? `<path d="M352 206a62 62 0 0 1 62-62H742a100 100 0 0 1 100 100V350H352z" fill="${peauTete}"/><path d="M352 346H842V372H502V400H352z" fill="${habit.bas}"/>` : `<path d="M352 206a62 62 0 0 1 62-62H742a100 100 0 0 1 100 100V372H502V400H352z" fill="${peauTete}"/>`}<circle cx="502" cy="172" r="88" fill="${peauTete}"/>${sur('tete', contour('M352 206a62 62 0 0 1 62-62H742a100 100 0 0 1 100 100V372H502V400H352z') + '<circle cx="502" cy="172" r="88"/>')}${taches('tete')}${visage}</g></g>
${etage('devant')}${eclats}</g>${zzz}`;
    return (defs.length ? `<defs>${defs.join('')}</defs>` : '') + corps;
  }

  /* ---------- les animations ---------- */
  const doux = k => k * k * (3 - 2 * k), sin = (t, d, ph = 0) => Math.sin(PI2 * (t / d + ph));
  const cles = (t, c) => { if (t <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (t <= c[i][0]) return lerp(c[i - 1][1], c[i][1], doux((t - c[i - 1][0]) / (c[i][0] - c[i - 1][0]))); return c[c.length - 1][1]; };
  const clin = (t, ...q) => Math.max(0, ...q.map(d => 1 - Math.abs(t - d) / .11));
  /* un pas : u de 0 à 1 ; appui (le pied recule avec le sol) puis levée */
  function pas(u, A, appui, leve, talon = 10, pointe = 26) {
    u = ((u % 1) + 1) % 1;
    if (u < appui) { const k = u / appui; return { x: lerp(A, -A, k), h: 0, r: k < .2 ? -talon * (1 - k / .2) : k > .72 ? pointe * doux((k - .72) / .28) : 0 }; }
    const k = (u - appui) / (1 - appui); return { x: lerp(-A, A, doux(k)), h: leve * Math.sin(Math.PI * k), r: lerp(pointe, -talon, doux(k)) };
  }
  const COUCHE = { x: -120, libre: 1, leve: 1, haut: 26, buste: 66, tete: -60, presX: -300, loinX: -150, bras: -66, brasL: 64, main: 0, queue: -40, onde: 7 }, entreP = (a, b, k) => { const o = {}; for (const c in b) o[c] = lerp(a[c] ?? BASE[c], b[c], k); for (const c in a) if (!(c in b)) o[c] = lerp(a[c], BASE[c], k); return o; };
  const gestes = {
    repos: { nom: 'Il attend', duree: 6, vignette: 0, pose: t => ({ haut: 4 * sin(t, 3), sy: 1 + .006 * sin(t, 3, .5), tete: 1.4 * sin(t, 3, .15), teteY: 3 * sin(t, 3, .1), bras: 4 * sin(t, 3, .2), queue: 3 + 4 * sin(t, 6), onde: 9, phase: PI2 * t / 3, paupiere: clin(t, 1.7, 4.4, 4.72), regard: cles(t, [[2.4, 0], [2.7, -28], [3.7, -28], [4, 0]]) }) },
    coucou: { nom: 'Il fait coucou', duree: 3.2, vignette: 1.36, pose: t => { const v = cles(t, [[0, 0], [.45, 1], [2.6, 1], [3.1, 0]]), s = sin(t, .52) * v; return { buste: -6 * v, tete: -14 * v + 1.5 * s, haut: -3 * v + 3 * Math.abs(s), bras: -4 * v + 5 * s, brasL: 66 * v, main: -170 * v + 30 * s, salut: v, salutA: 34 * s, queue: 8 * v, onde: 12, phase: PI2 * t / 1.6, gueule: 14 * v, joie: cles(t, [[.8, 0], [.95, 1], [2.1, 1], [2.25, 0]]) }; } },
    marche: { nom: 'Il marche', duree: 1, vitesse: 2 * 92 / .6, vignette: .02, pose: t => { const a = pas(t + .5, 92, .6, 50, 5, 13), b = pas(t, 92, .6, 50, 5, 13); return { ombre: 1, vent: .3 + .06 * sin(t, .5), presX: a.x, presH: a.h, presR: a.r, loinX: b.x, loinH: b.h, loinR: b.r, haut: 2 + 7 * Math.cos(PI2 * 2 * (t - .06)), buste: 2 + 1.5 * sin(t, .5), tete: -2 + 3 * sin(t, .5, .2), bras: 9 * sin(t, 1), main: 8 * sin(t, 1, -.1), queue: 5 + 3 * sin(t, .5, .3), onde: 11, phase: PI2 * t }; } },
    course: { nom: 'Il court', duree: .56, vitesse: 2 * 128 / (.4 * .56), vignette: .47, pose: t => { const u = t / .56, a = pas(u + .5, 128, .4, 64, 5, 28), b = pas(u, 128, .4, 64, 5, 28), s = Math.sin(PI2 * 2 * (u - .02)); return { ombre: 1, vent: .9 + .08 * s, chapeau: 5 + 5 * s, y: (u % .5) > .4 ? -16 * Math.sin(Math.PI * ((u % .5) - .4) / .1) : 0, presX: a.x, presH: a.h, presR: a.r, loinX: b.x, loinH: b.h, loinR: b.r, haut: -6 + 10 * Math.cos(PI2 * 2 * (u - .2)), buste: 9 + 1.5 * s, tete: -9 + 3 * s, gueule: 15 + 4 * s, bras: -1 + 15 * Math.sin(PI2 * u), brasL: 22, main: 18 * Math.sin(PI2 * u - 1), queue: 16 + 5 * s, onde: 12, phase: PI2 * u }; } },
    saut: { nom: 'Il saute', duree: 2, vignette: .82, pose: t => { const k = (t - .5) / .66, air = k > 0 && k < 1, y = air ? -192 * 4 * k * (1 - k) : 0, v = air ? 1 - 2 * k : 0, sol = cles(t, [[0, 0], [.36, 1], [.5, 0], [1.16, 0], [1.27, 1.1], [1.5, -.25], [1.68, 0]]), e = air ? Math.sin(Math.PI * k) : 0, e2 = doux(Math.min(1, e * 1.5));
      return { y, chapeau: air ? 22 * doux(borne((k - .45) / .4, 0, 1)) * (1 - doux(borne((k - .88) / .12, 0, 1))) : 0, vent: air ? .75 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * (k > .5 ? 1 : .35) : 0, sy: 1 - .09 * sol + .05 * Math.abs(v) * e2, sx: 1 + .06 * sol - .035 * Math.abs(v) * e2, haut: 44 * Math.max(-.3, sol), buste: 5 * Math.max(0, sol) - 5 * e, tete: 6 * Math.max(0, sol) - 13 * e2, gueule: 20 * e2, bras: 12 * Math.max(0, sol) - 6 * e2, brasL: 54 * e2, main: -120 * e2, queue: 10 * Math.max(0, sol) - 26 * v * e2 + 8 * e, onde: 5, phase: 5 * t, presX: -89 + 26 * e, loinX: 89 + 14 * e, presH: 34 * e, loinH: 52 * e, presR: 22 * v * e2, loinR: 16 * v * e2, joie: 0, paupiere: clin(t, 1.85) }; } },
    rugit: { nom: 'Il rugit', duree: 3, vignette: 1.15, pose: t => { const v = cles(t, [[0, 0], [.5, -.6], [.74, 1.08], [.88, 1], [2.05, 1], [2.45, 0]]), w = Math.max(0, v), m = Math.min(0, v), k = v > .85 ? Math.sin(t * 52) : 0; return { vent: -.25 * Math.max(0, w), haut: -26 * m - 4 * w, buste: 8 * m + 3 * w + .5 * k, tete: -16 * m - 23 * w + 1 * k, gueule: 32 * w + 1.4 * k, bras: 26 * -m - 16 * w + 4 * k, brasL: 14 * w, main: -50 * w, queue: -14 * -m + 22 * w + k, onde: 4, phase: t * 9, regard: -16 * w, cri: cles(t, [[.68, 0], [.84, 1], [1.95, 1], [2.15, 0]]), paupiere: clin(t, .4, 2.6) }; } },
    rit: { nom: 'Il rit', duree: 1.9, vignette: .7, pose: t => { const v = cles(t, [[0, 0], [.25, 1], [1.5, 1], [1.85, 0]]), s = Math.abs(sin(t, .56)) * v; return { haut: 5 * v - 5 * s, buste: -2 * v, sy: 1 - .012 * v + .012 * s, tete: -5 * v - 2 * s, gueule: 8 * v + 5 * s, joie: cles(t, [[.05, 0], [.2, 1], [1.6, 1], [1.75, 0]]), bras: 9 * v - 4 * s, queue: 3 * v + 3 * s, onde: 4, phase: PI2 * t / 1.4 }; } },
    danse: { nom: 'Il danse', duree: 1.76, vignette: .33, pose: t => { const u = t / .88, s = Math.sin(PI2 * u), c = Math.cos(PI2 * u), b = Math.abs(s), g = Math.max(0, s), d = Math.max(0, -s); return { vent: .12 - .14 * s, haut: 16 - 24 * b, sy: .985 + .03 * b, buste: 8 * s, tete: -13 * s, teteX: 9 * s, bras: 8 - 10 * s + 13 * c, brasL: 40, main: -80 + 60 * c, queue: -4 - 18 * s, onde: 10, phase: PI2 * u, presH: 40 * d, presR: 14 * d, loinH: 40 * g, loinR: 14 * g, joie: t > .88 ? 1 : 0 }; } },
    /* il tombe du ciel, atterrit en s'écrasant un peu, et parfois il voit des étoiles */
    chute: { nom: 'Il tombe', duree: .5, vignette: .1, pose: t => { const s = sin(t, .25), c = sin(t, .5); return { gueule: 24 + 4 * s, tete: -15 + 3 * c, buste: -5 + 2 * c, bras: -26 + 20 * s, brasL: 62, main: -150 + 20 * s, queue: 30 + 8 * c, onde: 12, phase: PI2 * t / .25, vent: .7, chapeau: 20 + 3 * s, presX: -96, loinX: 84, presH: 30 + 14 * s, loinH: 38 - 14 * s, presR: 16 * s, loinR: -16 * s, sy: 1.03, sx: .98 }; } },
    pose: { nom: 'Il atterrit', duree: .7, vignette: .06, pose: t => { const k = Math.exp(-5.5 * t) * Math.cos(t * 15); return { ombre: 1, haut: 58 * k, sy: 1 - .13 * k, sx: 1 + .09 * k, tete: 13 * k, buste: 4 * k, bras: 22 * k, brasL: 30 * Math.max(0, k), queue: -16 * k, onde: 6, phase: t * 9, chapeau: 26 * Math.max(0, -k), paupiere: t < .13 ? 1 : 0, presX: -89 - 12 * Math.max(0, k), loinX: 89 + 12 * Math.max(0, k) }; } },
    /* de petites occupations, quand il attend : il renifle par terre, bâille en s'étirant, tape du pied */
    renifle: { nom: 'Il renifle par terre', duree: 2.7, vignette: 1.1, pose: t => { const v = cles(t, [[0, 0], [.55, 1], [2, 1], [2.55, 0]]), n = v * Math.max(0, sin(t, .3)); return { haut: 42 * v, buste: 25 * v, tete: 9 * v - 5 * n, teteX: 14 * v + 6 * n, teteY: 6 * v, bras: 12 * v, brasL: 10 * v, queue: 3 + 15 * v, onde: 7 + 7 * v, phase: PI2 * t / .9, paupiere: clin(t, .3, 2.35), regard: 14 * v }; } },
    baille: { nom: 'Il bâille', duree: 2.6, vignette: 1.2, pose: t => { const v = cles(t, [[0, 0], [.7, 1], [1.5, 1.05], [2, 0]]), g = cles(t, [[.2, 0], [.85, 1], [1.45, 1.1], [1.8, 0]]); return { haut: -7 * v, buste: -5 * v, sy: 1 + .02 * v, tete: -15 * v, gueule: 27 * g, paupiere: cles(t, [[.15, 0], [.5, 1], [1.75, 1], [1.95, 0], [2.2, 0], [2.28, 1], [2.36, 0]]), bras: -26 * v, brasL: 54 * v, main: -60 * v, queue: 3 + 9 * v, onde: 6, phase: PI2 * t / 2.6 }; } },
    tape: { nom: 'Il tape du pied', duree: 2.4, vignette: .3, pose: t => { const v = cles(t, [[0, 0], [.25, 1], [2.05, 1], [2.35, 0]]), k = v * Math.max(0, sin(t, .4)); return { haut: 3 * k, buste: -3 * v, tete: -5 * v + 2 * k, regard: -38 * v, loinR: -20 * k, bras: 8 * v, brasL: 12 * v, main: 24 * k, queue: 4 + 4 * k, onde: 6, phase: PI2 * t / 1.2, paupiere: clin(t, .12, 1.5) }; } },
    sonne: { nom: 'Il voit des étoiles', duree: 2, vignette: .6, pose: t => { const v = cles(t, [[0, 0], [.15, 1], [1.4, 1], [1.7, 0]]); return { haut: 12 * v, tete: 9 * v * sin(t, .7), teteX: 9 * v * sin(t, .7, .25), buste: 4 * v * sin(t, .7, .1), regard: cles(t, [[0, 0], [.15, 0], [1.3, 720], [1.31, 0]]), bras: 14 * v, queue: 4 - 6 * v, onde: 9, phase: PI2 * t / .7, paupiere: Math.max(cles(t, [[1.42, 0], [1.5, 1], [1.58, 0], [1.66, 1], [1.74, 0]]), 0) }; } },
    /* pour la balade : il se couche, fait des pompes, trébuche, se secoue… COUCHE = à plat ventre, menton haut */
    couche: { nom: 'Il se couche', duree: 3.2, vignette: .6, pose: t => { const a = sin(t, .8), b = sin(t, .8, .5), c = sin(t, 3.2); return { ...COUCHE, presR: 100 + 26 * a, presH: 74 + 44 * a, presX: -300 + 24 * a, loinR: 100 + 26 * b, loinH: 74 + 44 * b, loinX: -150 + 24 * b, tete: -60 + 5 * sin(t, 1.6), regard: -20 * Math.max(0, c), queue: -40 + 7 * sin(t, 1.6, .2), onde: 7, phase: PI2 * t / 1.6, paupiere: clin(t, 1.1, 2.4) }; } },
    flop: { nom: 'Il se jette à plat ventre', duree: .62, vignette: .2, pose: t => { const k = doux(borne(t / .36, 0, 1)), air = borne(t / .4, 0, 1), sol = t > .4 ? Math.exp(-14 * (t - .4)) : 0; return { ...entreP(BASE, { ...COUCHE, presR: 100, presH: 74, presX: -300, loinR: 100, loinH: 74, loinX: -150 }, k), y: -210 * 4 * air * (1 - air), sy: 1 - .16 * sol, sx: 1 + .08 * sol, gueule: 22 * Math.sin(Math.PI * air) + 16 * sol, bras: -66 * k - 30 * Math.sin(Math.PI * air), brasL: 64, main: -90 * (1 - k), joie: t < .4 ? 1 : 0 }; } },
    debout: { nom: 'Il se relève', duree: .6, vignette: .3, pose: t => { const k = doux(borne(t / .42, 0, 1)), h = Math.sin(Math.PI * borne(t / .42, 0, 1)); return { ...entreP({ ...COUCHE, presX: -260, loinX: -60 }, BASE, k), haut: lerp(COUCHE.haut, 0, k) + 26 * h, bras: lerp(-66, 0, k) + 60 * h, brasL: 40 * h, paupiere: t > .3 && t < .4 ? 1 : 0 }; } },
    pompes: { nom: 'Il fait des pompes', duree: 1, vignette: .5, pose: t => { const b = .5 - .5 * Math.cos(PI2 * t); return { x: -110, haut: lerp(4, 50, b), buste: lerp(34, 50, b), tete: lerp(-28, -44, b), presX: -330, loinX: -200, bras: lerp(46, 34, b), brasL: lerp(76, 14, b), main: lerp(-70, -92, b), queue: lerp(-14, -22, b), onde: 4, phase: PI2 * t, paupiere: .5 * b, gueule: 9 * (1 - b) }; } },
    assis: { nom: 'Il est assis', duree: 2.4, vignette: .4, pose: t => { const s = sin(t, 1.2), c = sin(t, 2.4); return { haut: 77, buste: -4 + 2 * c, tete: -4 + 5 * c, teteX: 5 * c, presX: 64, loinX: 172, presR: -10 + 10 * s, loinR: -10 - 10 * s, bras: 10 + 4 * s, sol: 1, onde: 3, phase: PI2 * t / 2.4, paupiere: clin(t, .9) }; } },
    elan: { nom: 'Il bondit', duree: 1, vignette: .2, pose: t => { const s = sin(t, .25); return { gueule: 20, joie: 1, tete: -14, buste: 3, bras: -10 + 8 * s, brasL: 58, main: -120, queue: 18 + 5 * s, onde: 9, phase: PI2 * t / .4, vent: .9, chapeau: 14, presX: -196, presH: 46, presR: 34, loinX: 196, loinH: 58, loinR: -26, sx: 1.03, sy: .99 }; } },
    furtif: { nom: 'Il marche sur la pointe des pieds', duree: 1.5, vignette: .3, pose: t => { const u = t / 1.5, a = pas(u + .5, 104, .56, 96, 8, 20), b = pas(u, 104, .56, 96, 8, 20), h = Math.cos(PI2 * 2 * (u - .06)); return { ombre: 1, presX: a.x, presH: a.h, presR: a.r, loinX: b.x, loinH: b.h, loinR: b.r, haut: 24 + 16 * h, buste: 13, tete: -5 + 4 * h, teteX: 12 + 8 * h, bras: -14 + 6 * h, brasL: 34, main: 62, queue: 16 + 4 * h, onde: 5, phase: PI2 * u, regard: u % .5 < .25 ? 0 : 180 * doux(borne((u % .5 - .25) * 12, 0, 1)) * (u > .5 ? 1 : 0), paupiere: .22 }; } },
    recule: { nom: 'Il glisse à reculons', duree: 1, vignette: .2, pose: t => { const p = gestes.marche.pose((1 - t) % 1); return { ...p, buste: 7, tete: -4 + 7 * sin(t, .5), bras: 12 * sin(t, 1), queue: 10, chapeau: 0, paupiere: .3 }; } },
    freine: { nom: 'Il freine', duree: .3, vignette: .1, pose: t => { const s = sin(t, .1); return { haut: 26, buste: -16, tete: -4 + s, gueule: 17, bras: -24 + 6 * s, brasL: 60, main: -120, presX: 34, loinX: 190, presR: -15, loinR: -15, queue: 26 + 3 * s, onde: 6, phase: t * 20, vent: .6 }; } },
    plat: { nom: 'Il est par terre', duree: 1.2, vignette: .3, pose: t => ({ ...COUCHE, haut: COUCHE.haut + 4 * sin(t, 1.2), tete: -62, teteY: 34, presX: -300, loinX: -150, presH: 6, loinH: 10, presR: 60, loinR: 60, bras: -62, brasL: 80, main: 0, queue: -46, paupiere: 1 }) },
    secoue: { nom: 'Il se secoue', duree: .8, vignette: .2, pose: t => { const v = Math.sin(Math.PI * t / .8), s = Math.sin(t * 46) * v; return { haut: 14 * v, tete: 14 * s, teteX: 10 * s, buste: 5 * s, sx: 1 + .02 * s, bras: 16 * s, brasL: 20 * v, main: 40 * s, queue: 22 * Math.sin(t * 46 + 1) * v, onde: 14 * v, phase: t * 40, paupiere: 1, gueule: 6 * v, chapeau: 6 * v }; } },
    eternue: { nom: 'Il éternue', duree: 1.7, vignette: 1.1, pose: t => { const v = cles(t, [[0, 0], [.35, .45], [.5, .35], [.95, 1], [1.04, -1.35], [1.2, -1], [1.7, 0]]), m = Math.max(0, v), a = Math.max(0, -v); return { buste: -9 * m + 20 * a, tete: -24 * m + 24 * a, haut: -8 * m + 26 * a, gueule: 13 * m + 26 * (t > .98 && t < 1.25 ? 1 : 0), bras: -30 * m + 26 * a, brasL: 30 * Math.abs(v), main: -100 * m, queue: -10 * m + 30 * a, onde: 6, phase: t * 8, paupiere: cles(t, [[.2, 0], [.8, .8], [.97, 1], [1.25, 1], [1.4, 0]]), chapeau: 26 * (t > 1 && t < 1.3 ? Math.sin((t - 1) / .3 * Math.PI) : 0) }; } },
    rock: { nom: 'Il secoue la tête', duree: .5, vignette: .1, pose: t => { const s = sin(t, .5), b = .5 + .5 * s; return { haut: 10 + 18 * b, buste: 4 + 12 * b, tete: -16 + 44 * b, bras: 8 + 16 * sin(t, .25), brasL: 44, main: -70 + 30 * sin(t, .25), queue: -4 + 18 * b, onde: 8, phase: PI2 * t / .5, joie: 1, gueule: 8 * (1 - b), presH: 0, loinR: -10 * b, chapeau: 8 * (1 - b) }; } },
    boule: { nom: 'Il se met en boule', duree: 1, vignette: 0, pose: t => ({ haut: 70, buste: 40, tete: 66, teteX: -20, teteY: 60, bras: 34, brasL: 20, main: 10, queue: 110, onde: 0, presX: 10, loinX: 130, presH: 26, loinH: 26, presR: -20, loinR: -20, paupiere: 1, chapeau: 0 }) },
    /* il mange, comme dans la vidéo du déjeuner : la fourchette monte, la bouche se referme dessus, il mâche */
    mange: { nom: 'Il mange', duree: 1.9, vignette: .3, pose: t => { const v = cles(t, [[0, 0], [.42, 1], [.62, 1], [.9, 0]]), m = cles(t, [[.6, 0], [.72, 1], [1.44, 1], [1.6, 0]]), a = lerp(-24, -84, v) * RAD, x = lerp(812, 736, v), y = lerp(490, 404, v) + (t < .8 ? 22 * Math.sin(Math.PI * v) : 0), h = [x - 150 * Math.cos(a) - 502, y - 150 * Math.sin(a) - 524];
      return { libre: 1, leve: 1, bras: Math.atan2(h[1], h[0]) / RAD, brasL: Math.hypot(...h) - 86, objetR: a / RAD, pates: cles(t, [[.52, 1], [.58, 0], [1.4, 0], [1.75, 1]]), gueule: cles(t, [[.06, 0], [.38, 25], [.5, 25], [.62, 0]]) + 5 * m * Math.abs(sin(t, .46)), tete: 8 * v - 2 * m, haut: 4 * v - 4 * m * Math.abs(sin(t, .46)), joie: m > .5 ? 1 : 0, queue: 4 + 6 * v + 3 * sin(t, .95), onde: 8, phase: PI2 * t / 1.9 }; } },
    /* il soulève : il fléchit, pousse en fermant l'œil, tient en haut, redescend */
    souleve: { nom: 'Il soulève', duree: 1.2, vignette: .62, pose: t => { const v = cles(t, [[0, 0], [.2, -.45], [.55, 1.05], [.66, 1], [.84, 1], [1.2, 0]]), h = Math.max(0, v), b = Math.max(0, -v); return { libre: 1, haut: 46 * b - 10 * h, sy: 1 - .04 * b + .02 * h, sx: 1 + .03 * b - .012 * h, buste: 9 * b - 5 * h, tete: 5 * b - 13 * h, leve: h, brasplus: 30 * b, bras: -3, brasL: 126, paupiere: cles(t, [[.24, 0], [.32, 1], [.6, 1], [.68, 0]]), queue: 4 + 12 * b - 14 * h, onde: 5, phase: PI2 * t / 1.2, presX: -89 - 14 * b, loinX: 89 + 14 * b }; } },
    dodo: { nom: 'Il dort', duree: 4.2, vignette: 1.4, pose: t => { const s = sin(t, 4.2); return { haut: 77 + 3 * s, buste: 4, tete: 8 + 2 * sin(t, 4.2, .12), teteY: 10 - 5 * s, paupiere: 1, bras: 4 + 2 * s, sol: 1, presX: 64, loinX: 172, presR: 0, loinR: 0, zzz: 1 }; } }
  };
  function poseA(nom, t) { const g = gestes[nom], u = ((t % g.duree) + g.duree) % g.duree; return { ...BASE, ...g.pose(u), temps: t }; }
  const melange = (a, b, k) => { const o = {}; for (const c in BASE) o[c] = c == 'temps' ? b[c] : lerp(a[c], b[c], k); return o; };
  return { reglages, METAL, dessine, etoile, accessoires, arc, DOS, gestes, poseA, melange, BASE, doux, robes, COU, couleurs: { N: NUIT, CORPS: robes.vert.corps, VIF: robes.vert.vif } };
})();
if (typeof module !== 'undefined') module.exports = Trex; // pour les outils et les tests
