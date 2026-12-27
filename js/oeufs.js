/* ---------- Les œufs de Rex ----------
   Un œuf à casser, trois cartes dedans : des couleurs, des accessoires et les skins, qui ne se trouvent que là. Les règles et le contenu sont dans Calc (OEUFS, oeufs, oeufOuvre).
   L'œuf a sa propre page (oeuf/), ouverte par-dessus l'appli en plein écran et retirée après : elle ne pèse rien le reste du temps. Elle passe par oeufPont pour tout ce qui touche au suivi. */
const OEUF_ICO = '<svg class="oeufi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c4.300 0 8 6.300 8 11.600C20 18.500 16.500 22 12 22s-8-3.500-8-8.400C4 8.300 7.700 2 12 2z" fill="#2fb98a" stroke="#157a56" stroke-width="1.6"/><g fill="#157a56"><circle cx="9" cy="9.500" r="1.700"/><circle cx="14.800" cy="12.500" r="2.100"/><circle cx="9.300" cy="16.300" r="1.900"/></g></svg>';
const oeufA = (s, v) => (state?.eus || []).includes(s + ':' + v); // trouvé dans un œuf : à soi, avec ou sans Premium
const oeufDans = (s, v) => Calc.OEUFS.some(L => L.includes(s + ':' + v));
/* Les 9 raretés, de la plus courante à la plus rare, dans l'ordre de Calc.OEUFS : leur nom, leur couleur et celle du texte dessus. */
const RARETES = [['Caillou', '#A3B5AC'], ['Os', '#FFFBF0'], ['Ambre', '#FFB21F'], ['Fossile', '#5B97F5'], ['Cristal', '#8250E0', '#FFF'], ['Volcan', '#D9341A', '#FFF'], ['Météorite', '#2A1A78', '#FFF'], ['Big Bang', '#FF5FA0'], ['Extinction', '#0B0614', '#FFF1D6']].map(([nom, c, encre = '#16092B']) => ({ nom, c, encre }));
const rareteDe = (s, v) => RARETES[Calc.OEUFS.findIndex(L => L.includes(s + ':' + v))];
const rareteDit = (s, v) => (r => r ? `<em class="rar" style="background:${r.c};color:${r.encre}">${tx(r.nom)}</em>` : '')(rareteDe(s, v));
let oeufPont = null;
function oeufOuvrir(depart = '') {
  if (oeufPont) return;
  balade.stop(); buzz();
  const f = document.createElement('iframe'), avant = document.activeElement; f.id = 'oeuf'; f.title = tx('L’œuf de Rex'); f.allow = 'autoplay';
  const css = getComputedStyle(document.documentElement), nuit = css.colorScheme === 'dark';
  oeufPont = window.oeufPont = {
    depart, coq: Calc.OEUF_COQ, contenu: Calc.OEUFS, raretes: RARETES, tx, txn, langue: () => lang, force: () => window.oeufEssai ?? -1, essai: !!window.oeufLent, // les deux derniers : pour les contrôles
    couleurs: () => ({ nuit, ...Object.fromEntries(['bg', 'card', 'ink', 'mut', 'btn', 'on', 'wash'].map(k => [k, css.getPropertyValue('--' + k).trim()])) }),
    marges: () => { const s = document.createElement('div'); s.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)'; document.body.append(s); const c = getComputedStyle(s), m = { haut: parseFloat(c.paddingTop) || 0, bas: parseFloat(c.paddingBottom) || 0 }; s.remove(); return m; },
    compte: () => Calc.oeufs(state), eus: () => state.eus || [], dino: () => myDino(),
    ouvert(eus, coq) { const o = state; state = Calc.oeufOuvre(state, eus, coq); if (save()) return true; state = o; return false; },
    porte: (s, v) => { const d = myDino(); return d[s] === v && !(d.p && s !== 'p' && !AU_DOS.includes(v)); },
    met(s, v) { // seulement quand on touche une carte de la collection : un skin gagné est rangé, jamais mis tout seul
       state.dino = dinoAvec(myDino(), s, oeufPont.porte(s, v) ? DINO_DEF[s] : v); save(); mesure('rex'); return myDino(); },
    vibre(m) { if (NATIF) buzz(Array.isArray(m) ? 'success' : 'light'); else try { navigator.vibrate?.(m); } catch { /* pas de vibreur */ } },
    ferme() {
      if (!oeufPont) return; oeufPont = window.oeufPont = null; f.classList.add('out'); document.body.classList.remove('oeuf'); setTimeout(() => { f.remove(); feteShow(); }, 220);
      pushStats().catch(() => {}); render(false); avant?.focus?.({ preventScroll: true }); // les amis voient le nouveau look
    }
  };
  f.onload = () => f.focus(); f.src = 'oeuf/index.html'; document.body.classList.add('oeuf'); document.body.append(f);
}
const oeufDansDit = n => txn(n, 'Prochain œuf dans {n} jour noté.', 'Prochain œuf dans {n} jours notés.');
let oeufVu = null; // combien d'œufs attendaient au dernier passage
/* La carte des œufs : en haut de « Mon dino », et sur Jour quand un œuf attend. */
function oeufCarte(jour) {
  const o = Calc.oeufs(state); oeufVu ??= o.dispo; if (jour && !o.dispo) return '';
  const n = (state.eus || []).length, sur = Calc.OEUFS.flat().length;
  return `<section class="card oeufc${o.dispo ? ' pret' : ''}" id="oeufc"><svg class="oeufg" viewBox="0 0 24 24" aria-hidden="true">${OEUF_ICO.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><div><b class="ot">${o.dispo ? txn(o.dispo, '{n} œuf à ouvrir', '{n} œufs à ouvrir') : tx('Les œufs de Rex')}</b><p class="small mut">${o.dispo ? tx('Trois cartes dedans, et parfois un skin rare.') : `${oeufDansDit(o.dans)} ${tx('Un poids, un repas ou une séance, et le jour compte.')}`}</p>
    <div class="oeufb">${o.dispo ? `<button class="btn" data-oeuf>${tx('Ouvrir')}</button>` : ''}${jour ? '' : `<button class="btn ghost" data-coll>${tx('Collection')}, ${tx('{a} sur {b}', { a: n, b: sur })}</button>`}</div></div></section>`;
}
function oeufBind() { view.querySelectorAll('[data-oeuf]').forEach(b => b.onclick = () => oeufOuvrir()); view.querySelectorAll('[data-coll]').forEach(b => b.onclick = () => oeufOuvrir('album')); }
/* Un skin pas encore trouvé, montré sur son propre Rex : il ne s'achète pas, il se trouve. */
function oeufFiche(v) {
  const nom = tx(DINO_ACC.p[v]), o = Calc.oeufs(state), d = document.createElement('dialog'); d.className = 'sheet essai'; d.setAttribute('aria-label', nom);
  d.innerHTML = `<div class="grab" aria-hidden="true"></div>${dinoSvg(dinoAvec(myDino(), 'p', v), { xmas: false, cls: 'big' })}<b>${nom}</b>${rareteDit('p', v)}<p class="small mut">${tx('Ce skin se trouve dans les œufs. Il ne s’achète pas.')} ${o.dispo ? '' : oeufDansDit(o.dans)}</p>${o.dispo ? `<button class="btn" data-oui>${tx('Ouvrir un œuf')}</button>` : ''}<button class="btn ghost" data-non>${tx('Fermer')}</button>`;
  document.body.append(d); d.showModal();
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-non]')) close(); else if (e.target.closest('[data-oui]')) { d.remove(); oeufOuvrir(); } };
  d.oncancel = e => { e.preventDefault(); close(); };
}
/* Après un enregistrement : un œuf vient d'arriver ? On le dit une fois, sans rien ouvrir. */
function oeufArrive() {
  const n = Calc.oeufs(state).dispo, avant = oeufVu; oeufVu = n;
  if (avant !== null && n > avant && !oeufPont) setTimeout(() => { if (!oeufPont && state) toast(tx('Un œuf t’attend !'), 5000, [tx('Ouvrir'), () => oeufOuvrir()]); }, 2600);
}
