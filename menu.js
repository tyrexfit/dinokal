/* Menu et liste de courses : la portion de la personne, le choix des plats, ce qu'il faut acheter. Aucun accès à l'écran ni au stockage.
   Chargé à la demande après recettes.js (voir js/cuisine.js). Tests : tests/menu.test.js.
   Réponses (q) : { j: jours, m: repas prévus (0 petit-déj, 1 déjeuner, 2 dîner, 3 collation), pers, n: 0 flemme, 1 vite fait, 2 on cuisine,
     deux: cuisiner une fois pour deux repas, e: ce qu'il y a dans la cuisine ['f' four, 'a' air fryer, 'm' micro-ondes, 'x' mixeur, 'p' poêle et casserole], sans: clés de SANS, mag: clé de MAG, bud: € ou null, non: recettes refusées, fav: préférées, cal: réglage des prix }
   Objectif : { base: { k, p }, jours: [{ k, p }…] }, un par jour (jours de séance et de repos). */
self.Menu = (() => {
  const D = self.CUISINE, I = D.ing, ID = Object.keys(I), NUM = Object.fromEntries(ID.map((k, i) => [k, i])), R = new Map(D.rec.map(r => [r.id, r]));
  // Part de chaque repas dans la journée : petit-déj, déjeuner, dîner, collation
  const PK = [0.24, 0.33, 0.31, 0.12], PP = [0.22, 0.32, 0.32, 0.14];
  const SANS = { vege: 'vi pc po cr', vegan: 'vi pc po cr la oe mi', porc: 'pc', poisson: 'po cr', gluten: 'gl', lait: 'la', oeufs: 'oe', coque: 'co', arachide: 'ar', soja: 'so', sesame: 'se', moutarde: 'mo' };
  const MAG = { discount: 0.94, grande: 1, quartier: 1.16, bio: 1.6 }; // écart moyen avec une grande surface : outils/recettes/prix.md
  const LEGUM = new Set(['pchiche', 'hr', 'hb', 'corail', 'lentilles', 'lentv', 'tofu', 'tofuf', 'pst', 'farpc']), ROUGE = new Set(['boeuf', 'steak', 'porc']), CHARC = new Set(['jambon', 'bacon']);
  const LONG = { poulet: 'volaille', cuisse: 'volaille', pilon: 'volaille', dinde: 'volaille', boeuf: 'boeuf', steak: 'boeuf', porc: 'porc', jambon: 'porc', bacon: 'porc', saumon: 'poisson', saumonf: 'poisson', colin: 'poisson', thon: 'poisson', sardine: 'poisson', maquereau: 'poisson', crevette: 'poisson', tofu: 'tofu', tofuf: 'tofu', pst: 'tofu', seitan: 'seitan', oeuf: 'oeuf', corail: 'legum', lentilles: 'legum', lentv: 'legum', pchiche: 'legum', hr: 'legum', hb: 'legum' };
  const FEC = { riz: 'riz', rizmin: 'riz', rizr: 'riz', pates: 'pates', gnocchi: 'pates', lasagne: 'pates', raviolis: 'pates', nouilles: 'nouilles', nouillesb: 'nouilles', painc: 'pain', tortilla: 'pain', burger: 'pain', pita: 'pain', mie: 'pain', galette: 'pain', brick: 'pain', patepizza: 'pain', pdt: 'pdt', patdouce: 'pdt', semoule: 'semoule', boulgour: 'semoule', polenta: 'semoule', quinoa: 'semoule' };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), propre = n => +n.toFixed(2);

  /* ---------- Quantités ---------- */
  // Le plus petit écart qu'on sait mesurer en cuisine : une pièce, une demi-cuillère à café (une entière au-delà d'une cuillère à soupe), 5 g
  const pas = (id, g) => { const o = I[id]; return o.u ? o.u[0] * o.u[1] : o.sp && g < o.sp[0] * 4 ? o.sp[1] / (g < o.sp[0] * 0.95 ? 2 : 1) : g < 250 ? 5 : 10; };
  const rond = (id, g) => { const s = pas(id, g); return propre(Math.max(s, Math.round(g / s) * s)); };
  /* Jamais plus qu'une vraie assiette (mx dans ingredients.mjs) : 4 œufs, une boîte de lentilles, 4 tranches de pain. Un peu moins le matin et en collation. */
  const plafond = (id, t) => { const m = I[id].mx * (t === 1 ? 1 : t === 0 ? 0.8 : 0.7); if (!m) return Infinity; const s = pas(id, m); return propre(Math.max(s, Math.floor(m / s + 1e-6) * s)); };
  const fois = (L, n) => L.map(([id, g]) => [id, propre(g * n)]);
  /* Total d'une liste [[ingrédient, grammes]…] : k, p, c, f, et g = poids une fois cuit. */
  function total(L) {
    const t = { k: 0, p: 0, c: 0, f: 0, g: 0 };
    for (const [id, g] of L) { const o = I[id], q = g / 100; t.k += o.v[0] * q; t.p += o.v[1] * q; t.c += o.v[2] * q; t.f += o.v[3] * q; t.g += g * (o.y ?? 1); }
    return t;
  }
  const base = r => r.i.map(([id, g]) => [id, rond(id, g)]); // une portion ordinaire, pour les autres personnes
  const grille = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => +(a + i * s).toFixed(3));
  const GA = grille(0.6, 1.8, 0.05), GB = grille(0.5, 1.9, 0.05), GR = grille(0.8, 1.3, 0.1), GX = grille(0.7, 1.7, 0.05);
  /* La recette à la taille de la personne : K kcal et P g de protéines visés pour ce repas. La part de protéines et le féculent bougent
     chacun de leur côté, les légumes et la sauce beaucoup moins : le plat reste le même plat. note : 0 = parfait. */
  function portion(r, K, P) {
    const essai = (L, f) => { let k = 0, p = 0; const q = L.map(([id, g]) => { const x = Math.min(rond(id, g * f), plafond(id, r.t)); k += I[id].v[0] * x / 100; p += I[id].v[1] * x / 100; return x; }); return { f, k, p, q }; };
    const note = (k, p) => { const a = (k - K) / K / 0.04, e = (P - p) / P; return a * a + (e > 0 ? (e / 0.1) ** 2 : (e / 0.45) ** 2); };
    let b = { n: Infinity };
    if (r.bloc || !r.i.some(x => x[2])) {
      for (const f of GX) { const e = essai(r.i, f), n = note(e.k, e.p) + 0.5 * ((f - 1) / 0.5) ** 2; if (n < b.n) b = { n, i: r.i.map((x, j) => [x[0], e.q[j]]) }; }
    } else {
      const G = [['p', GA], ['c', GB], [undefined, GR]].map(([s, L]) => { const X = r.i.filter(x => x[2] === s); return X.length ? L.map(f => essai(X, f)) : [{ f: 1, k: 0, p: 0, q: [] }]; });
      let m;
      for (const x of G[0]) for (const y of G[1]) for (const z of G[2]) {
        const n = note(x.k + y.k + z.k, x.p + y.p + z.p) + 0.5 * ((x.f - 1) / 0.6) ** 2 + 0.5 * ((y.f - 1) / 0.7) ** 2 + 0.4 * ((z.f - 1) / 0.3) ** 2 + 0.3 * ((x.f - y.f) / 0.6) ** 2;
        if (n < b.n) { b = { n }; m = [x, y, z]; }
      }
      const c = [0, 0, 0]; b.i = r.i.map(x => { const j = x[2] === 'p' ? 0 : x[2] === 'c' ? 1 : 2; return [x[0], m[j].q[c[j]++]]; });
    }
    return { i: b.i, note: b.n, t: total(b.i) };
  }
  /* Ce qui manque encore après la recette : jusqu'à deux ajouts simples (un fruit, du pain, un yaourt). */
  function complete(r, t, K, P, plus, min = 0.06) {
    const L = [], pris = new Set(r.i.map(x => x[0])); let k = t.k, p = t.p;
    const n = (k, p) => ((K - k) / K / 0.05) ** 2 + (Math.max(0, P - p) / P / 0.12) ** 2;
    while (L.length < 2 && ((K - k) / K > min || (P - p) / P > 0.15)) {
      let b = null; const n0 = n(k, p);
      for (const [id, g] of plus) { if (pris.has(id)) continue; const v = I[id].v, x = n(k + v[0] * g / 100, p + v[1] * g / 100); if (x < n0 * 0.8 && (!b || x < b.x)) b = { x, id, g }; }
      if (!b) break;
      pris.add(b.id); L.push([b.id, b.g]); k += I[b.id].v[0] * b.g / 100; p += I[b.id].v[1] * b.g / 100;
    }
    return L;
  }

  /* ---------- Ce que la personne peut manger et cuisiner ---------- */
  const contient = r => new Set(r.i.flatMap(x => (I[x[0]].x || '').split(' ')).filter(Boolean));
  const interdits = q => new Set((q.sans || []).flatMap(s => (SANS[s] || '').split(' ')));
  const permis = (r, q) => { const non = interdits(q); return ![...contient(r)].some(x => non.has(x)); };
  /* Ce que chaque lettre de r.e demande : une de ces cases suffit. b, de l'eau bouillante, tout le monde en a. */
  const BESOIN = { p: 'p', c: 'p', m: 'm', M: 'mp', N: 'mp', f: 'f', F: 'fa', a: 'a', x: 'x' };
  const faisable = (r, q) => [...r.e].every(c => !BESOIN[c] || [...BESOIN[c]].some(k => q.e.includes(k)));
  /* À l'air fryer dès qu'il y en a un : plus rapide que le four. Les temps (r.a) et le niveau de flemme suivent. */
  const air = (r, q) => r.e.includes('a') || r.e.includes('F') && q.e.includes('a');
  const niveau = (r, q) => { if (!r.a || !air(r, q)) return r.n; const m = r.a[0] + r.a[1]; return Math.min(r.n, m <= 15 ? 0 : m <= 25 ? 1 : 2); };
  const nbPlats = q => structure(q).filter(e => e.t === 1).length;
  /* Recettes possibles par type de repas. Trop peu de choix avec « la flemme » : on prend aussi des plats un peu plus longs, et on le dit (plus = niveau atteint).
     Jamais d'écart sur ce que la personne ne mange pas. */
  function choix(q) {
    const non = new Set(q.non || []), ok = D.rec.filter(r => permis(r, q) && faisable(r, q) && !non.has(r.id)), o = { niveau: q.n };
    for (const t of [0, 1, 3]) {
      const min = t === 1 ? Math.min(5, Math.max(2, nbPlats(q))) : 2; let n = q.n, L;
      do L = ok.filter(r => r.t === t && niveau(r, q) <= n); while (L.length < min && n++ < 2);
      o[t] = L; if (t === 1) o.niveau = Math.min(2, n);
    }
    const nx = interdits(q); o.plus = D.plus.filter(([id]) => !(I[id].x || '').split(' ').some(x => nx.has(x)) && (id !== 'oeuf' || q.e.includes('p')));
    return o;
  }

  /* ---------- Achats ---------- */
  /* Pour g grammes mangés : poids acheté et nombre d'emballages (n × fmt), le moins de trop possible. 5 % de moins que prévu, ça passe. */
  const VU = new Map();
  function achat(id, g) {
    const o = I[id], x = g * (o.w || 1), cle = NUM[id] * 1e6 + Math.round(x); let a = VU.get(cle); if (a) return a;
    if (o.pk) {
      const besoin = x * 0.95, S = [...o.pk].sort((a, b) => b - a); let m = { g: Infinity, n: Infinity };
      const cherche = (i, g, L) => { if (g >= besoin) { const n = L.reduce((s, y) => s + y[0], 0); if (g < m.g || (g === m.g && n < m.n)) m = { g, n, L }; return; } if (i === S.length) return; for (let k = Math.ceil((besoin - g) / S[i]); k >= 0; k--) cherche(i + 1, g + k * S[i], k ? [...L, [k, S[i]]] : L); };
      cherche(0, 0, []); a = { g: m.g, L: m.L };
    } else if (o.pc) { const n = Math.max(1, Math.ceil(x / o.pc - 0.06)); a = { g: n * o.pc, L: [[n, o.pc]] }; }
    else if (o.vr) a = { g: Math.max(o.vr, Math.ceil(x * 0.95 / o.vr) * o.vr) };
    else a = { g: x };
    VU.set(cle, a); return a;
  }
  const prixKg = (q, id, pays = 'fr') => D.prix[pays][id] * (MAG[q.mag] || 1) * (q.cal || 1) / 1000;

  /* ---------- Le menu ---------- */
  /* Les fois où l'on cuisine. l : [[jour, repas]…] servis. Un petit-déj ou une collation revient un jour sur deux. */
  function structure(q) {
    const J = q.j, A = q.m.includes(1), B = q.m.includes(2), ev = [];
    if (A && B && q.deux) { ev.push({ t: 1, l: [[0, 1]] }); for (let d = 0; d < J; d++) ev.push({ t: 1, l: d + 1 < J ? [[d, 2], [d + 1, 1]] : [[d, 2]] }); }
    else if (A && B) for (let d = 0; d < J; d++) ev.push({ t: 1, l: [[d, 1]] }, { t: 1, l: [[d, 2]] });
    else if (A || B) { const m = A ? 1 : 2, s = q.deux ? 2 : 1; for (let d = 0; d < J; d += s) ev.push({ t: 1, l: s === 2 && d + 1 < J ? [[d, m], [d + 1, m]] : [[d, m]] }); }
    for (const m of [0, 3]) if (q.m.includes(m)) for (const r of [0, 1]) { const l = []; for (let d = r; d < J; d += 2) l.push([d, m]); if (l.length) ev.push({ t: m, l }); }
    return ev;
  }
  const hasard = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const moy = L => L.reduce((a, b) => a + b, 0) / L.length;
  /* o : { graine, vise: 'mini' (le moins cher possible) ou 'libre' (sans regarder le prix), vus: recettes du dernier menu, stock: { id: g }, tours, garde: menu à corriger } */
  function prepare(q, C, o = {}) {
    const X = choix(q), sp = o.sp || 1, ev = structure(q), libre = q.m.includes(0) || q.m.includes(3), s = q.j / 7, nPlats = ev.filter(e => e.t === 1).length;
    if (ev.some(e => !X[e.t].length)) return null;
    // Portion visée : la moyenne de la semaine quand un petit-déj ou une collation rattrape l'écart du jour, sinon les calories du jour même
    const vise = e => { const f = (P, x) => moy(e.l.map(([d, m]) => P[m] * (libre ? C.base : C.jours[d])[x])); return [f(PK, 'k'), f(PP, 'p') * sp]; };
    const memo = new Map(), port = (r, K, P) => { const c = `${r.id} ${Math.round(K)} ${Math.round(P)}`; let v = memo.get(c); if (!v) { v = portion(r, K, P); v.pl = r.t === 1 ? complete(r, v.t, K, P, X.plus, 0.12) : complete(r, v.t, K, P, X.plus); memo.set(c, v); } return v; };
    // Un plat pour deux repas doit se garder ; une fournée (lot : banana bread, cookies) demande assez de matins ou de monde pour la finir
    const cand = ev.map(e => { const L = X[e.t], G = L.filter(e.t === 1 ? r => e.l.length < 2 || r.g > 0 : r => !r.lot || e.l.length * q.pers >= r.lot - 1); return G.length ? G : L; });
    const vus = new Set(o.vus || []), fav = new Set(q.fav || []), stock = o.stock || {}, poids = (v, f) => [...v.i, ...v.pl].reduce((a, [id, g]) => a + (f(id) ? g : 0), 0);
    // Tout ce qui ne dépend que du plat choisi pour une fois : besoins, taille de la portion, conseils de santé
    const fiche = ev.map((e, i) => { const [K, P] = vise(e); return new Map(cand[i].map(r => {
      const v = port(r, K, P), n = e.l.length, B = []; for (const [id, g] of v.i) B.push([NUM[id], g * n]); for (const [id, g] of v.pl) B.push([NUM[id], g * n]); if (q.pers > 1) for (const [id, g] of base(r)) B.push([NUM[id], g * n * (q.pers - 1)]);
      const cle = r.i.find(x => LONG[x[0]] && (x[2] === 'p' || LEGUM.has(x[0])))?.[0] || r.i.find(x => LONG[x[0]])?.[0];
      const nv = niveau(r, q); let fixe = n * Math.min(12, v.note) * 0.3 + v.pl.length * 0.25 * n;
      if (e.t === 1) { for (const [id] of r.i) if (I[id].j !== undefined && I[id].r === 'via' && e.l[0][0] > I[id].j) fixe += 0.9; if (e.l[0][1] === 1) fixe += 0.35 * nv; if (q.n === 2 && r.n === 2 && e.l[0][1] === 2) fixe -= 0.4; }
      if (fav.has(r.id)) fixe -= 1.2; if (vus.has(r.id)) fixe += 1.6;
      const ex = k => r.i.some(x => (I[x[0]].x || '').split(' ').includes(k));
      return [r.id, { B, fixe, cle: LONG[cle], fec: FEC[r.i.find(x => x[2] === 'c')?.[0]] || r.id, n, po: ex('po') ? n : 0, ai: air(r, q) ? n : 0, le: r.i.some(x => LEGUM.has(x[0])) ? n : 0, ro: poids(v, id => ROUGE.has(id)) * n, ja: poids(v, id => CHARC.has(id)) * n, oe: poids(v, id => id === 'oeuf') * n }];
    })); });
    const need = new Float64Array(ID.length), kg = ID.map(id => I[id].r === 'pla' ? 0 : prixKg(q, id)), dispo = ID.map(id => stock[id] || 0);
    const caisse = S => { need.fill(0); S.forEach((id, i) => { for (const [n, g] of fiche[i].get(id).B) need[n] += g; }); let t = 0; for (let n = 0; n < need.length; n++) if (need[n] && kg[n] && need[n] * 0.95 > dispo[n]) t += achat(ID[n], need[n]).g * kg[n]; return t; };
    const peuPo = !interdits(q).has('po') && X[1].some(r => contient(r).has('po')), peuLe = X[1].some(r => r.i.some(x => LEGUM.has(x[0]))), peuAir = X[1].some(r => air(r, q));
    const juge = S => {
      let n = 0, po = 0, le = 0, ai = 0, ro = 0, ja = 0, oe = 0, av = null; const vu = new Map(), par = new Map();
      S.forEach((id, i) => { const f = fiche[i].get(id); n += f.fixe; oe += f.oe; ro += f.ro; ja += f.ja; if (ev[i].t === 1) { po += f.po; le += f.le; ai += f.ai; if (f.cle) par.set(f.cle, (par.get(f.cle) || 0) + f.n); if (av) { if (av.cle && av.cle === f.cle) n += 1.1; if (av.fec === f.fec) n += 1.2; } av = f; } vu.set(id, (vu.get(id) || 0) + 1); });
      for (const [id, x] of vu) if (x > 1) n += (R.get(id).t === 1 ? 5 : 2.5) * (x - 1) ** 1.5;
      if (nPlats) { if (peuPo) n += 1.3 * Math.max(0, Math.round(2 * s) - po); if (peuLe) n += Math.max(0, Math.round(2 * s) - le); if (peuAir) n += Math.max(0, Math.round(4 * s) - ai); // qui a un air fryer aime s'en servir
        for (const x of par.values()) n += 0.6 * Math.max(0, x - 4 * s); } // pas du poisson ou du poulet tous les jours
      // Par semaine, tous repas compris : viande rouge 500 g cuite, charcuterie 150 g, une douzaine d'œufs et pas beaucoup plus
      const e = Math.max(0, oe / 660 - s); n += 3 * Math.max(0, ro / 650 - s) + 8 * Math.max(0, ja / 150 - s) + 6 * e + 12 * e * e;
      const c = caisse(S);
      return n + (o.vise === 'mini' ? c * 3 / q.pers : o.vise === 'libre' || !q.bud ? c * 0.03 / q.pers : 130 * Math.max(0, c / q.bud - 0.98) + 2 * c / q.bud);
    };
    return { X, ev, cand, fiche, juge, caisse, port, vise, libre, sp };
  }
  /* Budget serré : on refait le menu en acceptant 10 % de protéines en moins (jamais moins de calories), deux fois au plus. S'il dépasse encore, on garde le moins cher. */
  function genere(q, C, o = {}) {
    if (!o.sp && o.vise !== 'libre' && (q.bud || o.vise)) {
      const but = o.vise ? 0 : q.bud, g = o.graine ?? 1; let b = null;
      for (const [sp, graine] of [[1, g], [0.9, g], ...(o.vise ? [] : [[0.9, g + 1]])]) {
        const m = genere(q, C, { ...o, sp, graine }); if (!m) return null;
        const c = Math.round(courses(m, q, o.stock).total * 100) / 100; if (!b || c < b.c) b = { m, c }; if (Math.round(c) <= but) break;
      }
      return b.m;
    }
    const Z = prepare(q, C, o); if (!Z) return null;
    const { ev, cand, juge } = Z, h = hasard(o.graine ?? 1), un = L => L[Math.floor(h() * L.length)].id, tours = o.tours || 5000; let top = null;
    for (let essai = 0; essai < 2; essai++) {
      let S = ev.map((_, i) => un(cand[i])), n = juge(S), M = S, m = n;
      for (let t = 0; t < tours; t++) {
        const chaud = 5 * (0.02 ** (t / tours)), N = [...S], i = Math.floor(h() * N.length);
        if (h() < 0.2) { const j = Math.floor(h() * N.length); if (ev[i].t !== ev[j].t || !cand[i].some(r => r.id === N[j]) || !cand[j].some(r => r.id === N[i])) continue; [N[i], N[j]] = [N[j], N[i]]; } else N[i] = un(cand[i]);
        const x = juge(N); if (x <= n || h() < Math.exp((n - x) / chaud)) { S = N; n = x; if (n < m) { M = N; m = n; } }
      }
      if (!top || m < top.m) top = { M, m };
    }
    return pose(q, C, Z, top.M);
  }
  /* Du choix des plats au menu écrit : chaque repas avec ses grammes. Le petit-déj et la collation rattrapent l'écart du jour. */
  function pose(q, C, Z, S) {
    const { ev, port, vise, libre, X, sp } = Z, plats = Array.from({ length: q.j }, () => ({ k: 0, p: 0 })), out = [];
    ev.forEach((e, i) => { if (e.t !== 1) return; const r = R.get(S[i]), v = port(r, ...vise(e)), T = total([...v.i, ...v.pl]); for (const [d] of e.l) { plats[d].k += T.k; plats[d].p += T.p; } out.push({ r: r.id, t: 1, l: e.l.map(([d, m]) => [d, m, v.i, v.pl]) }); });
    const part = (P, L) => L.reduce((a, m) => a + P[m], 0), petits = q.m.filter(m => m === 0 || m === 3);
    ev.forEach((e, i) => { if (e.t === 1) return; const r = R.get(S[i]); out.push({ r: r.id, t: e.t, l: e.l.map(([d, m]) => {
      const cible = (P, x) => { const reste = C.jours[d][x] * part(P, q.m) - plats[d][x], juste = P[m] * C.jours[d][x]; return libre ? clamp(reste * P[m] / part(P, petits), juste * 0.6, juste * 1.5) : juste; };
      const K = cible(PK, 'k'), P = cible(PP, 'p') * sp, v = port(r, K, P); return [d, m, v.i, v.pl]; }) }); });
    return { v: 1, j: q.j, pers: q.pers, niveau: X.niveau, ev: out };
  }
  /* Autres plats possibles à la place d'un repas du menu, du plus adapté au moins adapté : [{ r, ecart en €, i, t }]. */
  function autres(menu, q, C, x, o = {}) {
    const Z = prepare(q, C, o); if (!Z) return [];
    const S = menu.ev.map(e => e.r); if (S.length !== Z.ev.length || S.some((id, i) => !Z.fiche[i].has(id) && i !== x)) return autresSimples(menu, q, C, x, Z);
    const c0 = Z.fiche[x].has(S[x]) ? Z.caisse(S) : null;
    return Z.cand[x].filter(r => r.id !== S[x]).map(r => { const N = S.map((id, i) => i === x ? r.id : id); return { r: r.id, n: Z.juge(N), ecart: c0 == null ? null : Z.caisse(N) - c0 }; }).sort((a, b) => a.n - b.n);
  }
  const autresSimples = (menu, q, C, x, Z) => Z.cand[x] ? Z.cand[x].filter(r => r.id !== menu.ev[x].r).map(r => ({ r: r.id, n: Z.fiche[x].get(r.id).fixe, ecart: null })).sort((a, b) => a.n - b.n) : [];
  function change(menu, q, C, x, id) { const Z = prepare(q, C); const S = menu.ev.map((e, i) => i === x ? id : e.r); if (!Z || S.some((s, i) => !Z.fiche[i]?.has(s))) return null; return pose(q, C, Z, S); }

  /* ---------- La liste de courses ---------- */
  /* L'ordre des ev de pose() : les plats, puis petits-déj et collations, comme structure(). */
  function besoins(menu) {
    const N = {}; const mets = ([id, g]) => { N[id] = (N[id] || 0) + g; };
    for (const e of menu.ev) { const r = R.get(e.r), B = r && menu.pers > 1 ? base(r) : []; for (const [, , i, pl] of e.l) { i.forEach(mets); pl.forEach(mets); for (const [id, g] of B) mets([id, g * (menu.pers - 1)]); } }
    return N;
  }
  const RAYONS = ['leg', 'via', 'fra', 'epi', 'pain', 'sur'];
  /* { L: [{ id, r, g mangés, a: achat, prix, reste, gele: à congeler en rentrant }], placard: [[id, g]], stock: [[id, g]], total, garde: € de réserves qui restent } */
  function courses(menu, q, stock = {}) {
    const N = besoins(menu), L = [], placard = [], chez = []; let total = 0, garde = 0;
    const tard = {}; for (const e of menu.ev) { const r = R.get(e.r); if (!r) continue; const d = e.l[0][0]; for (const [id] of r.i) if (I[id].r === 'via' && I[id].j !== undefined && (e.t === 1 ? d : Math.max(...e.l.map(x => x[0]))) > I[id].j) tard[id] = 1; }
    for (const [id, g] of Object.entries(N)) {
      const o = I[id]; if (!o) continue;
      if (o.r === 'pla') { placard.push([id, g]); continue; }
      if ((stock[id] || 0) >= g * (o.w || 1) * 0.95) { chez.push([id, stock[id]]); continue; }
      const a = achat(id, g), prix = q.mag ? a.g * prixKg(q, id) : null, reste = Math.max(0, a.g - g * (o.w || 1));
      if (prix != null) { total += prix; if (o.k) garde += prix * reste / a.g; }
      L.push({ id, r: o.r, g, a, prix, reste, ...(tard[id] ? { gele: 1 } : {}) });
    }
    L.sort((a, b) => RAYONS.indexOf(a.r) - RAYONS.indexOf(b.r));
    return { L, placard, chez, total, garde };
  }
  /* Ce qui restera dans les placards après ce menu : seulement ce qui se garde. */
  function restes(menu, q, stock = {}) { const o = {}, C = courses(menu, q, stock), N = besoins(menu); for (const x of C.L) if (I[x.id].k && x.reste >= 40) o[x.id] = Math.round(x.reste); for (const [id, g] of C.chez) { const r = Math.round(g - N[id] * (I[id].w || 1)); if (r >= 40) o[id] = r; } for (const id in stock) if (!(id in N) && I[id]?.k) o[id] = stock[id]; return o; }
  /* Ce que ça coûte en général pour cette personne : [le moins cher, sans se priver], en euros. */
  function fourchette(q, C, stock) { const t = v => { const m = genere(q, C, { vise: v, graine: 7, tours: 1300, stock }); return m && courses(m, q, stock).total; }, a = t('mini'), b = t('libre'); return a == null ? null : [Math.ceil(Math.min(a, b)), Math.ceil(Math.max(a, b))]; }

  /* ---------- Noter dans la journée ---------- */
  /* Un plat -> un aliment pour 100 g, comme dans la table : { g: poids cuit, k, p, c, f, mi }. Une vitamine n'est donnée que si elle est connue pour presque tout le plat. */
  const CLES = ['fi', 'su', 'sa', 'ca', 'fe', 'mg', 'po', 'zn', 'va', 'vc', 'vd', 've', 'b9', 'b12'];
  function aliment(L) {
    const t = total(L), f = 100 / t.g, brut = L.reduce((a, x) => a + x[1], 0), mi = {};
    CLES.forEach((c, n) => { let v = 0, su = 0; for (const [id, g] of L) { const x = I[id].m.split('|')[n]; if (x !== '' && x !== undefined) { v += x * g / 100; su += g; } } if (su >= brut * 0.95) mi[c] = +(v * f).toFixed(2); });
    return { g: Math.round(t.g), k: +(t.k * 100 / Math.round(t.g)).toFixed(1), p: +(t.p * 100 / Math.round(t.g)).toFixed(1), c: +(t.c * 100 / Math.round(t.g)).toFixed(1), f: +(t.f * 100 / Math.round(t.g)).toFixed(1), mi };
  }
  /* Un aliment mangé à côté, tel quel, avec son nom de la table. */
  const cote = ([id, g]) => { const o = I[id], x = o.m.split('|'), mi = {}; CLES.forEach((c, n) => { if (x[n]) mi[c] = +x[n]; }); return { n: o.n, g, k: o.v[0], p: o.v[1], c: o.v[2], f: o.v[3], mi, ...(o.ml ? { u: 'ml' } : {}) }; };
  /* Les totaux d'un jour du menu. */
  function jour(menu, d) { return total(menu.ev.flatMap(e => e.l.filter(x => x[0] === d).flatMap(x => [...x[2], ...x[3]]))); }
  const cout = (L, q) => L.reduce((a, [id, g]) => a + (I[id].r === 'pla' ? 0 : g * (I[id].w || 1) * prixKg(q, id)), 0); // ce que valent les ingrédients utilisés, sans les restes

  return { D, I, R, PK, PP, SANS, MAG, RAYONS, pas, rond, plafond, fois, total, base, portion, complete, contient, permis, faisable, air, niveau, choix, achat, structure, genere, autres, change, besoins, courses, restes, fourchette, aliment, cote, jour, cout };
})();
