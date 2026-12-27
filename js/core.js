/* Dinokal — socle commun : état, outils, affichage des onglets. Les fichiers de js/ se chargent dans l'ordre de index.html
   et partagent leurs variables (scripts classiques, pas de modules) : start.js lance l'app une fois tout chargé. */
const VERSION = 56; // la même que CACHE dans sw.js (vérifié par les tests) : à monter à chaque publication
/* La dernière erreur de la page, en mémoire seulement : elle s'ajoute au message si la personne nous écrit (ecrireView, js/compte.js). */
let panne = '';
const notePanne = (m, ou) => { panne = String(m || '').replace(/"[^"]*"/g, '"…"').slice(0, 160) + (ou ? ` (${ou})` : ''); }; // entre guillemets : parfois un bout de donnée, jamais gardé
addEventListener('error', e => { if (e.message) notePanne(e.message, `${String(e.filename || '').split(/[?#]/)[0].split('/').pop()}:${e.lineno || 0}`); });
addEventListener('unhandledrejection', e => notePanne(e.reason?.message || e.reason));
const KEY = 'palier.v1', $ = s => document.querySelector(s), view = $('#view');
const today = () => Calc.iso(new Date());
const nf = (n, d = 0) => n.toLocaleString(LOC(), { minimumFractionDigits: d, maximumFractionDigits: d });
const kg = n => nf(toW(n), 1); // poids affiché dans l'unité choisie, sans l'unité
// poids avec son unité : « 82,0 kg », ou en livres « 180 lb » / « 181.9 lb » (pas de « .0 »)
const wt = (n, d = 1) => { const v = toW(n); return imperial && d === 1 ? `${num1(Calc.r1(v))} lb` : `${nf(v, d)} ${wU()}`; };
const len = (n, d = 0) => `${nf(toL(n), d)} ${lU()}`; // longueur avec son unité
const signed = (n, d = 1) => { const r = +n.toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '') + nf(Math.abs(r), d); };
const sw = (n, d = 1) => `${signed(toW(n), d)} ${wU()}`; // écart de poids signé, avec son unité
const dt = (s, o = { day: 'numeric', month: 'long' }) => new Date(s + 'T12:00').toLocaleDateString(LOC(), o);
const dLong = s => dt(s, { day: 'numeric', month: 'long', year: 'numeric' });
const parse = s => { const t = String(s).replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d*)?$/.test(t) ? +t : NaN; };

/* Dinokal Premium. Version de test entre potes : tout est ouvert. À brancher sur l'abonnement au lancement sur les stores. */
let premium = true;
/* Dans l'appli iPhone / Android (Capacitor) plutôt que dans le navigateur : voir js/natif.js. */
const NATIF = !!window.Capacitor?.isNativePlatform?.(), OS = NATIF ? Capacitor.getPlatform() : 'web';
let state = null, tab = 'jour', day = today(), seen = today(), range = 30, mview = 'poids', tview = 'bf', cgoal = null, food = null, gym = null, fview = false, aview = false, pview = null, info = false, fwhen = 'semaine', draft = null, step = 0, login = null;

const ABIME = 'palier.abime';
function load() {
  const brut = localStorage.getItem(KEY);
  try { state = Calc.sanitize(JSON.parse(brut)); } catch { state = null; }
  if (brut && !state) try { localStorage.setItem(ABIME, brut); } catch { /* plus de place */ } // illisible (données abîmées, bogue d'une version) : mis de côté avant qu'un nouveau plan ne s'écrive par-dessus
  if (state && foodsReady()) fillMacros();
}
/* Le suivi mis de côté revient tout seul dès qu'une version de l'appli sait le relire, avec ce qui a été noté depuis. Vrai si c'est fait. */
function abimeReprend() {
  let v = null; try { v = Calc.sanitize(JSON.parse(localStorage.getItem(ABIME))); } catch { /* toujours illisible */ }
  if (!v) return false;
  const avant = state; state = state ? Calc.merge(state, v) : v;
  if (!save()) { state = avant; return false; }
  localStorage.removeItem(ABIME); return true;
}
/* Table des aliments (foods.js, 280 Ko) : chargée à part, pour que l'app s'ouvre vite.
   start.js la demande juste après le premier affichage ; la recherche l'attend si besoin. */
let foodsP = null;
// table de la langue choisie : Ciqual (Anses), USDA, ou la liste du pays (foods-xx.js : self.FOODS.xx = { rows, common, starters })
const FOODS_FILES = lang === 'fr' ? ['foods.js'] : lang === 'fr-CA' ? ['foods.js', 'foods-fr-CA.js'] : [`foods-${lang}.js`];
const foodTable = () => isFr() ? (typeof CIQUAL !== 'undefined' ? CIQUAL : null) : self.FOODS?.[lang]?.rows ?? null;
const foodsReady = () => !!foodTable() && (lang !== 'fr-CA' || !!self.FOODS?.['fr-CA']);
function loadFoods() {
  return foodsP ||= new Promise((ok, ko) => {
    if (foodsReady()) return ok();
    let left = FOODS_FILES.length;
    for (const src of FOODS_FILES) { const s = document.createElement('script'); s.src = src; s.onload = () => --left || ok(); s.onerror = () => { s.remove(); foodsP = null; ko(new Error('foods')); }; document.head.append(s); }
  }).then(() => { if (state && fillMacros()) save(); });
}
/* Aliments notés avant le suivi des glucides et lipides : on les complète depuis la table Ciqual (même nom, mêmes calories). */
function fillMacros() {
  const T = new Map(foodTable().map(r => [r[0], r])); let n = 0;
  for (const [a, b] of Object.entries(self.FOODS?.[lang]?.old || {})) if (!T.has(a)) T.set(a, T.get(b)); // noms officiels de l'USDA, avant les noms simples
  const fix = it => { const r = it && it.g != null && it.c == null && it.f == null && T.get(it.n); if (r && r[1] === it.k && r[3] != null && r[4] != null) { it.c = r[3]; it.f = r[4]; n++; } };
  for (const e of Object.values(state.entries)) e.f?.forEach(fix);
  state.recents?.forEach(fix); state.meals?.forEach(m => m.items.forEach(fix));
  return n;
}
/* Nom à l'écran. En français, un aliment garde partout son nom officiel (Ciqual) : portions, vitamines, repas déjà notés.
   On n'affiche que son nom court (6e valeur de foods.js, faite par outils/aliments-fr). Ailleurs, ou sans nom court : le nom tel quel. */
let noms = null;
function nom(n) {
  if (!isFr() || typeof CIQUAL === 'undefined') return n;
  if (!noms) { noms = new Map(); for (const r of [...CIQUAL, ...Calc.EXTRA]) if (r[5]) { noms.set(r[0], r[5]); const c = r[0].slice(0, 120).trim(); if (!noms.has(c)) noms.set(c, r[5]); } } // avant la v56, un nom noté était coupé à 120 lettres
  return noms.get(n) || n;
}
function save() {
  const gagne = acquisMaj(); // trophées et récompenses (js/prix.js) : gagnés avant d'enregistrer, fêtés après
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { toast(tx('Impossible d’enregistrer sur ce téléphone. Quitte la navigation privée et réessaie.'), 6000); return false; }
  if (Cloud.session()) { Cloud.setMeta({ ...Cloud.meta(), dirty: Date.now() }); queueSync(); }
  acquisFete(gagne); parrainJour();
  if (typeof montre === 'function') montre(); // l'Apple Watch suit
  if (typeof secours === 'function') secours(); // et la copie de secours aussi
  return true;
}
/* ---------- Thème de Noël : du 1er au 25 décembre, ou toujours / jamais (Profil → Réglages) ---------- */
const NOEL = 'palier.noel';
let noel = false;
function noelApply() {
  const v = localStorage.getItem(NOEL) || 'auto', d = new Date();
  noel = v === 'oui' || (v === 'auto' && d.getMonth() === 11 && d.getDate() <= 25);
  document.documentElement.classList.toggle('noel', noel);
}
const num1 = n => nf(n, n % 1 ? 1 : 0);
let tt;
function toast(m, ms = 2400, act) { // act : [texte, fonction], un bouton dans le message, le temps de rester sur le même écran (render le ferme)
  const t = $('#toast'); t.textContent = m; t.classList.toggle('act', !!act);
  if (act) { const b = document.createElement('button'); b.type = 'button'; b.textContent = act[0]; b.onclick = () => { toastOff(); act[1](); }; t.append(b); }
  t.classList.add('on'); clearTimeout(tt); tt = setTimeout(toastOff, ms);
}
function toastOff() { const t = $('#toast'); clearTimeout(tt); t.classList.remove('on', 'act'); t.querySelector('button')?.remove(); }
function ask(text, yes, fn, no, nonFn) { // no : texte de l'autre bouton ; nonFn : ce qu'il fait, à part fermer
  $('#dlgText').textContent = text; $('#dlgYes').textContent = yes; $('#dlgNo').textContent = no || tx('Annuler');
  $('#dlgNo').onclick = () => { $('#dlg').close(); nonFn?.(); };
  $('#dlgYes').onclick = () => { $('#dlg').close(); fn(); };
  $('#dlg').showModal();
}

function render(top = true) {
  if (top && $('#toast.act')) toastOff(); // autre écran : « Annuler » n'a plus de sens
  const on = !!state && !draft && !login && !info && !mineur;
  $('#tabs').hidden = !on;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (mineur && !info) ageView(); else if (abo) aboView(); else if (info) infoView(); else if (login) loginView(); else if (!state && food) foodView(); else if (!on) { draft ||= { goal: 'perte' }; quiz(); } else ({ jour, repas, seances, mesures, profil })[tab]();
  // Icône Mesures : la courbe descend pour une perte de poids, monte pour une prise ou un maintien
  if (state) $('#mslope').setAttribute('d', state.profile.goal === 'perte' ? 'M3 6c4 0 5 6 9 7s5 4 9 4' : 'M3 17c4 0 5-6 9-7s5-4 9-4');
  if (top) scrollTo(0, 0);
  if (on && tab === 'jour' && !touring && !abo) demandes();
}
/* Ce que l'appli propose d'elle-même en arrivant sur Jour, une chose à la fois : d'abord la petite visite, puis une demande par jour au plus
   (Premium, le rappel du soir, les pas automatiques, l'installation sur le web), et jamais avant que la personne ait noté quelque chose. */
const DEMANDE = 'palier.demande';
function demandes() {
  const n = Calc.joursNotes(state), repas = Object.values(state.entries).some(e => e.f?.length);
  if (!localStorage.getItem(TOUR) && (APP || (n < 2 && !localStorage.getItem(HINT)))) return setTimeout(() => { if (state) tourStart(premiersPas()); }, 400);
  if (localStorage.getItem(DEMANDE) === today() || !(repas || n > 1) || Date.now() - visite < 60e3 || $('#dlg').open) return;
  if (!APP && !localStorage.getItem(HINT)) return setTimeout(() => tourStart(HINT_STEPS, HINT), 400);
  if (aboOffer() || rexAsk()) try { localStorage.setItem(DEMANDE, today()); } catch { /* stockage plein */ }
}
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; abo = false; if (tab === 'jour' || tab === 'repas') day = today(); cgoal = null; food = null; xh = gtpl = sview = pick = mk = prog = null; fview = false; aview = false; pview = null; scanStop?.(); render(); } };
