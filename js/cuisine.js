/* ---------- Menu, liste de courses et recettes ----------
   La personne donne son budget, son magasin et le temps qu'elle veut passer en cuisine. L'appli compose des repas à ses calories,
   la liste de ce qu'il faut acheter, et chaque recette avec ses quantités à elle.
   Tout se calcule sur le téléphone (menu.js). Les recettes (recettes.js, recettes-xx.js) et leurs dessins (plats.js) se chargent à l'ouverture de la page.
   Les réponses (budget, régime, allergies) restent sur le téléphone : ni compte, ni serveur.
   Les prix sont des moyennes : toujours affichés avec « ≈ », et la personne peut les corriger avec son ticket.
   Ils ne valent que pour la France : dans les autres langues, ni prix, ni budget, ni magasin (cuPrix), et la liste dit ce qu'il faut, pas des emballages français. */
const CUISINE_K = 'palier.cuisine';
/* Langues où les recettes sont écrites : bouton de Repas (nom, détail), chargement, panne, ligne de Repas (nom, bouton +), puis deux lignes de « Vie privée et infos » (js/compte.js). Ailleurs, rien ne s'affiche.
   Les autres textes de ces écrans sont en français dans le code (cx) et traduits dans recettes-xx.js (ui). */
const CUISINE_L = { fr: ['Menu et courses', 'Des repas à ton budget, et la liste', 'Chargement des recettes…', 'Les recettes n’ont pas pu se charger. Vérifie ta connexion.', 'Au menu', 'Ajouter {n} à ma journée',
  '<b>Menu et courses</b> : ton budget, ton magasin et ce que tu ne manges pas restent sur ton téléphone. Le menu est calculé dessus, rien n’est envoyé.',
  'Prix du menu : moyennes tirées de l’<b>Insee</b> et d’<b>Open Prices</b> (licence ODbL), où des bénévoles relèvent les prix en magasin.'],
  en: ['Menu and groceries', 'Meals for your calories, and the list', 'Loading the recipes…', 'The recipes couldn’t load. Check your connection.', 'On the menu', 'Add {n} to my day', '<b>Menu and groceries</b>: your kitchen and what you don’t eat stay on your phone. The menu is worked out there, nothing is sent.'],
  es: ['Menú y compra', 'Comidas a tus calorías, y la lista', 'Cargando las recetas…', 'No se han podido cargar las recetas. Revisa tu conexión.', 'En el menú', 'Añadir {n} a mi día', '<b>Menú y compra</b>: tu cocina y lo que no comes se quedan en tu teléfono. El menú se calcula ahí, no se envía nada.'],
  'es-MX': ['Menú y compras', 'Comidas a tus calorías, y la lista', 'Cargando las recetas…', 'No se pudieron cargar las recetas. Revisa tu conexión.', 'En el menú', 'Agregar {n} a mi día', '<b>Menú y compras</b>: tu cocina y lo que no comes se quedan en tu celular. El menú se calcula ahí, no se envía nada.'],
  pt: ['Cardápio e compras', 'Refeições nas suas calorias, e a lista', 'Carregando as receitas…', 'Não foi possível carregar as receitas. Confira sua conexão.', 'No cardápio', 'Adicionar {n} ao meu dia', '<b>Cardápio e compras</b>: sua cozinha e o que você não come ficam no seu celular. O cardápio é calculado nele, nada é enviado.'],
  de: ['Menü und Einkauf', 'Mahlzeiten passend zu deinen Kalorien, und die Liste', 'Rezepte werden geladen…', 'Die Rezepte konnten nicht geladen werden. Prüfe deine Verbindung.', 'Auf dem Menü', '{n} zu meinem Tag hinzufügen', '<b>Menü und Einkauf</b>: Deine Küche und was du nicht isst, bleiben auf deinem Handy. Das Menü wird dort berechnet, nichts wird gesendet.'],
  it: ['Menu e spesa', 'Pasti per le tue calorie, e la lista', 'Carico le ricette…', 'Non è stato possibile caricare le ricette. Controlla la connessione.', 'Nel menu', 'Aggiungi {n} alla mia giornata', '<b>Menu e spesa</b>: la tua cucina e quello che non mangi restano sul tuo telefono. Il menu è calcolato lì, non viene inviato niente.'],
  nl: ['Menu en boodschappen', 'Maaltijden op jouw calorieën, en de lijst', 'Recepten laden…', 'De recepten konden niet laden. Controleer je verbinding.', 'Op het menu', '{n} toevoegen aan mijn dag', '<b>Menu en boodschappen</b>: je keuken en wat je niet eet blijven op je telefoon. Het menu wordt daar berekend, er wordt niets verstuurd.'],
  pl: ['Menu i zakupy', 'Posiłki do twoich kalorii i lista', 'Wczytuję przepisy…', 'Nie udało się wczytać przepisów. Sprawdź połączenie.', 'W menu', 'Dodaj do mojego dnia: {n}', '<b>Menu i zakupy</b>: twoja kuchnia i to, czego nie jesz, zostają w telefonie. Menu jest obliczane na miejscu, nic nie jest wysyłane.'],
  tr: ['Menü ve alışveriş', 'Kalorilerine göre öğünler ve liste', 'Tarifler yükleniyor…', 'Tarifler yüklenemedi. Bağlantını kontrol et.', 'Menüde', 'Günüme ekle: {n}', '<b>Menü ve alışveriş</b>: mutfağın ve yemediklerin telefonunda kalır. Menü orada hesaplanır, hiçbir şey gönderilmez.'],
  'fr-CA': ['Menu et épicerie', 'Des repas à tes calories, et la liste', 'Chargement des recettes…', 'Les recettes n’ont pas pu se charger. Vérifie ta connexion.', 'Au menu', 'Ajouter {n} à ma journée', '<b>Menu et épicerie</b> : ta cuisine et ce que tu ne manges pas restent sur ton téléphone. Le menu est calculé dessus, rien n’est envoyé.'],
};
const MENU_PREMIUM = false; // vrai : après un premier menu offert, les suivants sont réservés à Premium. Les recettes restent ouvertes à tous.
let CU = null, CT = null, cuisineP = null, cuPort = new Map();
const cuisineOk = () => !!CUISINE_L[lang] && !!state;
const cuPrix = () => lang === 'fr';

/* ---------- Ce qui est gardé ----------
   { q : réponses, menu, d0 : premier jour, pris : { ingrédient: grammes achetés }, chez : déjà à la maison, stock : restes des menus d'avant,
     cal : réglage des prix, fav, non : recettes préférées ou refusées, vus : celles du dernier menu, vue : lignes « Au menu » de Repas,
     air : dernier choix « Au four » ou « À l'air fryer » sur une recette ; sans choix, l'air fryer s'il y en a un } */
function cu() {
  if (CU) return CU;
  let o = null; try { o = JSON.parse(localStorage.getItem(CUISINE_K)); } catch { /* illisible : on repart de zéro */ }
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, L = v => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
  o = obj(o); return CU = { ...o, pris: obj(o.pris), chez: obj(o.chez), stock: obj(o.stock), vue: obj(o.vue), fav: L(o.fav), non: L(o.non), vus: L(o.vus), cal: o.cal > 0.3 && o.cal < 3 ? o.cal : 0, air: typeof o.air === 'boolean' ? o.air : undefined };
}
function cuSave() {
  try { localStorage.setItem(CUISINE_K, JSON.stringify(cu())); } catch { toast(tx('Impossible d’enregistrer sur ce téléphone. Quitte la navigation privée et réessaie.'), 6000); return false; }
  if (typeof secours === 'function') secours();
  return true;
}
const cuVide = () => { localStorage.removeItem(CUISINE_K); CU = null; minuts = []; }; // « Tout effacer »
/* Réponses de départ, et celles qu'on relit : une valeur inconnue reprend celle de départ. */
const CU_Q = { j: 7, m: [0, 1, 2, 3], pers: 1, n: 1, deux: true, e: ['p', 'f', 'm'], sans: [], mag: 'grande', bud: null };
function cuRep(o) {
  o = o && typeof o === 'object' ? o : {}; const parmi = (v, L, d) => L.includes(v) ? v : d, sous = (v, L) => Array.isArray(v) ? L.filter(x => v.includes(x)) : null, m = sous(o.m, [0, 1, 2, 3]);
  return { j: parmi(o.j, [3, 5, 7], CU_Q.j), m: m?.length ? m : CU_Q.m, pers: parmi(o.pers, [1, 2, 3, 4, 5, 6], 1), n: parmi(o.n, [0, 1, 2], 1), deux: o.deux !== false,
    e: sous(o.e, ['p', 'f', 'a', 'm', 'x']) || CU_Q.e, sans: sous(o.sans, Object.keys(Menu.SANS)) || [], mag: parmi(o.mag, Object.keys(Menu.MAG), 'grande'), bud: cuPrix() && o.bud >= 5 && o.bud <= 3000 ? o.bud : null };
}
const cuQ = () => { const c = cu(), dans = new Set(c.menu?.ev.map(e => e.r)); return { ...cuRep(c.q), cal: c.cal || 1, fav: c.fav, non: c.non.filter(id => !dans.has(id)) }; };
/* L'objectif de chaque jour du menu : les jours de séance et de repos ne se ressemblent pas. */
function cuCible(q, d0) {
  const J = Array.from({ length: q.j }, (_, i) => { const p = Calc.dayPlan(state, Calc.addDays(d0, i)); return { k: p.kcal, p: p.p }; }), moy = x => J.reduce((a, j) => a + j[x], 0) / J.length;
  return { base: { k: moy('k'), p: moy('p') }, jours: J };
}
const cuStock = () => ({ ...(cuPrix() ? cu().stock : {}), ...Object.fromEntries(Object.keys(cu().chez).map(id => [id, 1e7])) });

/* ---------- Chargement ---------- */
const cuScript = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error(src)); }; document.head.append(s); });
function loadCuisine() {
  return cuisineP ||= Promise.all([self.CUISINE ? null : cuScript('recettes.js'), self.Plats ? null : cuScript('plats.js'), self.CUISINE_T?.[lang] ? null : cuScript(`recettes-${lang}.js`)]).then(() => self.Menu ? null : cuScript('menu.js')).then(() => {
    CT = self.CUISINE_T[lang]; Plats.pose();
    // Une recette retirée par une mise à jour : le menu qui la contient ne peut plus s'afficher
    const c = cu(), M = c.menu; if (M && !(M.v === 1 && /^\d{4}-\d\d-\d\d$/.test(c.d0) && Array.isArray(M.ev) && M.ev.every(e => Menu.R.has(e.r) && e.l.every(s => [...s[2], ...s[3]].every(x => Menu.I[x[0]]))))) { c.menu = null; c.vue = {}; }
    c.non = c.non.filter(id => Menu.R.has(id)); c.fav = c.fav.filter(id => Menu.R.has(id));
    if (c.menu && (c.vl || 'fr') !== lang) { cuVue(c); cuSave(); } // la langue a changé : les plats prévus changent de nom dans Repas
  }).catch(e => { cuisineP = null; throw e; });
}
/* En français, « : » et « ? » ne partent pas seuls à la ligne, et « mets-le » n'est pas coupé. */
const typo = s => isFr() ? s.replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/([\d}]) (g|ml|kcal|min|h|€)(?![\wÀ-ÿ])/g, '$1\u00a0$2').replace(/([a-z])-(les?|la|en|y|toi)(?![\wÀ-ÿ-])/g, '$1\u2011$2') : s;
const cx = (s, v) => { const t = CT?.ui?.[s]; return fill(typo(typeof t === 'string' ? t : s), v); };
/* Pluriels, comme txn (js/i18n.js). */
function cxn(n, one, other, v) {
  v = { n: nf(n), ...v };
  if (isFr() || lang === 'en') return cx((isFr() ? Math.abs(n) < 2 : Math.abs(n) === 1) ? one : other, v);
  const c = new Intl.PluralRules(LOCS[lang]).select(Math.abs(n)), t = CT?.ui?.[other];
  return t && typeof t === 'object' ? fill(t[c] ?? t.other, v) : cx(c === 'one' ? one : other, v);
}

/* ---------- Quantités et prix à lire ---------- */
const NB = '\u00a0', FRAC = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
const demi = n => { const e = Math.floor(n + 1e-6), r = FRAC[+(n - e).toFixed(2)]; return r ? (e ? `${nf(e)}${NB}${r}` : r) : nf(n, n % 1 > 0.05 && n % 1 < 0.95 ? 1 : 0); };
const poids = (g, ml) => g < 1000 ? `${nf(g)}${NB}${ml ? 'ml' : 'g'}` : `${nf(g / 1000, g % 1000 ? (g % 100 ? 2 : 1) : 0)}${NB}${ml ? 'L' : 'kg'}`;
const cuil = k => cx(k).replace(/ /g, NB); // « 1 c. à soupe » ne se coupe pas en fin de ligne
/* Le mot après un nombre : [un, plusieurs], et en polonais [un, 2 à 4, 5 et plus, une partie]. */
const cuMot = (n, a, b, c, d) => c ? ({ one: a, few: b, many: c })[new Intl.PluralRules('pl').select(n)] ?? d : (isFr() ? n < 2 : n <= 1) ? a : b;
/* « 150 g », « 3 œufs », « 1 ½ c. à soupe », « 2 pincées » : ce qu'on sait mesurer dans une cuisine. */
function qte(id, g, etape) {
  const o = Menu.I[id], t = etape && CT.etape?.[id] || CT.ing[id].slice(1); // etape : la forme du mot dans une phrase, là où elle change
  if (o.u) { const n = g / o.u[0]; return isFr() && (n === 0.25 || n === 0.75) ? CT.de(demi(n), t[0]).replace(/ /g, NB) : `${demi(n)}${NB}${cuMot(n, ...t)}`; } // « ¼ d'avocat », « ½ avocat »
  if (o.sp && g < o.sp[0] * 4) {
    const [S, s] = o.sp; let T = Math.floor(g / S + 0.03), r = Math.round((g - T * S) / (s / 2)); if (r < 0) r = 0; if (r * s / 2 >= S - s / 4) { T++; r = 0; }
    if (T && r === 1) r = 0; if (T && r === 5) { T++; r = 0; } // à côté d'une cuillère à soupe, une demi-cuillère à café ne change rien
    if (T && r === 3) return `${demi(T + 0.5)}${NB}${cuil('c. à soupe')}`;
    return [T && `${T}${NB}${cuil('c. à soupe')}`, (r || !T) && `${demi(Math.max(1, r) / 2)}${NB}${cuil('c. à café')}`].filter(Boolean).join(' + ');
  }
  return poids(g, o.ml);
}
/* Pour se repérer : « ≈ 2 carottes » à côté de 200 g, « 12 g » à côté d'une cuillère. */
function qteAide(id, g) {
  const o = Menu.I[id], t = CT.ing[id];
  if (o.env && t[1]) { const n = Math.max(0.5, Math.round(g / o.env * 2) / 2); return `≈${NB}${demi(n)}${NB}${cuMot(n, ...t.slice(1))}`; }
  return o.sp && g < o.sp[0] * 4 && g >= 4 ? poids(g) : '';
}
const minus = s => lang === 'de' ? s : s[0].toLocaleLowerCase(LOC()) + s.slice(1); // en allemand, un nom garde sa majuscule
const cuCote = P => P.map(([id, g]) => Menu.I[id].u ? CT.avec?.[id] ? CT.de(qte(id, g), CT.avec[id]) : qte(id, g) : CT.de(qte(id, g), minus(CT.ing[id][0]))).join(', '); // « 1 banane, 60 g de pain complet »
const eur = (v, d = 0) => `${nf(d ? Math.round(v * 10) / 10 : Math.round(v), d)}${NB}€`;
const cuMin = n => n < 60 ? `${n}${NB}${cx('min')}` : `${Math.floor(n / 60)}${NB}${cx('h')}${n % 60 ? `${NB}${n % 60}` : ''}`;
const cuDeg = c => imperial ? `${nf(Math.round((c * 9 / 5 + 32) / 5) * 5)}${NB}°F` : `${nf(c)}${NB}°C`;
/* Ce qu'on met dans le panier : « 1 barquette de 500 g », « 1 boîte de 6 œufs », « 3 avocats », « 600 g ». */
const EGOUTTE = new Set(['lentilles', 'pchiche', 'hr', 'hb', 'mais', 'thon', 'maquereau', 'olive', 'ananas']); // le poids utile d'une boîte, écrit « égoutté » sur l'étiquette
function achatTxt(x) {
  const o = Menu.I[x.id], t = CT.achat[x.id] || CT.ing[x.id];
  if (!cuPrix() && !(o.pc && t[1])) { // ce qu'il faut : les emballages d'ici ne sont pas ceux d'ailleurs
    const g = x.g * (o.w || 1), f = CT.ing[x.id].slice(1), n = o.u ? Math.ceil(x.g / o.u[0] - 0.05) : o.env && o.r !== 'pain' ? Math.max(1, Math.round(g / o.env)) : 0;
    if (o.u) return `${nf(n)}${NB}${cuMot(n, ...f)}`;
    return poids(Math.max(5, Math.round(g / 5) * 5), o.ml) + (EGOUTTE.has(x.id) ? ` ${cx('égoutté')}` : '') + (n ? ` (≈${NB}${nf(n)}${NB}${cuMot(n, ...f)})` : '');
  }
  if (o.pk) return x.a.L.map(([n, f]) => cx('{n} {e} de {q}', { n: nf(n), e: cuMot(n, ...CT.em[o.em]), q: o.u ? `${nf(f / o.u[0])}${NB}${t[2]}` : poids(f, o.ml) + (EGOUTTE.has(x.id) ? ` ${cx('égoutté')}` : '') })).join(' + ');
  if (o.pc) return `${nf(x.a.L[0][0])}${NB}${cuMot(x.a.L[0][0], ...t.slice(1))}`;
  const n = o.env && Math.max(1, Math.round(x.a.g / o.env)); return poids(x.a.g) + (n ? ` (≈${NB}${nf(n)}${NB}${cuMot(n, ...CT.ing[x.id].slice(1))})` : ''); // au magasin, on n'achète pas une demi-tomate
}
const achatNom = id => (CT.achat[id] || CT.ing[id])[0];
/* La portion de la personne, hors menu : sa part de calories et de protéines pour ce type de repas. */
function cuPortion(r) {
  const pl = state.plan, m = r.t === 1 ? 2 : r.t, K = pl.kcal * (r.t === 1 ? (Menu.PK[1] + Menu.PK[2]) / 2 : Menu.PK[m]), P = pl.p * Menu.PP[m], cle = `${r.id} ${Math.round(K)} ${Math.round(P)}`;
  let v = cuPort.get(cle); if (!v) { v = Menu.portion(r, K, P).i; cuPort.set(cle, v); } return v;
}
/* Au four ou à l'air fryer : les deux façons sont écrites (4e partie d'une recette dans recettes-xx.js : { n° d'étape: texte, c: conseil }, une étape vide disparaît). */
const cuAir = r => r.e.includes('a') || r.e.includes('F') && (cu().air ?? cuRep(cu().q).e.includes('a'));
const cuTemps = r => cuAir(r) && r.a || [r.p, r.c];
function cuEtapes(r, air) { const [, E, conseil, A] = CT.rec[r.id]; return air && A ? [E.map((s, i) => A[i + 1] ?? s).filter(Boolean), A.c ?? conseil] : [E, conseil]; }
const cuDuree = r => { const [p, c] = cuTemps(r); return cuMin(p + c); };
const cuVeilleDe = r => r?.r >= 240; // à préparer la veille (repos au frigo ou au congélateur)
const cuTit = id => CT.rec[id][0];
const cuPlat = (r, grand) => Plats.svg(r, grand ? 'gd' : '');
const cuRex = (cls = 'hi') => dinoSvg({ ...myDino(), h: 'toque' }, { cls, xmas: false });

/* ---------- La page ---------- */
function cuisineView() {
  const [titre, , charge, panneT] = CUISINE_L[lang], z = food.z;
  const tete = recule => { $('#fb').onclick = recule || (() => { if (z && !z.sort) { food.z = z.av; render(); if (z.y0) scrollTo(0, z.y0); } else { food = null; render(); } }); }; // sort : ouverte depuis Repas, on y revient
  if (!CT) {
    const head = subHead(titre, 'fb'); view.innerHTML = `${head}<p class="mut" role="status" style="padding:20px 0;text-align:center">${charge}</p>`; tete();
    const ici = $('#fb');
    loadCuisine().then(() => { if (ici.isConnected) render(false); }, () => {
      if (!ici.isConnected) return;
      view.innerHTML = `${head}<p role="status" style="padding:20px 0 12px;text-align:center">${panneT}</p><button class="btn ghost" id="fre">${tx('Réessayer')}</button>`; tete();
      $('#fre').onclick = () => render(false);
    });
    return;
  }
  if (z) return tete(({ quiz: cuQuiz, rec: cuRec, autres: cuAutres })[z.p](z)); // une page peut rendre sa propre façon de reculer
  const o = food.o ??= 0, onglet = (n, t) => `<button data-o="${n}" aria-pressed="${o === n}">${t}</button>`;
  view.innerHTML = `${subHead(titre, 'fb')}<div class="seg" style="margin-top:0">${onglet(0, cx('Menu'))}${onglet(1, cx('Courses'))}${onglet(2, cx('Recettes'))}</div><div id="cu"></div>`;
  view.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { food.o = +b.dataset.o; render(); });
  tete(); [cuMenu, cuCourses, cuCarnet][o]($('#cu'));
}
/* Ouvre une page par-dessus ; la flèche revient là où on était. */
const cuVa = z => { food.z = { ...z, av: food.z, y0: scrollY }; render(); };
const cuQuizGo = () => {
  if (MENU_PREMIUM && ABO && !premium && cu().essai) return aboOpen();
  cuVa({ p: 'quiz', s: 0, q: cuRep(cu().q), d0: new Date().getHours() < 11 ? today() : Calc.addDays(today(), 1) });
};

/* ---------- Le menu ---------- */
const CU_JOUR = [0, 1, 3, 2]; // ordre des repas dans la journée : petit-déj, déjeuner, collation, dîner
const cuSlot = m => m === 3 ? cx('Collation') : tx(SLOTS[m]);
const cuPour = (r, n) => r.lot ? cxn(n, 'pour {n} jour', 'pour {n} jours') : cxn(n, 'pour {n} repas', 'pour {n} repas'); // une fournée se mange une part par jour
function cuRien(el, t) {
  el.innerHTML = `<section class="empty">${cuRex('')}<h1>${cx('Un menu fait pour toi')}</h1><p class="mut" style="margin:8px 0 20px">${t}</p><button class="btn" id="cgo">${cx('Faire mon menu')}</button><p class="small mut" style="margin-top:12px">${cx('Tes réponses restent sur ton téléphone.')}</p></section>`;
  $('#cgo').onclick = cuQuizGo;
}
function cuMenu(el) {
  const c = cu(), M = c.menu; if (!M) return cuRien(el, cuPrix() ? cx('Ton budget, ton magasin, ton niveau de flemme : Rex compose tes repas à tes calories, et la liste de courses qui va avec.') : cx('Ton matériel, ton niveau de flemme : Rex compose tes repas à tes calories, et la liste de courses qui va avec.'));
  const q = cuQ(), K = Menu.courses(M, q, cuStock()), t = today(), passe = Calc.diffDays(c.d0, t), fini = passe >= M.j, d = food.d ??= Math.min(M.j - 1, Math.max(0, passe)), date = Calc.addDays(c.d0, d);
  const J = Array.from({ length: M.j }, (_, i) => Menu.jour(M, i)), moy = x => J.reduce((a, j) => a + j[x], 0) / J.length, pl = Calc.dayPlan(state, date), tous = [0, 1, 2, 3].every(m => q.m.includes(m));
  const repasJ = CU_JOUR.flatMap(m => M.ev.flatMap((e, x) => e.l.flatMap((s, y) => s[0] === d && s[1] === m ? [[m, e, x, s, y]] : [])));
  const ligne = ([m, e, x, s, y]) => {
    const r = Menu.R.get(e.r), T = Menu.total([...s[2], ...s[3]]), note = cuFait(date, m, e.r), pret = (e.t === 1 || r.lot) && y > 0;
    const quand = pret ? cx(r.lot ? 'déjà prêt' : 'déjà cuisiné') : (cuVeilleDe(r) ? cx('à préparer la veille') : cuDuree(r)) + ((e.t === 1 || r.lot) && e.l.length > 1 ? `${NB}· ${cuPour(r, e.l.length)}` : '');
    return `<div class="mrow cu-l"><button class="frow" data-r="${x},${y}">${cuPlat(r)}<span><small>${cuSlot(m)}</small><b>${esc(cuTit(e.r))}</b><small>${nf(T.k)}${NB}kcal${NB}· ${tx('P')}${NB}${nf(T.p)}${NB}g${NB}· ${quand}</small></span></button>${date > t ? '' : note ? `<span class="cu-ok" role="img" aria-label="${cx('Noté')}">✓</span>` : `<button class="plus" data-n="${x},${y}" aria-label="${cx('Ajouter {n} à ma journée', { n: esc(cuTit(e.r)) })}">+</button>`}</div>`;
  };
  const demain = M.ev.filter(e => cuVeilleDe(Menu.R.get(e.r)) && e.l.some(s => s[0] === d + 1)).map(e => cuTit(e.r));
  const cible = cuCible(q, c.d0), avant = c.ck, change = avant && Math.abs(cible.base.k - avant[0]) > avant[0] * 0.03, trop = q.bud && K.total > q.bud * 1.03;
  el.innerHTML = `${fini ? `<section class="card" style="margin-bottom:12px"><p><b>${cx('Ton menu est fini')}</b></p><p class="mut" style="margin:4px 0 12px">${cuPrix() ? cx('On en refait un ? Ce qui se garde dans tes placards ne sera pas racheté.') : cx('On en refait un ?')}</p><button class="btn" id="cn2">${cx('Refaire un menu')}</button></section>` : ''}
    <section class="card sum"><p class="lab">${cxn(M.j, '{n} jour, à partir du {d}', '{n} jours, à partir du {d}', { d: dt(c.d0, { weekday: 'long', day: 'numeric', month: 'long' }) })}</p>${cuPrix() ? `<p class="val big2"><b>≈ ${eur(K.total)}</b>${q.bud ? ` <span>/ ${eur(q.bud)}</span>` : ''}</p>` : ''}${q.bud ? `<div class="meter${trop ? ' over' : ''}"><i style="width:${Math.min(100, K.total / q.bud * 100)}%"></i></div>` : ''}
      <p class="small mut" style="margin-top:8px">${cx('En moyenne par jour : {k} kcal et {p} g de protéines.', { k: nf(moy('k')), p: nf(moy('p')) })}</p></section>
    ${trop ? `<p class="cu-info">${cx('Je n’arrive pas à tenir dans {b} sans te faire manger moins, et ça, non. Pour baisser le prix : cuisine un peu plus, prends moins de jours, ou change de magasin.', { b: eur(q.bud) })}</p>` : ''}
    ${M.niveau > q.n ? `<p class="cu-info">${cx('Avec ce que tu ne manges pas, il y avait trop peu de plats rapides : certains sont un peu plus longs.')}</p>` : ''}
    ${change && !fini ? `<p class="cu-info">${cx('Ton objectif de calories a changé.')} <button class="link" id="caj">${cx('Ajuster les quantités')}</button></p>` : ''}
    <div class="seg days cu-j" role="group" aria-label="${cx('Jour du menu')}">${J.map((_, i) => { const x = Calc.addDays(c.d0, i); return `<button data-d="${i}" aria-pressed="${i === d}" aria-label="${dt(x, { weekday: 'long', day: 'numeric', month: 'long' })}"${x === t ? ' class="auj"' : ''}><small>${dt(x, { weekday: 'short' }).replace('.', '')}</small>${nf(+x.slice(8))}</button>`; }).join('')}</div>
    <section class="card list">${repasJ.map(ligne).join('')}</section>
    <p class="small mut" style="margin:10px 4px 0">${tous ? cx('Ce jour : {k} kcal et {p} g de protéines, pour un objectif de {a} kcal et {b} g.', { k: nf(J[d].k), p: nf(J[d].p), a: nf(pl.kcal), b: nf(pl.p) }) : cx('Ce jour : {k} kcal ici, et environ {r} kcal pour les repas que tu gères toi-même.', { k: nf(J[d].k), r: nf(Math.max(0, Math.round((pl.kcal - J[d].k) / 10) * 10)) })}${q.pers > 1 ? ` ${cxn(q.pers - 1, 'L’autre personne a une portion ordinaire.', 'Les {n} autres ont une portion ordinaire.')}` : ''}</p>
    ${demain.length ? `<p class="cu-info">${cx('À préparer ce soir-là, pour le lendemain : {l}.', { l: esc(demain.join(', ')) })}</p>` : ''}
    <button class="btn" id="cl" style="margin-top:16px">${cx('Voir la liste de courses')}</button>${fini ? '' : `<button class="btn ghost" id="cn">${cx('Refaire un menu')}</button>`}`;
  el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { food.d = +b.dataset.d; render(false); });
  el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.r.split(',').map(Number); cuVa({ p: 'rec', r: M.ev[x].r, x, y }); });
  el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.n.split(',').map(Number); if (cuNote(date, x, y)) render(false); });
  $('#cl').onclick = () => { food.o = 1; render(); };
  if ($('#caj')) $('#caj').onclick = () => { const n = Menu.change(M, q, cible, 0, M.ev[0].r); if (!n) return cuQuizGo(); cuPose(n, cible); toast(cx('Quantités ajustées')); render(false); };
  for (const b of [$('#cn'), $('#cn2')]) if (b) b.onclick = () => ask(Object.keys(c.pris).length && !fini ? cx('Tu as déjà coché des courses : un nouveau menu remet la liste à zéro. On garde tes réponses et on change les plats ?') : cx('On garde tes réponses et on change les plats ?'), cx('Changer les plats'), () => { if (MENU_PREMIUM && ABO && !premium && c.essai) return aboOpen(); cuFais(cuRep(c.q), fini || passe > 0 ? t : c.d0); }, cx('Revoir mes réponses'), cuQuizGo);
}
/* Le plat est-il déjà noté ce jour-là, à ce repas ? */
const cuFait = (date, m, id) => Calc.dayFoods(state.entries[date]).some(it => it.m === m && it.n === cuTit(id));
/* Un plat et ce qu'on mange à côté, notés dans la journée : le plat en une ligne, le reste avec les noms de la table. */
const cuItems = (id, A, P, m) => [{ n: cuTit(id), ...Menu.aliment(A), m }, ...P.map(x => ({ ...Menu.cote(x), ...(isFr() ? {} : { n: CT.ing[x[0]][0] }), m }))]; // la table officielle est en français : ailleurs, le nom de la liste
function cuNote(date, x, y) {
  const e = cu().menu.ev[x], [, m, A, P] = e.l[y]; if (!putFoods(date, [...Calc.dayFoods(state.entries[date]), ...cuItems(e.r, A, P, m)])) return false;
  toast(tx('{n} ajouté', { n: cuTit(e.r) })); return true;
}
/* Garde le menu, l'objectif qui a servi à le faire, et les lignes que Repas affiche sans charger les recettes. */
function cuPose(M, C) {
  const c = cu(); c.menu = M; c.ck = [Math.round(C.base.k), Math.round(C.base.p)]; cuVue(c);
  return cuSave();
}
function cuVue(c) {
  c.vue = {}; c.vl = lang;
  c.menu.ev.forEach((e, x) => e.l.forEach(([d, m, i, pl], y) => { (c.vue[Calc.addDays(c.d0, d)] ||= []).push([m, cuTit(e.r), Math.round(Menu.total([...i, ...pl]).k), x, y]); }));
}
function cuFais(q, d0) {
  const c = cu(), t0 = Date.now();
  view.innerHTML = `<section class="empty" style="padding-top:22vh" role="status">${cuRex('')}<h1>${cx('Rex compose ton menu…')}</h1></section>`; scrollTo(0, 0);
  setTimeout(() => {
    // Les courses du dernier menu ont été faites : ce qui se garde n'est pas racheté
    if (c.menu) { const L = Menu.courses(c.menu, cuQ(), cuStock()).L; if (L.length && L.filter(x => c.pris[x.id]).length >= L.length / 2) c.stock = cuPrix() ? Menu.restes(c.menu, cuQ(), c.stock) : {}; c.vus = [...new Set(c.menu.ev.map(e => e.r))]; }
    const Q = { ...q, cal: c.cal || 1, fav: c.fav, non: c.non }, C = cuCible(q, d0), M = Menu.genere(Q, C, { graine: Math.random() * 2 ** 31 | 0, vus: c.vus, stock: c.stock });
    if (!M) { if (food) render(); return toast(cx('Trop peu de recettes pour tout ça à la fois : enlève un repas, ou une case de « Ce que tu ne manges pas ».'), 7000); }
    if (cuRep(c.q).e.join() !== q.e.join()) c.air = undefined; // la cuisine a changé
    c.q = q; c.d0 = d0; c.pris = {}; c.chez = {}; c.essai = 1; cuPose(M, C);
    setTimeout(() => { // calculé en un dixième de seconde : sans cette petite attente, l'écran d'avant ne serait qu'un éclair
      if (food?.v !== 'cuisine') return; // parti ailleurs entre-temps : le menu l'attend
      food.z = null; food.o = 0; food.d = undefined; render(); dinoReact('eat', cx('Ton menu est prêt !'), true);
    }, Math.max(0, 700 - (Date.now() - t0)));
  }, 60);
}

/* ---------- Les questions ---------- */
const CU_NIV = [['La flemme', '15 min maximum'], ['Vite fait', '25 min maximum'], ['J’aime cuisiner', 'Jusqu’à 50 min']];
const CU_MAG = [['discount', 'Discount', 'Lidl, Aldi, Netto'], ['grande', 'Grande surface', 'Leclerc, Carrefour, Auchan, Intermarché'], ['quartier', 'Magasin de quartier', 'Monoprix, Franprix, Carrefour City'], ['bio', 'Magasin bio', 'Biocoop, Naturalia']];
const CU_EQ = [['f', 'Four'], ['a', 'Air fryer'], ['m', 'Micro-ondes'], ['x', 'Mixeur'], ['p', 'Poêle et casserole']];
const CU_SANS = [['vege', 'Végétarien'], ['vegan', 'Végan'], ['porc', 'Sans porc'], ['poisson', 'Sans poisson'], ['gluten', 'Sans gluten'], ['lait', 'Sans lait'], ['oeufs', 'Sans œufs'], ['coque', 'Sans fruits à coque'], ['arachide', 'Sans arachide'], ['soja', 'Sans soja'], ['sesame', 'Sans sésame'], ['moutarde', 'Sans moutarde']];
function cuQuiz(z) {
  dinoStop();
  const q = z.q, s = z.s, der = cuPrix() ? 2 : 1, opt = (n, v, on, t, small, type = 'radio') => `<label class="opt"><input type="${type}" name="${n}" value="${v}"${on ? ' checked' : ''}><span>${t}${small ? `<small>${small}</small>` : ''}</span></label>`;
  const puces = (n, L, V) => `<div class="chips" data-p="${n}">${L.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${V.includes(k)}">${cx(t)}</button>`).join('')}</div>`;
  const t = today(), jours = [[t, cx('Aujourd’hui')], [Calc.addDays(t, 1), cx('Demain')]];
  const page = [
    () => `<h1>${cx('Quels repas je te prépare ?')}</h1>
      <div class="q"><h2>${cx('Combien de jours')}</h2><div class="opts three">${[3, 5, 7].map(n => opt('j', n, q.j === n, cxn(n, '{n} jour', '{n} jours'))).join('')}</div></div>
      <div class="q"><h2>${cx('À partir de')}</h2><div class="opts two">${jours.map(([d, n]) => opt('d0', d, z.d0 === d, n)).join('')}</div></div>
      <div class="q"><h2>${cx('Quels repas')}</h2><div class="opts two">${CU_JOUR.map(m => opt('m', m, q.m.includes(m), cuSlot(m), '', 'checkbox')).join('')}</div><p class="small mut" style="margin-top:8px">${cx('Décoche ceux que tu prends à la cantine ou dehors.')}</p></div>
      <div class="q"><h2>${cx('Pour combien de personnes')}</h2><div class="row cu-st"><button type="button" class="btn ghost" id="pm" aria-label="${cx('Une personne de moins')}">−</button><output id="pn" aria-live="polite">${nf(q.pers)}</output><button type="button" class="btn ghost" id="pp" aria-label="${cx('Une personne de plus')}">+</button></div><p class="small mut" id="pt" style="margin-top:8px">${cx('Ta portion est calculée pour toi. Les autres ont une portion ordinaire.')}</p></div>`,
    () => `<h1>${cx('Comment tu cuisines ?')}</h1>
      <div class="q"><h2>${cx('Ton niveau de flemme')}</h2><div class="opts">${CU_NIV.map(([n, d], i) => opt('n', i, q.n === i, cx(n), cx(d))).join('')}</div></div>
      <div class="q"><label class="opt"><input type="checkbox" id="deux"${q.deux ? ' checked' : ''}><span>${cx('Cuisiner une fois pour deux repas')}<small>${cx('Le dîner fait aussi le déjeuner du lendemain.')}</small></span></label></div>
      <div class="q"><h2>${cx('Dans ta cuisine, il y a')}</h2>${puces('e', CU_EQ, q.e)}</div>
      <div class="q"><h2>${cx('Ce que tu ne manges pas')}</h2>${puces('sans', CU_SANS, q.sans)}<div id="b12" role="status"></div><p class="small mut" style="margin-top:8px">${cx('Allergie ? Lis toujours les étiquettes : la recette ne connaît pas la marque que tu achètes.')}</p></div>`,
    () => `<h1>${cx('Où et à quel prix ?')}</h1>
      <div class="q"><h2>${cx('Où tu fais tes courses')}</h2><div class="opts">${CU_MAG.map(([k, n, d]) => opt('mag', k, q.mag === k, cx(n), d)).join('')}</div></div>
      <div class="q"><h2><label for="bud">${cx('Ton budget pour ces courses')}</label></h2><p class="mut" id="fou" role="status" style="min-height:2.9em;margin-bottom:8px">${cx('Je calcule ce qu’il faut compter…')}</p>
      <div class="field cu-b"><input id="bud" inputmode="numeric" autocomplete="off" value="${q.bud ?? ''}" placeholder="–"><span>€</span></div><div class="cu-bs" id="buc"></div><p class="err" id="be" role="alert"></p></div>
      <p class="small mut" style="margin-top:14px">${cx('Les prix sont des moyennes relevées en France : ton ticket sera un peu différent.')}</p>`
  ];
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button></div><div class="steps" role="img" aria-label="${cx('Étape {n} sur {m}', { n: s + 1, m: der + 1 })}">${[0, 1, 2].slice(0, der + 1).map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>${page[s]()}<button class="btn" id="cs" style="margin-top:28px">${s < der ? cx('Continuer') : cx('Faire mon menu')}</button>`;
  const lu = n => [...view.querySelectorAll(`[name="${n}"]:checked`)].map(i => i.value);
  const b12 = () => { const b = $('#b12'), v = q.sans.includes('vegan'); if (b && v !== !!b.firstChild) b.innerHTML = v ? `<p class="cu-info">${cx('Pense à la vitamine B12 : les plantes n’en apportent presque pas. Sans produits animaux, il faut la prendre en complément. Ton médecin ou ton pharmacien peut te conseiller.')}</p>` : ''; }; b12();
  view.querySelectorAll('[data-p]').forEach(g => g.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const L = q[g.dataset.p], k = b.dataset.k, on = !L.includes(k); q[g.dataset.p] = on ? [...L, k] : L.filter(x => x !== k); b.setAttribute('aria-pressed', on); b12(); });
  if (s === 0) {
    const p = n => { q.pers = Math.min(6, Math.max(1, q.pers + n)); $('#pn').textContent = nf(q.pers); $('#pm').disabled = q.pers === 1; $('#pp').disabled = q.pers === 6; $('#pt').hidden = q.pers === 1; };
    $('#pm').onclick = () => p(-1); $('#pp').onclick = () => p(1); p(0);
  }
  if (s === 2) {
    const c = cu(), fou = () => {
      const [mag] = lu('mag'); if (mag) q.mag = mag;
      setTimeout(() => { // après l'affichage : le calcul prend un instant
        if (!$('#fou')) return;
        const F = z.F = Menu.fourchette({ ...q, bud: null, cal: c.cal || 1, fav: c.fav, non: c.non }, cuCible(q, z.d0), c.stock);
        $('#fou').textContent = F ? cx('Pour manger à ta faim, compte entre {a} et {b}.', { a: eur(F[0]), b: eur(F[1]) }) : cx('Trop peu de recettes pour tout ça à la fois : enlève un repas, ou une case de « Ce que tu ne manges pas ».');
        $('#cs').disabled = !F; if (!F) return $('#buc').replaceChildren();
        const V = [[F[0], cx('Au moins cher')], [Math.round((F[0] + F[1]) / 2), cx('Moyen')], ['', cx('Sans limite')]];
        $('#buc').innerHTML = V.map(([v, n]) => `<button type="button" data-v="${v}">${n}<small>${v ? '' : `≈${NB}`}${eur(v || F[1])}</small></button>`).join('');
        $('#buc').querySelectorAll('button').forEach(b => b.onclick = () => { $('#bud').value = b.dataset.v; $('#be').textContent = ''; marque(); }); marque();
      }, 30);
    }, marque = () => $('#buc').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === $('#bud').value.trim()));
    view.querySelectorAll('[name="mag"]').forEach(i => i.onchange = fou); $('#bud').oninput = () => { $('#be').textContent = ''; marque(); }; fou();
  }
  const garde = () => {
    if (s === 0) { q.j = +lu('j')[0] || q.j; z.d0 = lu('d0')[0] || z.d0; q.m = lu('m').map(Number).sort(); }
    if (s === 1) { q.n = +(lu('n')[0] ?? q.n); q.deux = $('#deux').checked; }
    if (s === 2) { q.mag = lu('mag')[0] || q.mag; const t = $('#bud').value.trim(); q.bud = t === '' ? null : parse(t); }
  };
  $('#cs').onclick = () => {
    garde();
    if (s === 0 && !q.m.length) { q.m = [...CU_Q.m]; return toast(cx('Choisis au moins un repas.')); }
    if (s < der) { z.s++; return render(); }
    if (q.bud !== null && !(q.bud >= 5 && q.bud <= 3000)) { $('#be').textContent = cx('Entre un budget en euros, ou laisse vide.'); return $('#bud').focus(); }
    cuFais(cuRep(q), z.d0);
  };
  return s ? () => { garde(); if (!Number.isFinite(q.bud)) q.bud = null; z.s--; render(); } : null; // la flèche recule d'une question avant de quitter
}

/* ---------- Un autre plat à la place ---------- */
function cuAutres(z) {
  const c = cu(), M = c.menu, q = cuQ(), C = cuCible(q, c.d0), L = Menu.autres(M, q, C, z.x).slice(0, 25);
  const ec = v => v == null ? '' : Math.abs(v) < 0.25 ? cx('même prix') : `${v > 0 ? '+' : '−'}${NB}${eur(Math.abs(v), 2)}`;
  view.innerHTML = `${subHead(cx('Changer ce plat'), 'fb')}<p class="mut" style="margin-bottom:12px">${cx(cuPrix() ? 'À la place de « {n} ». Le prix, c’est la différence sur toute la liste.' : 'À la place de « {n} ».', { n: esc(cuTit(M.ev[z.x].r)) })}</p>
    ${L.length ? `<section class="card list">${L.map(a => { const r = Menu.R.get(a.r); return `<button class="frow cu-r" data-a="${a.r}">${cuPlat(r)}<span><b>${esc(cuTit(a.r))}</b><small>${cuDuree(r)}</small></span>${cuPrix() ? `<em>${ec(a.ecart)}</em>` : ''}</button>`; }).join('')}</section>` : `<p class="mut">${cx('Pas d’autre recette avec tes réponses. Tu peux les changer en refaisant un menu.')}</p>`}`;
  view.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const n = Menu.change(M, q, C, z.x, b.dataset.a); if (!n) return toast(cx('Impossible avec ce menu : refais-en un.'));
    cuPose(n, C); food.z = null; render(); toast(cx('Plat changé, la liste est à jour'));
  });
}

/* ---------- La liste de courses ---------- */
const MAISON = '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path class="k" d="M14.700 3.900a2 2 0 0 1 2.600 0L29 14a1.200 1.200 0 0 1-.8 2.100H26V26a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 6 26v-9.900H3.800A1.200 1.200 0 0 1 3 14z"/><path class="v" d="M12.500 21a3.500 3.500 0 0 1 7 0v7.500h-7z"/></svg>';
function cuListe() { const c = cu(), K = Menu.courses(c.menu, cuQ(), cuStock()); return { K, pris: x => (c.pris[x.id] || 0) >= x.a.g - 0.5 }; }
function cuCourses(el) {
  const c = cu(), M = c.menu; if (!M) return cuRien(el, cx('Fais d’abord ton menu : la liste se remplit toute seule, rayon par rayon.'));
  const q = cuQ(), { K, pris } = cuListe(), n = K.L.filter(pris).length, tout = n === K.L.length && n > 0, trop = q.bud && K.total > q.bud * 1.03;
  const ligne = x => { const o = Menu.I[x.id], besoin = x.g * (o.w || 1), extra = cuPrix() && o.pk && x.reste > x.a.g * 0.12 ? ` · ${cx('il t’en faut {q}', { q: o.u ? nf(Math.ceil(x.g / o.u[0] - 0.05)) : poids(Math.round(besoin / 5) * 5, o.ml) })}` : '';
    return `<div class="mrow cu-c"><label class="check"><input type="checkbox" data-c="${x.id}"${pris(x) ? ' checked' : ''}><span><b>${esc(achatNom(x.id))}</b><small>${achatTxt(x)}${extra}</small>${x.gele ? `<small class="cu-g">${cx('Congèle-le en rentrant, sors-le la veille au frigo')}</small>` : ''}</span></label>${cuPrix() ? `<em>≈${NB}${eur(x.prix, 2)}</em>` : ''}<button class="cu-ma" data-h="${x.id}" aria-label="${cx('J’ai déjà : {n}', { n: esc(achatNom(x.id)) })}">${MAISON}</button></div>`; };
  el.innerHTML = `${cuPrix() ? `<section class="card sum"><p class="lab">${cx('Total estimé')}</p><p class="val big2"><b>≈ ${eur(K.total)}</b>${q.bud ? ` <span>/ ${eur(q.bud)}</span>` : ''}</p>${q.bud ? `<div class="meter${trop ? ' over' : ''}"><i style="width:${Math.min(100, K.total / q.bud * 100)}%"></i></div>` : ''}
      <p class="small mut" style="margin-top:8px">${K.garde >= 1 ? `${cx('Dont environ {q} de réserves qui serviront encore après (riz, surgelés…).', { q: eur(K.garde) })} ` : ''}${cx('Prix moyens en France, ton ticket peut changer.')}</p></section>` : ''}
    <div class="row between cu-n"><p class="mut small" id="cn3" role="status">${cx('{a} sur {b} dans le panier', { a: nf(n), b: nf(K.L.length) })}</p><button class="link" id="cp">${cx('Envoyer la liste')}</button></div>
    ${tout && cuPrix() ? cuTicket() : ''}
    ${Menu.RAYONS.map(ra => { const L = K.L.filter(x => x.r === ra); return L.length ? `<h2>${CT.ray[ra]}</h2><section class="card list">${L.map(ligne).join('')}</section>` : ''; }).join('')}
    <p class="small mut" style="margin:12px 4px 0">${cx(cuPrix() ? 'Touche la maison si tu en as déjà : le prix se met à jour.' : 'Touche la maison si tu en as déjà.')}</p>
    ${K.chez.length ? `<h2>${cx('Tu en as déjà')}</h2><section class="card list">${K.chez.map(([id]) => `<div class="mrow cu-c"><p>${esc(achatNom(id))}</p><button class="link" data-u="${id}">${cx('Remettre')}</button></div>`).join('')}</section>` : ''}
    ${K.placard.length ? `<h2>${cx('À vérifier dans tes placards')}</h2><section class="card"><p>${K.placard.map(([id]) => esc(CT.ing[id][0])).join(', ')}.</p><p class="small mut" style="margin-top:6px">${cx(cuPrix() ? 'On en a souvent chez soi : ce n’est pas compté dans le prix.' : 'On en a souvent chez soi.')}</p></section>` : ''}
    ${tout || !cuPrix() ? '' : cuTicket()}`;
  el.querySelectorAll('[data-c]').forEach(i => i.onchange = () => { const x = K.L.find(y => y.id === i.dataset.c); if (i.checked) c.pris[x.id] = x.a.g; else delete c.pris[x.id]; cuSave(); buzz(); const a = K.L.filter(pris).length; if (a === K.L.length || a === K.L.length - 1 && !i.checked) return render(false); $('#cn3').textContent = cx('{a} sur {b} dans le panier', { a: nf(a), b: nf(K.L.length) }); });
  el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const id = b.dataset.h; c.chez[id] = 1; cuSave(); render(false); toast(cx('{n} : retiré de la liste', { n: achatNom(id) }), 5000, [tx('Annuler'), () => { delete c.chez[id]; cuSave(); render(false); }]); });
  el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { delete c.chez[b.dataset.u]; delete c.stock[b.dataset.u]; cuSave(); render(false); });
  $('#cp').onclick = () => giveText(cuTexte()).catch(() => {}); // partage annulé : rien à dire
  if ($('#ct')) $('#ct').onsubmit = e => {
    e.preventDefault(); const v = parse($('#cpa').value), L = K.L.filter(pris), est = (L.length ? L : K.L).reduce((a, x) => a + x.prix, 0);
    if (!(v > 0 && v < 5000)) { $('#cpe').textContent = cx('Entre le total du ticket, en euros.'); return $('#cpa').focus(); }
    const neuf = (c.cal || 1) * v / est; if (neuf < 0.45 || neuf > 2.2) { $('#cpe').textContent = cx('C’est très loin de l’estimation ({q}). Entre seulement ce qui est coché dans la liste.', { q: eur(est) }); return $('#cpa').focus(); }
    const av = c.cal || 1; c.cal = +(c.cal ? (c.cal + neuf) / 2 : neuf).toFixed(3); cuSave(); render(false); const pc = Math.round((c.cal / av - 1) * 100);
    toast(pc ? cx('Merci ! Mes prix s’ajustent à ton magasin ({n} %).', { n: `${pc > 0 ? '+' : '−'}${nf(Math.abs(pc))}` }) : cx('Pile la bonne estimation !'), 4000);
  };
}
const cuTicket = () => `<h2>${cx('Tu as payé combien ?')}</h2><form class="card" id="ct"><p class="small mut">${cx('Le total de ton ticket pour ce qui est coché. Les prochaines estimations seront plus justes.')}</p><div class="row" style="margin-top:10px"><div class="field cu-b" style="flex:1"><input id="cpa" inputmode="decimal" autocomplete="off" aria-label="${cx('Total du ticket en euros')}"><span>€</span></div><button class="btn" style="width:auto">${tx('Enregistrer')}</button></div><p class="err" id="cpe" role="alert"></p></form>`;
/* La liste en texte, pour l'envoyer ou la coller ailleurs : seulement ce qui reste à prendre. */
function cuTexte() {
  const { K, pris } = cuListe(), L = K.L.filter(x => !pris(x)), G = L.length ? L : K.L;
  const dp = isFr() ? ' : ' : ': ';
  return [cuPrix() ? cx('Liste de courses (≈ {q})', { q: eur(K.total) }) : cx('Liste de courses'), ...Menu.RAYONS.flatMap(ra => { const R = G.filter(x => x.r === ra); return R.length ? ['', CT.ray[ra].toLocaleUpperCase(LOC()), ...R.map(x => `- ${achatNom(x.id)}${dp}${achatTxt(x)}`)] : []; }), ...(K.placard.length ? ['', `${cx('À vérifier dans les placards')}${dp}${K.placard.map(([id]) => minus(CT.ing[id][0])).join(', ')}`] : [])].join('\n').replace(/\u00a0/g, ' ');
}

/* ---------- Le carnet de recettes ---------- */
const CU_T = [[1, 'Plats'], [0, 'Petits-déj'], [3, 'Collations'], ['f', '★ Préférées']];
const CU_F = { vite: ['15 min', r => cuTemps(r)[0] + cuTemps(r)[1] <= 15], air: ['Air fryer', r => /[aF]/.test(r.e)], prix: ['Petit prix', (r, p) => p <= (r.t === 1 ? 2.3 : r.t ? 0.9 : 1.4)], prot: ['Riche en protéines', (r, p, t) => t.p * 4 >= t.k * 0.29], vege: ['Végétarien', r => Menu.permis(r, { sans: ['vege'] })], vegan: ['Végan', r => Menu.permis(r, { sans: ['vegan'] })], aufour: ['Au four', r => /[fF]/.test(r.e)], four: ['Sans four', (r, p, t, q) => !/f/.test(r.e) && (!/[aF]/.test(r.e) || q.e.includes('a'))], froid: ['Sans cuisson', r => !r.c], gele: ['Se congèle', r => r.cg] };
const sansAcc = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/ł/gi, 'l').replace(/ı/g, 'i').replace(/ß/g, 'ss').toLowerCase();
/* Les mots où une recette se cherche : son titre, puis ses ingrédients et les autres noms qu'on leur donne (« steak », « poisson »). */
const cuMots = r => { const s = CT.rec[r.id]; return s.mots ||= [sansAcc(s[0]), sansAcc([s[0], ...r.i.map(([id]) => `${CT.ing[id][0]} ${CT.syn?.[id] || ''}`), /[aF]/.test(r.e) ? CT.mots?.[0] || 'air fryer airfryer' : '', /[fF]/.test(r.e) ? CT.mots?.[1] || 'four' : ''].join(' '))]; };
function cuCarnet(el) {
  const c = cu(), q = cuQ(), f = food.f ??= { q: '', t: 1, on: [], nb: 40 };
  el.innerHTML = `<div class="field cu-q"><input id="cq" type="search" autocomplete="off" placeholder="${cx('Un plat, un ingrédient…')}" aria-label="${cx('Chercher une recette')}" value="${esc(f.q)}"></div>
    <div class="chips pkg" id="ctt">${CU_T.map(([k, n]) => `<button data-k="${k}" aria-pressed="${String(f.t) === String(k)}">${cx(n)}</button>`).join('')}</div>
    <div class="chips pkg" id="cff">${Object.entries(CU_F).filter(([k]) => k !== 'prix' || cuPrix()).map(([k, [n]]) => `<button data-k="${k}" aria-pressed="${f.on.includes(k)}">${cx(n)}</button>`).join('')}</div><p class="small mut" id="cnb" role="status" style="margin:12px 4px 8px"></p><section class="card list" id="cls"></section><i id="cfi"></i><p class="small mut" id="cca" style="margin:10px 4px 0"></p>`;
  /* Les dessins de 200 plats d'un coup, c'est lent sur un petit téléphone : 40 lignes, puis la suite en descendant. f.nb se garde : en revenant d'une recette, on retrouve sa place. */
  let L = [], vus = 0;
  const ligne = x => `<button class="frow cu-r" data-r="${x.r.id}">${cuPlat(x.r)}<span><b>${esc(cuTit(x.r.id))}</b><small>${cuDuree(x.r)}${NB}· ${nf(x.t.k)}${NB}kcal${NB}· ${tx('P')}${NB}${nf(x.t.p)}${NB}g</small></span>${cuPrix() ? `<em>≈${NB}${eur(x.e, 2)}</em>` : ''}</button>`;
  const suite = n => { $('#cls').insertAdjacentHTML('beforeend', L.slice(vus, n).map(ligne).join('')); vus = n; f.nb = Math.max(f.nb, n); };
  const bas = new IntersectionObserver(([x]) => { if (x.isIntersecting && vus < L.length) { suite(vus + 40); bas.unobserve(x.target); bas.observe(x.target); } }, { rootMargin: '900px' }); bas.observe($('#cfi'));
  const liste = () => {
    const mots = sansAcc(f.q).split(/\s+/).filter(Boolean).map(m => m.length > 4 ? m.replace(isFr() ? /(?:es|e|s|x)$/ : /(?:es|en|er|[aeiouysnx])$/, '') : m), dans = s => mots.every(m => s.includes(m)); let caches = 0; // « hachée », « courgettes » : la fin du mot ne compte pas
    L = Menu.D.rec.filter(r => f.t === 'f' ? c.fav.includes(r.id) : r.t === f.t).map(r => { const i = cuPortion(r); return { r, t: Menu.total(i), e: Menu.cout(i, q) }; }).filter(x => f.on.every(k => CU_F[k][1](x.r, x.e, x.t, q)) && (!mots.length || dans(cuMots(x.r)[1])))
      .filter(x => { const ok = f.t === 'f' || Menu.permis(x.r, q); if (!ok) caches++; return ok; }).sort((a, b) => mots.length ? dans(cuMots(b.r)[0]) - dans(cuMots(a.r)[0]) : 0);
    $('#cnb').textContent = L.length ? `${cxn(L.length, '{n} recette', '{n} recettes')}, ${cx('avec tes quantités')}` : '';
    $('#cls').hidden = !L.length; $('#cls').innerHTML = ''; vus = 0; suite(f.nb);
    $('#cca').textContent = !L.length && !caches ? f.t === 'f' && !c.fav.length ? cx('Touche l’étoile d’une recette pour la retrouver ici. Tes préférées passent aussi en premier dans tes menus.') : cx('Aucune recette ne correspond. Enlève un filtre.') : caches ? cxn(caches, '{n} recette cachée : elle contient ce que tu ne manges pas.', '{n} recettes cachées : elles contiennent ce que tu ne manges pas.') : '';
  };
  const puces = (id, fn) => $(id).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; fn(b.dataset.k); $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', id === '#ctt' ? x === b : f.on.includes(x.dataset.k))); liste(); };
  puces('#ctt', k => { f.t = k === 'f' ? 'f' : +k; }); puces('#cff', k => { f.on = f.on.includes(k) ? f.on.filter(x => x !== k) : [...f.on, k]; });
  $('#cls').onclick = e => { const b = e.target.closest('[data-r]'); if (b) cuVa({ p: 'rec', r: b.dataset.r }); };
  $('#cq').oninput = () => { f.q = $('#cq').value; liste(); }; liste();
}

/* ---------- Une recette ----------
   Depuis le menu (z.x, z.y) : ce qu'il faut cuisiner ce jour-là, pour tout le monde et pour les deux repas. Depuis le carnet : la portion de la personne, fois n. */
const cuPlus = (A, B) => { const m = new Map(A); for (const [id, g] of B) m.set(id, +((m.get(id) || 0) + g).toFixed(2)); return [...m]; };
/* Une étape : les quantités en gras, les températures, et les durées qu'on touche pour lancer le minuteur. */
function cuEtape(s, Q, n) {
  return typo(esc(s).replace(CT.min, (m, a, b, sec) => `<button type="button" class="cu-m" data-s="${(+a) * 60 + (sec ? +sec : 0)}" data-e="${n}" aria-label="${cx('Lancer le minuteur : {t}', { t: m })}">${m.replace(/ /g, NB)}</button>`))
    .replace(/\{(\d+)C\}/g, (m, c) => `<b>${cuDeg(+c)}</b>`).replace(/\{(\w+)\}/g, (m, id) => Q.has(id) ? `<b>${qte(id, Q.get(id), true)}</b>` : m);
}
function cuRec(z) {
  const c = cu(), r = Menu.R.get(z.r), T = CT.rec[r.id], e = z.x != null ? c.menu?.ev[z.x] : null, q = cuQ(), une = r.t === 1 || r.lot;
  let A, P = [], L, dit;
  if (e) {
    const s = e.l[z.y], S = une ? e.l : [s]; A = s[2]; P = s[3];
    L = S.reduce((a, x) => cuPlus(a, x[2]), []); if (q.pers > 1) L = cuPlus(L, Menu.fois(Menu.base(r), (q.pers - 1) * S.length));
    dit = [S.length > 1 ? cuPour(r, S.length) : '', q.pers > 1 ? cxn(q.pers, 'pour {n} personne', 'pour {n} personnes') : ''].filter(Boolean).join(', ');
  } else { z.n ??= r.lot || 1; A = cuPortion(r); L = Menu.fois(A, z.n); }
  const Q = new Map(L), al = Menu.aliment(A), t = Menu.total(A), plus = P.length ? Menu.total(P) : null, part = L.length && L.reduce((a, x) => a + x[1], 0) > A.reduce((a, x) => a + x[1], 0) * 1.02;
  const air = cuAir(r), deux = r.e.includes('F'), [pre, cuit] = cuTemps(r), [E, conseil] = cuEtapes(r, air);
  const mat = [...r.e].map(k => ({ p: 'poêle', c: 'casserole', f: 'four', a: 'air fryer', F: air ? 'air fryer' : 'four', m: 'micro-ondes', M: 'micro-ondes ou casserole', N: 'micro-ondes ou poêle', x: 'mixeur', b: 'bouilloire' })[k]).map(x => cx(x)), al2 = [...Menu.contient(r)].filter(k => CT.al[k]).map(k => CT.al[k]), fav = c.fav.includes(r.id), non = c.non.includes(r.id);
  const date = e ? Calc.addDays(c.d0, e.l[z.y][0]) : day, quand = date > today() ? today() : date, slot = e ? e.l[z.y][1] : r.t === 1 ? (h => h === 0 || h === 3 ? (new Date().getHours() < 16 ? 1 : 2) : h)(slotNow()) : r.t, note = cuFait(quand, slot, r.id);
  // Un plat pour deux repas : le premier jour on garde une part, le second on la réchauffe
  const reste = e && une && z.y > 0, long = e && r.lot && e.l.at(-1)[0] - e.l[0][0] > r.g, s2 = e?.t === 1 && !z.y ? e.l[1] : null, suite = s2 && `${dt(Calc.addDays(c.d0, s2[0]), { weekday: 'long' })} (${minus(cuSlot(s2[1]))})`;
  const fait = (n, s) => `<div><b>${n}</b><small>${s}</small></div>`, tps = E.some(s => s.search(CT.min) >= 0);
  const aide = [mat.length && cx('Il te faut : {l}.', { l: mat.join(', ') }), air && cx('Une seule couche dans le panier : s’il est trop petit, cuis en deux fois.'), tps && cx('Touche un temps pour lancer le minuteur.'), tps && OS !== 'ios' && cx('Garde l’appli ouverte : c’est elle qui sonne.')].filter(Boolean).join(' ');
  view.innerHTML = `<article class="cu-rec"><div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><button id="cf" class="cu-f" aria-pressed="${fav}" aria-label="${cx('Recette préférée')}">${fav ? '★' : '☆'}</button></div>
    ${cuPlat(r, true)}<h1>${esc(T[0])}</h1>
    <div class="cu-t">${fait(cuMin(pre + cuit), r.c ? cx('dont\u00a0{n} de\u00a0cuisson', { n: cuMin(cuit) }) : cx('sans cuisson'))}${fait(nf(t.k), 'kcal')}${fait(`${nf(t.p)}${NB}g`, cx('protéines'))}${cuPrix() ? fait(`≈${NB}${eur(Menu.cout(A, q), 2)}`, cx('ta part')) : ''}</div>
    <p class="small mut" style="text-align:center">${cx('Pour toi : {c} g de glucides, {f} g de lipides', { c: nf(t.c), f: nf(t.f) })}${al.mi.fi != null ? cx(', {n} g de fibres', { n: nf(al.mi.fi * al.g / 100) }) : ''}.${cuVeilleDe(r) ? ` ${cx('À préparer la veille.')}` : r.r ? ` ${cx('Prévois aussi {n} de repos.', { n: cuMin(r.r) })}` : ''}</p>
    <div class="row between cu-h"><h2>${cx('Ingrédients')}</h2>${e ? `<span class="mut small">${dit}</span>` : `<div class="row cu-st s"><button class="btn ghost" id="nm" aria-label="${cx('Une portion de moins')}"${z.n < 2 ? ' disabled' : ''}>−</button><output aria-live="polite">${cxn(z.n, '{n} portion', '{n} portions')}</output><button class="btn ghost" id="np" aria-label="${cx('Une portion de plus')}"${z.n > 11 ? ' disabled' : ''}>+</button></div>`}</div>
    <section class="card list"><ul class="cu-i">${L.map(([id, g]) => { const a = qteAide(id, g); return `<li><span>${esc(CT.ing[id][0])}</span><b>${qte(id, g)}${a ? `<small>${a}</small>` : ''}</b></li>`; }).join('')}</ul></section>
    ${P.length ? `<p class="cu-info">${cx('À côté, pour toi : {l}.', { l: esc(cuCote(P)) })} <span class="mut">${cx('+ {k} kcal', { k: nf(plus.k) })}</span></p>` : ''}
    ${reste ? `<p class="cu-info">${r.lot ? cx('C’est déjà prêt : sors ta part du frigo ou du congélateur.') : cx('C’est déjà cuisiné : ta part t’attend au frigo.')}${r.c && !r.lot ? ` ${cx('Si ça se mange chaud, réchauffe-la jusqu’à ce qu’elle fume.')}` : ''}</p>` : ''}
    <h2>${cx('Préparation')}</h2>${deux ? `<div class="seg cu-af" role="group" aria-label="${cx('Façon de cuire')}"><button data-air="0" aria-pressed="${!air}">${cx('Au four')}</button><button data-air="1" aria-pressed="${air}">${cx('À l’air fryer')}</button></div>` : ''}${aide ? `<p class="small mut" style="margin:-4px 0 8px">${aide}</p>` : ''}
    <ol class="cu-e">${E.map((s, i) => `<li><div>${cuEtape(s, Q, i + 1)}</div></li>`).join('')}</ol>
    ${part ? `<p class="cu-info">${cx('Ta part : environ {g} une fois prêt.', { g: poids(Math.round(al.g / 10) * 10) })}${suite ? ` ${cx('Mets le reste au frigo dans les 2 h, pour {d}.', { d: suite })}` : ''}${long ? ` ${cxn(r.g, 'Congèle ce que tu manges après {n} jour.', 'Congèle ce que tu manges après {n} jours.')}` : ''}</p>` : ''}
    <section class="card tipc"><h2>${cx('Le conseil')}</h2><p>${cuEtape(conseil, Q, 0)}</p></section>
    <p class="small mut" style="margin:12px 4px 0">${r.g ? cxn(r.g, 'Se garde {n} jour au frigo.', 'Se garde {n} jours au frigo.') : cx('À manger tout de suite.')}${r.cg ? ` ${cx('Se congèle.')}` : ''}${al2.length ? ` ${cx('Contient : {l}. Allergie ? Lis aussi les étiquettes.', { l: al2.join(', ') })}` : ''}</p>
    <button class="btn" id="cj" style="margin-top:20px"${note ? ' disabled' : ''}>${note ? cx('Noté dans ta journée') : cx('J’ai mangé ça')}</button>
    ${e ? `<button class="btn ghost" id="ca">${cx('Changer ce plat')}</button>` : ''}
    <button class="btn link" id="cx" style="background:none">${non ? cx('Me la proposer à nouveau') : cx('Ne plus me la proposer')}</button></article>`;
  cuVeille(); view.querySelector('.cu-rec').onpointerdown = () => { cuVT = Date.now(); };
  $('#cf').onclick = () => { c.fav = fav ? c.fav.filter(x => x !== r.id) : [...c.fav, r.id]; if (!fav) c.non = c.non.filter(x => x !== r.id); cuSave(); render(false); };
  view.querySelectorAll('[data-air]').forEach(b => b.onclick = () => { c.air = b.dataset.air === '1'; cuSave(); render(false); view.querySelector('[data-air][aria-pressed="true"]')?.focus({ preventScroll: true }); });
  if (!e) for (const [id, n] of [['#nm', -1], ['#np', 1]]) $(id).onclick = () => { z.n += n; render(false); $(id)?.focus(); };
  view.querySelectorAll('.cu-m').forEach(b => b.onclick = () => minutGo(+b.dataset.s, +b.dataset.e ? cx('Étape {n}', { n: b.dataset.e }) : T[0], T[0]));
  $('#cj').onclick = () => { if (!putFoods(quand, [...Calc.dayFoods(state.entries[quand]), ...cuItems(r.id, A, P, slot)])) return; render(false); toast(quand === today() ? cx('Ajouté à ta journée : {m}', { m: minus(cuSlot(slot)) }) : cx('Ajouté au {d} : {m}', { d: dt(quand), m: minus(cuSlot(slot)) })); };
  if (e) $('#ca').onclick = () => cuVa({ p: 'autres', x: z.x });
  $('#cx').onclick = () => { c.non = non ? c.non.filter(x => x !== r.id) : [...c.non, r.id]; if (!non) c.fav = c.fav.filter(x => x !== r.id); cuSave(); if (e && !non) return cuVa({ p: 'autres', x: z.x }); render(false); toast(non ? cx('Elle peut revenir dans tes menus') : cx('Elle ne sera plus dans tes menus')); };
}

/* ---------- Le minuteur de cuisine ----------
   Jusqu'à trois à la fois (le riz et le poulet). Réglé sur l'heure de fin : il reste juste même si l'appli passe derrière. À la fin : un son, une vibration,
   un message. Sur iPhone, une notification sonne aussi si on a quitté l'appli : une par minuteur, et l'autorisation est demandée au premier. Ailleurs, une
   alarme si courte peut sonner bien trop tard : l'écran reste allumé jusqu'au bout, et la recette demande de garder l'appli ouverte. */
const MINUT_ID = 61; let minuts = [], minutI = 0, minutS = null, minutN = false; // ids 61 à 63 ; minutN : une notification prendra le relais
function minutGo(s, nom, plat) {
  if (!$('#minut')) { document.body.insertAdjacentHTML('beforeend', '<div id="minut"></div>'); $('#minut').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { minuts.splice(+b.dataset.x, 1); minutNotif(); minutTic(true); } }; }
  try { minutS ||= new (window.AudioContext || window.webkitAudioContext)(); minutS.resume?.(); } catch { /* pas de son : le message et la vibration restent */ }
  if (minuts.some(m => m.nom === nom && m.s === s)) return; // déjà lancé : un double toucher ne le relance pas
  if (minuts.length > 2) return toast(cx('Trois minuteurs, c’est le maximum.'));
  minuts.push({ fin: Date.now() + s * 1000, nom, plat, s }); minuts.sort((a, b) => a.fin - b.fin); buzz(); minutNotif(true); minutTic(true); clearInterval(minutI); minutI = setInterval(minutTic, 250);
}
function minutTic(tout) {
  const el = $('#minut'), t = Date.now(); if (!el) return;
  const F = minuts.filter(m => m.fin <= t); if (F.length) {
    minuts = minuts.filter(m => m.fin > t); tout = true; const n = F.map(m => m.nom).join(', '), m = Math.floor((t - F[0].fin) / 60e3); // revenu plus tard dans l'appli : on dit depuis quand
    if (m < 60) { toast(m ? cx('{n} : fini depuis {m} min', { n, m }) : cx('{n} : c’est l’heure !', { n }), 8000); buzz('success'); if (!NATIF) navigator.vibrate?.([300, 150, 300, 150, 300]); if (!m) minutBip(); }
  }
  el.hidden = !minuts.length || tab === 'seances'; document.body.classList.toggle('minuts', !el.hidden); document.body.style.setProperty('--minut', minuts.length); // la page et les messages laissent la place
  if (!minuts.length) { clearInterval(minutI); el.innerHTML = ''; return; }
  if (tout === true) el.innerHTML = minuts.map((m, i) => `<div><span>${esc(m.nom)}</span><b role="timer"></b><button type="button" data-x="${i}" aria-label="${cx('Arrêter : {n}', { n: esc(m.nom) })}">${tx('Stop')}</button></div>`).join('');
  el.querySelectorAll('b').forEach((b, i) => { b.textContent = mmss(Math.ceil((minuts[i].fin - t) / 1000)); });
}
function minutBip() {
  try { const a = minutS, t = a.currentTime; for (let i = 0; i < 6; i++) { const o = a.createOscillator(), g = a.createGain(), d = t + i * 0.28 + (i > 2 ? 0.4 : 0); o.frequency.value = i % 3 === 2 ? 1175 : 880; g.gain.setValueAtTime(0.0001, d); g.gain.exponentialRampToValueAtTime(0.35, d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, d + 0.22); o.connect(g).connect(a.destination); o.start(d); o.stop(d + 0.25); } } catch { /* pas de son sur cet appareil */ }
}
/* Une notification par minuteur : le riz, puis le poulet, même si on n'a pas rouvert l'appli entre les deux. Appli ouverte, c'est elle qui sonne (foreground: false).
   Le son est obligatoire : sans lui, l'iPhone affiche la notification en silence et sans vibrer. */
async function minutNotif(neuf) {
  if (OS !== 'ios') return; const cle = () => minuts.map(m => m.fin).join(), k = cle();
  await nat('LocalNotifications', 'cancel', { notifications: [0, 1, 2].map(i => ({ id: MINUT_ID + i })) }).catch(() => {});
  const p = (await nat('LocalNotifications', 'checkPermissions').catch(() => null))?.display; minutN = p === 'granted';
  if (!minuts.length || k !== cle()) return;
  if (minutN) return void nat('LocalNotifications', 'schedule', { notifications: minuts.map((m, i) => ({ id: MINUT_ID + i, title: cx('C’est l’heure !'), body: m.plat && m.plat !== m.nom ? `${m.plat} · ${m.nom}` : m.nom, sound: 'minuteur.caf', foreground: false, schedule: { at: new Date(m.fin) } })) }).catch(() => {});
  if (!neuf) return; const c = cu();
  if (p === 'denied' || c.sonne) return toast(cx('Garde l’appli ouverte : c’est elle qui sonne.'), 5000);
  c.sonne = 1; cuSave(); // demandé une seule fois
  ask(cx('Je te préviens quand c’est l’heure, même si tu quittes l’appli ?'), cx('Oui, préviens-moi'), async () => { if (await notifOk()) minutNotif(); }, tx('Non merci'));
}
/* L'écran reste allumé sur une recette : on a les mains occupées. Au plus une demi-heure sans y toucher, pour la batterie. Mais tant qu'un minuteur tourne sans
   notification pour prendre le relais, il reste allumé jusqu'au bout, sur toutes les pages : un téléphone endormi ne sonnerait pas. */
let cuV = null, cuVT = 0, cuVI = 0;
function cuVeille() {
  cuVT = Date.now(); if (cuVI || !navigator.wakeLock) return;
  const cuit = () => minuts.length > 0 && !minutN, veut = () => !document.hidden && (cuit() || !!$('.cu-rec') && Date.now() - cuVT < 18e5);
  const tic = () => {
    if (!veut()) { cuV?.release().catch(() => {}); cuV = null; if (!cuit() && !$('.cu-rec')) { clearInterval(cuVI); cuVI = 0; } }
    else if (!cuV || cuV.released) navigator.wakeLock.request('screen').then(w => { if (veut()) cuV = w; else w.release(); }, () => {});
  };
  cuVI = setInterval(tic, 4000); tic();
}

/* ---------- Dans Repas ---------- */
/* Les deux boutons du haut : « Mes micros », et « Menu et courses » là où les recettes sont écrites. */
const CU_ICO = '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><g class="k"><circle cx="8.800" cy="11.800" r="5.900"/><circle cx="16" cy="9" r="6.600"/><circle cx="23.200" cy="11.800" r="5.900"/><path d="M7.500 12h17v9.300h-17z"/></g><rect class="v" x="7.500" y="23" width="17" height="5.600" rx="1.800"/></svg>';
const cuBouton = () => `<button class="aib" id="cui">${CU_ICO}<span><b>${CUISINE_L[lang][0]}</b><small>${CUISINE_L[lang][1]}</small></span></button>`;
/* Ce qui est prévu au menu pour ce repas, tant que rien n'y est noté : une ligne, et « + » pour le noter. */
function cuPrevu(d, m) {
  const p = cuisineOk() && cu().vue[d]?.find(x => x[0] === m); if (!p) return '';
  return `<div class="mrow cu-am"><button class="frow" data-cur="${p[3]},${p[4]}"><span>${esc(p[1])}<small>${CUISINE_L[lang][4]}</small></span><b>${nf(p[2])} kcal</b></button><button class="plus" data-cup="${p[3]},${p[4]}" aria-label="${fill(CUISINE_L[lang][5], { n: esc(p[1]) })}">+</button></div>`;
}
function cuBind() {
  if ($('#cui')) $('#cui').onclick = () => { food = { v: 'cuisine' }; render(); };
  const apres = fn => b => b.onclick = () => { const [x, y] = (b.dataset.cur || b.dataset.cup).split(',').map(Number); b.disabled = true; loadCuisine().then(() => { b.disabled = false; if (cu().menu?.ev[x]?.l[y]) fn(x, y); else render(false); }, () => { b.disabled = false; toast(CUISINE_L[lang][3], 4000); }); };
  view.querySelectorAll('[data-cur]').forEach(apres((x, y) => { food = { v: 'cuisine', o: 0, z: { p: 'rec', r: cu().menu.ev[x].r, x, y, sort: 1 } }; render(); }));
  view.querySelectorAll('[data-cup]').forEach(apres((x, y) => { if (cuNote(day, x, y)) render(false); }));
}
